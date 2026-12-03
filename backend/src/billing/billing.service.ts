import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { BillingPeriod, PaymentStatus, SubscriptionPlan, SubscriptionStatus } from '@prisma/client';
import { AuditService } from '../common/audit/audit.service';
import { AppLoggerService } from '../common/logger/app-logger.service';
import { PrismaService } from '../prisma/prisma.service';
import { KonnectClient } from './konnect.client';
import { PLANS, addBillingPeriod, nextQuotaReset, priceMillimes } from './plans';

@Injectable()
export class BillingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly konnect: KonnectClient,
    private readonly config: ConfigService,
    private readonly logger: AppLoggerService,
    private readonly audit?: AuditService,
  ) {}

  /** Public plans; `purchasable` is true only when a payment provider is configured and the plan costs money. */
  listPlans() {
    return Object.values(PLANS)
      .filter((p) => p.public)
      .map((p) => ({ ...p, purchasable: this.konnect.configured && !!p.priceTnd && p.priceTnd.monthly > 0 }));
  }

  listPayments(userId: string) {
    return this.prisma.payment.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 50,
      select: { id: true, plan: true, period: true, amount: true, currency: true, status: true, createdAt: true, completedAt: true },
    });
  }

  /** Creates a pending payment and returns the provider's hosted payment page. */
  async checkout(userId: string, plan: SubscriptionPlan, period: BillingPeriod) {
    const amount = priceMillimes(plan, period);
    if (!amount) throw new BadRequestException('This plan cannot be bought online');
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { email: true, profile: { select: { firstName: true, lastName: true } } },
    });
    if (!user) throw new NotFoundException('User not found');

    const payment = await this.prisma.payment.create({
      data: { userId, provider: 'KONNECT', plan, period, amount, currency: 'TND' },
    });
    const apiUrl = this.config.get<string>('API_PUBLIC_URL', 'http://localhost:4000/api').replace(/\/$/, '');
    const { payUrl, paymentRef } = await this.konnect.initPayment({
      amountMillimes: amount,
      orderId: payment.id,
      description: `CareerPilot ${plan} (${period.toLowerCase()})`,
      webhook: `${apiUrl}/billing/konnect/webhook`,
      email: user.email,
      firstName: user.profile?.firstName,
      lastName: user.profile?.lastName,
    });
    await this.prisma.payment.update({ where: { id: payment.id }, data: { providerRef: paymentRef } });
    return { paymentId: payment.id, payUrl };
  }

  /**
   * Konnect webhook (unsigned GET). We never trust the call itself: the status is re-read from the
   * provider API, the amount and currency must match what we asked for, and the pending→completed
   * transition is atomic so duplicate webhooks grant access once.
   */
  async confirmKonnectPayment(paymentRef: string): Promise<PaymentStatus> {
    const payment = await this.prisma.payment.findUnique({ where: { providerRef: paymentRef } });
    if (!payment) throw new NotFoundException('Unknown payment');
    if (payment.status !== PaymentStatus.PENDING) return payment.status;

    const remote = await this.konnect.getPayment(paymentRef);
    if (remote.status !== 'completed') return PaymentStatus.PENDING;
    if (remote.amount !== payment.amount || remote.token !== payment.currency) {
      await this.prisma.payment.update({ where: { id: payment.id }, data: { status: PaymentStatus.FAILED } });
      this.logger.warn(`Payment ${payment.id} amount/currency mismatch: got ${remote.amount} ${remote.token}`, 'Billing');
      await this.audit?.log(payment.userId, 'payment.mismatch', payment.id, { got: remote.amount, token: remote.token });
      return PaymentStatus.FAILED;
    }

    const now = new Date();
    return this.prisma.$transaction(async (tx) => {
      const { count } = await tx.payment.updateMany({
        where: { id: payment.id, status: PaymentStatus.PENDING },
        data: { status: PaymentStatus.COMPLETED, completedAt: now },
      });
      if (count === 0) return PaymentStatus.COMPLETED; // a concurrent webhook got there first
      const sub = await tx.subscription.findUnique({ where: { userId: payment.userId } });
      // Same plan still running: extend from its end. Otherwise the new period starts now.
      const from = sub?.plan === payment.plan && sub.renewsAt && sub.renewsAt > now ? sub.renewsAt : now;
      const data = {
        plan: payment.plan,
        status: SubscriptionStatus.ACTIVE,
        monthlyAiQuota: PLANS[payment.plan].monthlyAiQuota,
        renewsAt: addBillingPeriod(from, payment.period),
      };
      await tx.subscription.upsert({
        where: { userId: payment.userId },
        create: { userId: payment.userId, ...data, quotaResetAt: nextQuotaReset(now) },
        update: data,
      });
      this.logger.log(`Payment ${payment.id} completed: ${payment.plan} until ${data.renewsAt.toISOString()}`, 'Billing');
      return PaymentStatus.COMPLETED;
    });
  }

  async usage(userId: string) {
    await this.resetIfDue(userId, new Date());
    const sub = await this.prisma.subscription.findUnique({ where: { userId } });
    if (!sub) return null;
    return {
      plan: sub.plan,
      status: sub.status,
      monthlyAiQuota: sub.monthlyAiQuota,
      monthlyAiUsed: sub.monthlyAiUsed,
      quotaResetAt: sub.quotaResetAt,
      renewsAt: sub.renewsAt,
    };
  }

  /**
   * Consumes one AI credit atomically: the conditional update cannot push usage
   * past the quota even when requests race.
   */
  async consumeAiCredit(userId: string, now = new Date()) {
    await this.resetIfDue(userId, now);
    const sub = await this.prisma.subscription.findUnique({ where: { userId } });
    if (!sub) return; // accounts created before subscriptions existed are not metered
    const { count } = await this.prisma.subscription.updateMany({
      where: { userId, monthlyAiUsed: { lt: sub.monthlyAiQuota } },
      data: { monthlyAiUsed: { increment: 1 } },
    });
    if (count === 0) {
      throw new ForbiddenException('Monthly AI assistant quota exceeded for your current plan');
    }
  }

  /** Admin: payments still pending after an hour, and failed ones from the last 30 days. */
  async attention() {
    const hourAgo = new Date(Date.now() - 3600_000);
    const monthAgo = new Date(Date.now() - 30 * 86400_000);
    const rows = await this.prisma.payment.findMany({
      where: { OR: [{ status: PaymentStatus.PENDING, createdAt: { lte: hourAgo } }, { status: PaymentStatus.FAILED, createdAt: { gte: monthAgo } }] },
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: { user: { select: { email: true } } },
    });
    const paid = await this.prisma.payment.aggregate({ where: { status: PaymentStatus.COMPLETED, completedAt: { gte: monthAgo } }, _sum: { amount: true }, _count: true });
    return { items: rows, paidLast30Days: { count: paid._count, amount: paid._sum.amount ?? 0 } };
  }

  /** Admin: ask Konnect again about pending payments (the webhook may have been missed). */
  async recheckPending() {
    const pending = await this.prisma.payment.findMany({ where: { status: PaymentStatus.PENDING, providerRef: { not: null } }, take: 50 });
    const result = { checked: 0, completed: 0, failed: 0, stillPending: 0 };
    for (const p of pending) {
      result.checked += 1;
      try {
        const s = await this.confirmKonnectPayment(p.providerRef!);
        if (s === PaymentStatus.COMPLETED) result.completed += 1;
        else if (s === PaymentStatus.FAILED) result.failed += 1;
        else result.stillPending += 1;
      } catch {
        result.stillPending += 1;
      }
    }
    return result;
  }

  /** Falls back to FREE when the paid period ended, and starts a new monthly window when the previous one ended. */
  private async resetIfDue(userId: string, now: Date) {
    await this.prisma.subscription.updateMany({
      where: { userId, plan: { not: SubscriptionPlan.FREE }, renewsAt: { lte: now } },
      data: { plan: SubscriptionPlan.FREE, monthlyAiQuota: PLANS.FREE.monthlyAiQuota, renewsAt: null },
    });
    await this.prisma.subscription.updateMany({
      where: { userId, OR: [{ quotaResetAt: null }, { quotaResetAt: { lte: now } }] },
      data: { monthlyAiUsed: 0, quotaResetAt: nextQuotaReset(now) },
    });
  }
}
