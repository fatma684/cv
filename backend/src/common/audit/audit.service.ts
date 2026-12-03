import { Global, Injectable, Module } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

/** Append-only record of sensitive actions (data export, deletion, role changes, invitations, payment anomalies). */
@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  async log(actorId: string | null, action: string, target?: string, meta?: Record<string, unknown>) {
    await this.prisma.auditLog
      .create({ data: { actorId, action, target, meta: meta as Prisma.InputJsonValue | undefined } })
      .catch(() => undefined); // auditing must never break the user's action
  }

  list(take = 50) {
    return this.prisma.auditLog.findMany({ orderBy: { createdAt: 'desc' }, take });
  }
}

@Global()
@Module({ providers: [AuditService], exports: [AuditService] })
export class AuditModule {}
