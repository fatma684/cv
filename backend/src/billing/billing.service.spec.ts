import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AppLoggerService } from '../common/logger/app-logger.service';
import { PrismaService } from '../prisma/prisma.service';
import { BillingService } from './billing.service';
import { KonnectClient } from './konnect.client';
import { PLANS, addBillingPeriod, priceMillimes } from './plans';

const config = { get: (_k: string, def?: string) => def } as unknown as ConfigService;
const make = (prisma: unknown, konnect: Partial<KonnectClient> = { configured: false }) =>
  new BillingService(prisma as PrismaService, konnect as KonnectClient, config, new AppLoggerService());

interface Row {
  plan: string;
  renewsAt: Date | null;
  monthlyAiUsed: number;
  monthlyAiQuota: number;
  quotaResetAt: Date | null;
}

/** In-memory stand-in for the one subscription row, honouring the `where` filters BillingService uses. */
function fakePrisma(row: Partial<Row> & Pick<Row, 'monthlyAiUsed' | 'monthlyAiQuota' | 'quotaResetAt'>) {
  const r: Row = { plan: 'FREE', renewsAt: null, ...row };
  const matches = (where: any) =>
    (where.monthlyAiUsed?.lt === undefined || r.monthlyAiUsed < where.monthlyAiUsed.lt) &&
    (where.plan?.not === undefined || r.plan !== where.plan.not) &&
    (where.renewsAt?.lte === undefined || (r.renewsAt !== null && r.renewsAt <= where.renewsAt.lte)) &&
    (!where.OR ||
      where.OR.some((c: any) =>
        c.quotaResetAt === null ? r.quotaResetAt === null : r.quotaResetAt! <= c.quotaResetAt.lte,
      ));
  return {
    row: r,
    subscription: {
      findUnique: jest.fn(async () => ({ ...r })),
      updateMany: jest.fn(async ({ where, data }: any) => {
        if (!matches(where)) return { count: 0 };
        if (data.monthlyAiUsed?.increment) r.monthlyAiUsed += data.monthlyAiUsed.increment;
        else if (data.monthlyAiUsed === 0) r.monthlyAiUsed = 0;
        if (data.quotaResetAt !== undefined) r.quotaResetAt = data.quotaResetAt;
        if (data.plan !== undefined) r.plan = data.plan;
        if (data.monthlyAiQuota !== undefined) r.monthlyAiQuota = data.monthlyAiQuota;
        if ('renewsAt' in data) r.renewsAt = data.renewsAt;
        return { count: 1 };
      }),
    },
  };
}

describe('BillingService quota', () => {
  const now = new Date('2026-12-02T10:00:00Z');

  it('consumes credits up to the quota, then refuses', async () => {
    const db = fakePrisma({ monthlyAiUsed: 0, monthlyAiQuota: 2, quotaResetAt: new Date('2027-01-01') });
    const billing = make(db);
    await billing.consumeAiCredit('u', now);
    await billing.consumeAiCredit('u', now);
    await expect(billing.consumeAiCredit('u', now)).rejects.toThrow(ForbiddenException);
    expect(db.row.monthlyAiUsed).toBe(2);
  });

  it('starts a new monthly window when the previous one ended', async () => {
    const db = fakePrisma({ monthlyAiUsed: 30, monthlyAiQuota: 30, quotaResetAt: new Date('2026-12-01') });
    await make(db).consumeAiCredit('u', now);
    expect(db.row.monthlyAiUsed).toBe(1);
    expect(db.row.quotaResetAt?.toISOString()).toBe('2027-01-02T10:00:00.000Z');
  });

  it('falls back to FREE when the paid period ended', async () => {
    const db = fakePrisma({
      plan: 'PRO',
      renewsAt: new Date('2026-12-01'),
      monthlyAiUsed: 0,
      monthlyAiQuota: 400,
      quotaResetAt: new Date('2027-01-01'),
    });
    await make(db).consumeAiCredit('u', now);
    expect(db.row).toMatchObject({ plan: 'FREE', monthlyAiQuota: PLANS.FREE.monthlyAiQuota, renewsAt: null });
  });

  it('lists public plans, purchasable only when payments are configured', () => {
    const plans = make({}).listPlans();
    expect(plans.map((p) => p.code)).toEqual(['FREE', 'STUDENT', 'PRO', 'AUTOPILOT']);
    expect(plans.every((p) => !p.purchasable)).toBe(true);
    const paid = make({}, { configured: true }).listPlans();
    expect(paid.filter((p) => p.purchasable).map((p) => p.code)).toEqual(['STUDENT', 'PRO', 'AUTOPILOT']);
  });

  it('prices in millimes and adds periods on calendar boundaries', () => {
    expect(priceMillimes('STUDENT', 'MONTHLY')).toBe(7900);
    expect(priceMillimes('PRO', 'YEARLY')).toBe(199000);
    expect(priceMillimes('FREE', 'MONTHLY')).toBeNull();
    expect(priceMillimes('ENTERPRISE', 'MONTHLY')).toBeNull();
    expect(addBillingPeriod(new Date('2026-12-02T00:00:00Z'), 'YEARLY').toISOString()).toBe('2027-12-02T00:00:00.000Z');
  });
});

describe('BillingService Konnect payments', () => {
  const pending = { id: 'p1', userId: 'u1', plan: 'PRO', period: 'MONTHLY', amount: 19900, currency: 'TND', status: 'PENDING' };
  let prisma: any;
  let konnect: { configured: boolean; initPayment: jest.Mock; getPayment: jest.Mock };

  beforeEach(() => {
    prisma = {
      user: { findUnique: jest.fn().mockResolvedValue({ email: 'u@example.com', profile: { firstName: 'A', lastName: 'B' } }) },
      payment: {
        create: jest.fn(async ({ data }) => ({ id: 'p1', ...data })),
        update: jest.fn().mockResolvedValue({}),
        findUnique: jest.fn().mockResolvedValue(pending),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      subscription: {
        findUnique: jest.fn().mockResolvedValue({ plan: 'FREE', renewsAt: null }),
        upsert: jest.fn().mockResolvedValue({}),
      },
      $transaction: jest.fn((fn) => fn(prisma)),
    };
    konnect = {
      configured: true,
      initPayment: jest.fn().mockResolvedValue({ payUrl: 'https://pay.example/x', paymentRef: 'ref123' }),
      getPayment: jest.fn().mockResolvedValue({ status: 'completed', amount: 19900, token: 'TND' }),
    };
  });

  it('checkout creates a pending payment for the catalog price and stores the provider ref', async () => {
    const r = await make(prisma, konnect).checkout('u1', 'PRO', 'MONTHLY');
    expect(r).toEqual({ paymentId: 'p1', payUrl: 'https://pay.example/x' });
    expect(prisma.payment.create.mock.calls[0][0].data).toMatchObject({ amount: 19900, currency: 'TND' });
    expect(konnect.initPayment.mock.calls[0][0]).toMatchObject({ amountMillimes: 19900, orderId: 'p1' });
    expect(konnect.initPayment.mock.calls[0][0].webhook).toMatch(/\/billing\/konnect\/webhook$/);
    expect(prisma.payment.update).toHaveBeenCalledWith({ where: { id: 'p1' }, data: { providerRef: 'ref123' } });
  });

  it('refuses free and enterprise checkouts', async () => {
    await expect(make(prisma, konnect).checkout('u1', 'FREE', 'MONTHLY')).rejects.toThrow(BadRequestException);
    await expect(make(prisma, konnect).checkout('u1', 'ENTERPRISE', 'YEARLY')).rejects.toThrow(BadRequestException);
  });

  it('grants the plan only after Konnect confirms the exact amount', async () => {
    const before = Date.now();
    expect(await make(prisma, konnect).confirmKonnectPayment('ref123')).toBe('COMPLETED');
    const data = prisma.subscription.upsert.mock.calls[0][0].update;
    expect(data).toMatchObject({ plan: 'PRO', monthlyAiQuota: PLANS.PRO.monthlyAiQuota, status: 'ACTIVE' });
    const days = (data.renewsAt.getTime() - before) / 86400_000;
    expect(days).toBeGreaterThan(27);
    expect(days).toBeLessThan(32);
  });

  it('extends from the current end when renewing the same plan', async () => {
    const end = new Date(Date.now() + 10 * 86400_000);
    prisma.subscription.findUnique.mockResolvedValue({ plan: 'PRO', renewsAt: end });
    await make(prisma, konnect).confirmKonnectPayment('ref123');
    expect(prisma.subscription.upsert.mock.calls[0][0].update.renewsAt).toEqual(addBillingPeriod(end, 'MONTHLY'));
  });

  it('does nothing while the payment is still pending', async () => {
    konnect.getPayment.mockResolvedValue({ status: 'pending', amount: 19900, token: 'TND' });
    expect(await make(prisma, konnect).confirmKonnectPayment('ref123')).toBe('PENDING');
    expect(prisma.subscription.upsert).not.toHaveBeenCalled();
  });

  it('marks a mismatched amount as failed and grants nothing', async () => {
    konnect.getPayment.mockResolvedValue({ status: 'completed', amount: 100, token: 'TND' });
    expect(await make(prisma, konnect).confirmKonnectPayment('ref123')).toBe('FAILED');
    expect(prisma.subscription.upsert).not.toHaveBeenCalled();
  });

  it('is idempotent: duplicate webhooks never extend twice', async () => {
    prisma.payment.findUnique.mockResolvedValue({ ...pending, status: 'COMPLETED' });
    expect(await make(prisma, konnect).confirmKonnectPayment('ref123')).toBe('COMPLETED');
    expect(konnect.getPayment).not.toHaveBeenCalled();

    prisma.payment.findUnique.mockResolvedValue(pending);
    prisma.payment.updateMany.mockResolvedValue({ count: 0 }); // a concurrent webhook won the race
    await make(prisma, konnect).confirmKonnectPayment('ref123');
    expect(prisma.subscription.upsert).not.toHaveBeenCalled();
  });
});
