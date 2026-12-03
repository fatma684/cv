import { Injectable } from '@nestjs/common';
import { AutopilotItemStatus, InvitationStatus, JobMatchStatus, PaymentStatus, Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export interface Notice {
  kind: string;
  count: number;
  href: string;
}

/**
 * The bell in the top bar: counts of things waiting for this user, computed from live data.
 * The frontend words them (4 languages); nothing here is stored or invented.
 */
@Injectable()
export class OpsService {
  constructor(private readonly prisma: PrismaService) {}

  async notifications(userId: string, role: Role): Promise<Notice[]> {
    const day = new Date(Date.now() - 86400_000);
    const list: Notice[] = [];
    const push = (kind: string, count: number, href: string) => count > 0 && list.push({ kind, count, href });

    if (role === Role.USER) {
      const [matches, approvals, emails, invites, advising] = await Promise.all([
        this.prisma.jobMatch.count({ where: { userId, status: JobMatchStatus.NEW, createdAt: { gte: day } } }),
        this.prisma.autopilotItem.count({ where: { userId, status: { in: [AutopilotItemStatus.WAITING, AutopilotItemStatus.STOPPED] } } }),
        this.prisma.inboundEmail.count({ where: { userId, handled: false } }),
        this.prisma.invitation.count({ where: { candidateId: userId, status: InvitationStatus.PENDING } }),
        this.prisma.auditLog.count({ where: { action: 'university.advising', target: userId, createdAt: { gte: new Date(Date.now() - 14 * 86400_000) } } }),
      ]);
      push('newMatches', matches, '/jobs');
      push('approvals', approvals, '/autopilot');
      push('emails', emails, '/inbox');
      push('invitations', invites, '/jobs?tab=invitations');
      push('advising', advising, '/profile');
    } else if (role === Role.EMPLOYER) {
      const accepted = await this.prisma.invitation.count({ where: { employerId: userId, status: InvitationStatus.ACCEPTED, answeredAt: { gte: new Date(Date.now() - 7 * 86400_000) } } });
      push('accepted', accepted, '/employer');
    } else if (role === Role.ADMIN) {
      const [failed, payments] = await Promise.all([
        this.prisma.automationRun.count({ where: { status: { not: 'OK' }, createdAt: { gte: day } } }),
        this.prisma.payment.count({ where: { status: PaymentStatus.PENDING, createdAt: { lte: new Date(Date.now() - 3600_000) } } }),
      ]);
      push('failedRuns', failed, '/admin');
      push('pendingPayments', payments, '/admin');
    }
    return list;
  }
}
