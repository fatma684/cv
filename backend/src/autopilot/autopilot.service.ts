import { Injectable, NotFoundException } from '@nestjs/common';
import { AutopilotItemStatus, AutopilotMode, JobMatchStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { JobsService } from '../jobs/jobs.service';
import { selectForAutopilot } from './autopilot-rules';
import { UpdateAutopilotDto } from './autopilot.dto';

/**
 * Autopilot prepares applications from the user's matches, within their rules.
 * It never sends anything: "approve" creates the application folder (tailored checklist,
 * offer papers) and the user sends it, then records the proof in the tracker.
 */
@Injectable()
export class AutopilotService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jobs: JobsService,
  ) {}

  async getSettings(userId: string) {
    return (
      (await this.prisma.autopilotSettings.findUnique({ where: { userId } })) ?? {
        active: false, mode: AutopilotMode.PREPARE, minScore: 80, maxPerDay: 5, neverCompanies: [] as string[],
      }
    );
  }

  updateSettings(userId: string, dto: UpdateAutopilotDto) {
    const data = {
      active: dto.active,
      mode: dto.mode,
      minScore: dto.minScore,
      maxPerDay: dto.maxPerDay,
      neverCompanies: dto.neverCompanies?.map((c) => c.trim()).filter(Boolean).slice(0, 50),
    };
    return this.prisma.autopilotSettings.upsert({
      where: { userId },
      create: { userId, ...data },
      update: data,
    });
  }

  /** Queues today's applications according to the rules (idempotent: one item per match). */
  async prepare(userId: string, now = new Date()) {
    const settings = await this.prisma.autopilotSettings.findUnique({ where: { userId } });
    if (!settings?.active || settings.mode === AutopilotMode.SUGGEST) return 0;

    const startOfDay = new Date(now);
    startOfDay.setHours(0, 0, 0, 0);
    const [preparedToday, matches] = await Promise.all([
      this.prisma.autopilotItem.count({ where: { userId, createdAt: { gte: startOfDay } } }),
      this.prisma.jobMatch.findMany({
        where: { userId, status: { in: [JobMatchStatus.NEW, JobMatchStatus.SAVED] }, score: { gte: settings.minScore } },
        include: { jobOffer: { select: { company: true, deadline: true, closedAt: true } } },
        orderBy: { score: 'desc' },
        take: 100,
      }),
    ]);
    const queued = new Set(
      (await this.prisma.autopilotItem.findMany({ where: { userId, matchId: { in: matches.map((m) => m.id) } }, select: { matchId: true } })).map((i) => i.matchId),
    );
    const picks = selectForAutopilot(
      matches.filter((m) => !queued.has(m.id)).map((m) => ({
        matchId: m.id, score: m.score, company: m.jobOffer.company, deadline: m.jobOffer.deadline,
        closed: !!m.jobOffer.closedAt, missingDocuments: (m.missingDocuments as string[]) ?? [],
      })),
      settings,
      preparedToday,
      now,
    );
    for (const p of picks) {
      const item = await this.prisma.autopilotItem.create({ data: { userId, matchId: p.matchId, status: p.status, reason: p.reason } });
      if (settings.mode === AutopilotMode.AUTO_PREPARE && p.status === 'WAITING') await this.approve(userId, item.id);
    }
    return picks.length;
  }

  async queue(userId: string) {
    await this.prepare(userId);
    const items = await this.prisma.autopilotItem.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take: 60 });
    const matches = await this.prisma.jobMatch.findMany({
      where: { id: { in: items.map((i) => i.matchId) } },
      include: { jobOffer: { select: { title: true, company: true, city: true, url: true } } },
    });
    const byId = new Map(matches.map((m) => [m.id, m]));
    return items.filter((i) => byId.has(i.matchId)).map((i) => {
      const m = byId.get(i.matchId)!;
      return { ...i, score: m.score, offer: m.jobOffer, missingDocuments: (m.missingDocuments as string[]) ?? [] };
    });
  }

  /** Builds the application folder for this match. The user sends it themselves. */
  async approve(userId: string, itemId: string) {
    const item = await this.find(userId, itemId);
    const { folderId } = await this.jobs.apply(userId, item.matchId);
    return this.prisma.autopilotItem.update({
      where: { id: item.id },
      data: { status: AutopilotItemStatus.APPROVED, folderId, decidedAt: new Date() },
    });
  }

  async skip(userId: string, itemId: string) {
    const item = await this.find(userId, itemId);
    return this.prisma.autopilotItem.update({ where: { id: item.id }, data: { status: AutopilotItemStatus.SKIPPED, decidedAt: new Date() } });
  }

  private async find(userId: string, id: string) {
    const item = await this.prisma.autopilotItem.findFirst({ where: { id, userId } });
    if (!item) throw new NotFoundException('Autopilot item not found');
    return item;
  }
}
