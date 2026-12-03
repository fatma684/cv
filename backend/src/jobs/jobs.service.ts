import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  AlertChannel,
  AlertFrequency,
  ChecklistItemStatus,
  FolderStatus,
  JobMatchStatus,
  OpportunityType,
  Prisma,
} from '@prisma/client';
import OpenAI from 'openai';
import { ApplicationsService } from '../applications/applications.service';
import { AppLoggerService } from '../common/logger/app-logger.service';
import { CvContentData } from '../cvs/cv.types';
import { PrismaService } from '../prisma/prisma.service';
import {
  IngestOffersDto,
  LogAutomationRunDto,
  UpsertJobPreferenceDto,
} from './dto/jobs.dto';
import { cvText, matchOffer, MatchResult } from './job-matcher';

const MIN_STORED_SCORE = 40;
const OFFER_MAX_AGE_DAYS = 45;

const TRAINING_CODE: Record<OpportunityType, string> = {
  AUSBILDUNG: 'AUSBILDUNG',
  INTERNSHIP: 'INTERNSHIP',
  JOB: 'WORK_VISA',
};
const COUNTRY_LANGUAGE_CODE: Record<string, string> = { DE: 'de', CH: 'de', FR: 'fr', BE: 'fr' };

@Injectable()
export class JobsService {
  private readonly openai: OpenAI | null;
  private readonly model: string;
  private readonly aiTopN: number;

  constructor(
    private readonly prisma: PrismaService,
    private readonly applications: ApplicationsService,
    private readonly config: ConfigService,
    private readonly logger: AppLoggerService,
  ) {
    const apiKey = this.config.get<string>('OPENAI_API_KEY', '').trim();
    this.openai = apiKey && !apiKey.includes('CHANGE_ME') ? new OpenAI({ apiKey }) : null;
    this.model = this.config.get<string>('OPENAI_MODEL', 'gpt-4o-mini');
    this.aiTopN = Number(this.config.get<string>('MATCH_AI_TOP_N', '5'));
  }

  // ---------------------------------------------------------------------------
  // Preferences
  // ---------------------------------------------------------------------------

  getPreferences(userId: string) {
    return this.prisma.jobPreference.findUnique({ where: { userId } });
  }

  async upsertPreferences(userId: string, dto: UpsertJobPreferenceDto) {
    if (dto.cvId) {
      const cv = await this.prisma.cV.findFirst({ where: { id: dto.cvId, userId } });
      if (!cv) throw new NotFoundException('CV not found');
    }
    if (dto.alertChannel === AlertChannel.TELEGRAM && !dto.telegramChatId?.trim()) {
      throw new BadRequestException('Telegram chat id is required for Telegram alerts');
    }
    const existing = await this.getPreferences(userId);
    const data = {
      opportunityTypes: dto.opportunityTypes,
      countryCode: dto.countryCode.toUpperCase(),
      cities: dto.cities.map((c) => c.trim()).filter(Boolean),
      professionalField: dto.professionalField.trim(),
      keywords: dto.keywords.map((k) => k.trim()).filter(Boolean),
      remoteOk: dto.remoteOk,
      minScore: dto.minScore ?? existing?.minScore ?? 60,
      cvId: dto.cvId ?? null,
      alertChannel: dto.alertChannel,
      alertFrequency: dto.alertFrequency,
      telegramChatId: dto.telegramChatId?.trim() || null,
      aiConsent: dto.aiConsent,
      visibleToEmployers: dto.visibleToEmployers ?? existing?.visibleToEmployers ?? false,
      consentAt: dto.aiConsent ? (existing?.aiConsent ? existing.consentAt : new Date()) : null,
    };
    const saved = await this.prisma.jobPreference.upsert({
      where: { userId },
      create: { userId, ...data },
      update: data,
    });
    if (saved.aiConsent) {
      await this.runMatching(userId);
    }
    return saved;
  }

  // ---------------------------------------------------------------------------
  // Matches (user side)
  // ---------------------------------------------------------------------------

  listMatches(userId: string, status?: JobMatchStatus) {
    return this.prisma.jobMatch.findMany({
      where: { userId, ...(status ? { status } : {}) },
      include: { jobOffer: true },
      orderBy: [{ score: 'desc' }, { createdAt: 'desc' }],
      take: 100,
    });
  }

  async getMatch(userId: string, id: string) {
    const match = await this.prisma.jobMatch.findFirst({
      where: { id, userId },
      include: { jobOffer: true },
    });
    if (!match) throw new NotFoundException('Match not found');
    return match;
  }

  async updateStatus(userId: string, id: string, status: JobMatchStatus) {
    const match = await this.getMatch(userId, id);
    if (match.status === JobMatchStatus.APPLIED && status !== JobMatchStatus.APPLIED) {
      throw new BadRequestException('An applied match cannot change status');
    }
    return this.prisma.jobMatch.update({ where: { id: match.id }, data: { status } });
  }

  async stats(userId: string) {
    const groups = await this.prisma.jobMatch.groupBy({
      by: ['status'],
      where: { userId },
      _count: { _all: true },
    });
    const out = { NEW: 0, SAVED: 0, APPLIED: 0, DISMISSED: 0 };
    for (const g of groups) out[g.status] = g._count._all;
    return out;
  }

  /** Skills employers ask for that the user's CV lacks, ranked by how many matches mention them. */
  async keywords(userId: string) {
    const matches = await this.prisma.jobMatch.findMany({
      where: { userId, status: { in: [JobMatchStatus.NEW, JobMatchStatus.SAVED] } },
      select: { missingSkills: true },
    });
    const counts = new Map<string, number>();
    for (const m of matches) {
      for (const s of (m.missingSkills as string[]) ?? []) counts.set(s, (counts.get(s) ?? 0) + 1);
    }
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 12)
      .map(([skill, count]) => ({ skill, count }));
  }

  async deleteAllMatches(userId: string) {
    const { count } = await this.prisma.jobMatch.deleteMany({
      where: { userId, status: { not: JobMatchStatus.APPLIED } },
    });
    return { deleted: count };
  }

  /** Turns a match into an application folder with the country checklist + what this offer asks for. */
  async apply(userId: string, id: string) {
    const match = await this.getMatch(userId, id);
    if (match.applicationFolderId) {
      return { folderId: match.applicationFolderId };
    }
    const offer = match.jobOffer;
    const prefs = await this.getPreferences(userId);
    const [country, trainingType, language] = await Promise.all([
      this.prisma.country.findUnique({ where: { code: offer.countryCode.toUpperCase() } }),
      this.prisma.trainingType.findUnique({ where: { code: TRAINING_CODE[offer.type] } }),
      this.prisma.language.findUnique({
        where: { code: COUNTRY_LANGUAGE_CODE[offer.countryCode.toUpperCase()] ?? 'en' },
      }),
    ]);
    if (!country || !trainingType || !language) {
      throw new BadRequestException('This country or opportunity type is not supported yet');
    }

    const folder = await this.applications.create(
      userId,
      {
        title: `${offer.title} — ${offer.company ?? offer.city ?? ''}`.slice(0, 160).trim(),
        countryId: country.id,
        trainingTypeId: trainingType.id,
        languageId: language.id,
        professionalField: (prefs?.professionalField ?? offer.title).slice(0, 120),
        company: offer.company?.slice(0, 160),
        deadline: offer.deadline?.toISOString(),
        notes: `Source offer: ${offer.url}`,
      },
      ((match.missingDocuments as string[]) ?? []).map((title) => ({
        title: title.slice(0, 160),
        description: `Requested by the offer "${offer.title}".`,
        category: 'offer',
        isRequired: true,
      })),
    );

    await this.prisma.jobMatch.update({
      where: { id: match.id },
      data: { status: JobMatchStatus.APPLIED, applicationFolderId: folder.id },
    });
    return { folderId: folder.id };
  }

  // ---------------------------------------------------------------------------
  // Matching engine
  // ---------------------------------------------------------------------------

  /** Matches one user (or every consenting user) against recent offers. Never touches user-set statuses. */
  async runMatching(userId?: string) {
    const prefsList = await this.prisma.jobPreference.findMany({
      where: { aiConsent: true, ...(userId ? { userId } : {}) },
    });
    const since = new Date(Date.now() - OFFER_MAX_AGE_DAYS * 86400_000);
    let created = 0;
    let updated = 0;

    for (const prefs of prefsList) {
      const cv = await this.prisma.cV.findFirst({
        where: { userId: prefs.userId, ...(prefs.cvId ? { id: prefs.cvId } : {}) },
        orderBy: { updatedAt: 'desc' },
      });
      if (!cv) continue;
      const cvData = cv.currentData as unknown as CvContentData;

      const offers = await this.prisma.jobOffer.findMany({
        where: {
          OR: [{ countryCode: prefs.countryCode }, ...(prefs.remoteOk ? [{ remote: true }] : [])],
          type: { in: prefs.opportunityTypes },
          fetchedAt: { gte: since },
          closedAt: null,
        },
        orderBy: { fetchedAt: 'desc' },
        take: 1000,
      });

      const scored = offers
        .map((offer) => ({ offer, result: matchOffer(cvData, prefs, offer) }))
        .filter((s) => s.result.score >= MIN_STORED_SCORE)
        .sort((a, b) => b.result.score - a.result.score);

      const existing = new Map(
        (
          await this.prisma.jobMatch.findMany({
            where: { userId: prefs.userId, jobOfferId: { in: scored.map((s) => s.offer.id) } },
            select: { jobOfferId: true, status: true },
          })
        ).map((m) => [m.jobOfferId, m.status]),
      );

      let aiBudget = this.aiTopN;
      for (const { offer, result } of scored) {
        const status = existing.get(offer.id);
        if (status === JobMatchStatus.APPLIED || status === JobMatchStatus.DISMISSED) continue;

        let final = result;
        if (!status && aiBudget > 0) {
          aiBudget -= 1;
          final = await this.refineWithAi(cvData, offer, result);
        }
        const data = {
          cvId: cv.id,
          score: final.score,
          reasons: final.reasons as Prisma.InputJsonValue,
          missingSkills: final.missingSkills as Prisma.InputJsonValue,
          missingDocuments: final.missingDocuments as Prisma.InputJsonValue,
          tips: final.tips as Prisma.InputJsonValue,
          breakdown: final.breakdown as unknown as Prisma.InputJsonValue,
        };
        if (status) {
          // Keep AI-refined text from the first run; only refresh the score.
          await this.prisma.jobMatch.update({
            where: { userId_jobOfferId: { userId: prefs.userId, jobOfferId: offer.id } },
            data: { score: final.score, cvId: cv.id, breakdown: final.breakdown as unknown as Prisma.InputJsonValue },
          });
          updated += 1;
        } else {
          await this.prisma.jobMatch.create({ data: { userId: prefs.userId, jobOfferId: offer.id, ...data } });
          created += 1;
        }
      }
    }
    return { users: prefsList.length, created, updated };
  }

  /** Optional: rewrite reasons/tips with OpenAI. The score stays deterministic so it is explainable. */
  private async refineWithAi(
    cv: CvContentData,
    offer: { title: string; company: string | null; description: string | null; countryCode: string },
    base: MatchResult,
  ): Promise<MatchResult> {
    if (!this.openai) return base;
    try {
      const completion = await this.openai.chat.completions.create({
        model: this.model,
        temperature: 0.2,
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content:
              'You are a career coach for international applicants. Compare the CV with the job offer. ' +
              'Reply strictly in JSON: {"reasons": string[] (max 4, why the candidate fits), ' +
              '"missingDocuments": string[] (documents the offer explicitly asks for that are likely missing), ' +
              '"tips": string[] (max 5 concrete, offer-specific actions)}. English, short sentences. Never invent facts.',
          },
          {
            role: 'user',
            content: JSON.stringify({
              cv: cvText(cv).slice(0, 4000),
              offer: { ...offer, description: offer.description?.slice(0, 4000) },
              alreadyDetected: base,
            }),
          },
        ],
      });
      const parsed = JSON.parse(completion.choices[0]?.message?.content ?? '{}') as Partial<MatchResult>;
      const strings = (v: unknown, max: number) =>
        Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(0, max) : [];
      return {
        ...base,
        reasons: strings(parsed.reasons, 4).length ? strings(parsed.reasons, 4) : base.reasons,
        missingDocuments: [...new Set([...base.missingDocuments, ...strings(parsed.missingDocuments, 4)])],
        tips: strings(parsed.tips, 5).length ? strings(parsed.tips, 5) : base.tips,
      };
    } catch (err) {
      this.logger.warn(`AI refinement skipped: ${(err as Error).message}`, 'JobsService');
      return base;
    }
  }

  // ---------------------------------------------------------------------------
  // Automation (called by n8n)
  // ---------------------------------------------------------------------------

  /** What to search for. Contains no personal data. */
  async searchProfiles() {
    const prefs = await this.prisma.jobPreference.findMany({
      where: { aiConsent: true },
      select: { countryCode: true, opportunityTypes: true, professionalField: true, keywords: true, cities: true },
    });
    const seen = new Map<string, { countryCode: string; type: OpportunityType; keyword: string; city: string | null }>();
    for (const p of prefs) {
      const keywords = p.keywords.length ? p.keywords : [p.professionalField];
      const cities = p.cities.length ? p.cities : [null];
      for (const type of p.opportunityTypes) {
        for (const keyword of keywords) {
          for (const city of cities) {
            const key = `${p.countryCode}|${type}|${keyword.toLowerCase()}|${city?.toLowerCase() ?? ''}`;
            if (!seen.has(key)) seen.set(key, { countryCode: p.countryCode, type, keyword, city });
          }
        }
      }
    }
    return [...seen.values()].slice(0, 200);
  }

  async ingestOffers(dto: IngestOffersDto) {
    let upserted = 0;
    for (const o of dto.offers) {
      const data = {
        title: o.title,
        company: o.company ?? null,
        city: o.city ?? null,
        countryCode: o.countryCode.toUpperCase(),
        type: o.type,
        url: o.url,
        description: o.description ?? null,
        startDate: o.startDate ? new Date(o.startDate) : null,
        deadline: o.deadline ? new Date(o.deadline) : null,
        postedAt: o.postedAt ? new Date(o.postedAt) : null,
        fetchedAt: new Date(),
      };
      await this.prisma.jobOffer.upsert({
        where: { source_externalId: { source: dto.source, externalId: o.externalId } },
        create: { source: dto.source, externalId: o.externalId, ...data },
        update: data,
      });
      upserted += 1;
    }
    return { upserted };
  }

  async digests(frequency: AlertFrequency) {
    const prefs = await this.prisma.jobPreference.findMany({
      where: { aiConsent: true, alertFrequency: frequency, alertChannel: { not: AlertChannel.NONE } },
      include: { user: { select: { email: true, isActive: true, profile: { select: { firstName: true, preferredLocale: true } } } } },
    });
    const appUrl = this.config.get<string>('APP_PUBLIC_URL', 'http://localhost:3000');
    const out = [];
    for (const p of prefs) {
      if (!p.user.isActive) continue;
      const matches = await this.prisma.jobMatch.findMany({
        where: { userId: p.userId, status: JobMatchStatus.NEW, notifiedAt: null, score: { gte: p.minScore } },
        include: { jobOffer: { select: { title: true, company: true, city: true } } },
        orderBy: { score: 'desc' },
        take: 10,
      });
      if (matches.length === 0) continue;
      out.push({
        email: p.user.email,
        firstName: p.user.profile?.firstName ?? '',
        locale: p.user.profile?.preferredLocale ?? 'en',
        channel: p.alertChannel,
        telegramChatId: p.telegramChatId,
        matches: matches.map((m) => ({
          id: m.id,
          score: m.score,
          title: m.jobOffer.title,
          company: m.jobOffer.company,
          city: m.jobOffer.city,
          link: `${appUrl}/jobs/${m.id}`,
        })),
      });
    }
    return out;
  }

  async ackDigests(matchIds: string[]) {
    const { count } = await this.prisma.jobMatch.updateMany({
      where: { id: { in: matchIds }, notifiedAt: null },
      data: { notifiedAt: new Date() },
    });
    return { acknowledged: count };
  }

  /** Folders with a deadline in the next 7 days that still miss required items. */
  async reminders() {
    const now = new Date();
    const folders = await this.prisma.applicationFolder.findMany({
      where: {
        status: { in: [FolderStatus.DRAFT, FolderStatus.IN_PROGRESS, FolderStatus.READY] },
        deadline: { gte: now, lte: new Date(now.getTime() + 7 * 86400_000) },
        user: { isActive: true },
      },
      include: {
        user: { select: { email: true, profile: { select: { firstName: true, preferredLocale: true } } } },
        checklist: { include: { items: true } },
      },
    });
    const appUrl = this.config.get<string>('APP_PUBLIC_URL', 'http://localhost:3000');
    return folders
      .map((f) => ({
        email: f.user.email,
        firstName: f.user.profile?.firstName ?? '',
        locale: f.user.profile?.preferredLocale ?? 'en',
        folderTitle: f.title,
        deadline: f.deadline,
        link: `${appUrl}/applications/${f.id}`,
        missing: (f.checklist?.items ?? [])
          .filter(
            (i) =>
              i.isRequired &&
              i.status !== ChecklistItemStatus.UPLOADED &&
              i.status !== ChecklistItemStatus.VERIFIED,
          )
          .map((i) => i.title),
      }))
      .filter((r) => r.missing.length > 0);
  }

  logRun(dto: LogAutomationRunDto) {
    return this.prisma.automationRun.create({
      data: {
        workflow: dto.workflow,
        status: dto.status.toUpperCase(),
        message: dto.message,
        stats: dto.stats as Prisma.InputJsonValue | undefined,
      },
    });
  }

  async adminOverview() {
    const since = new Date(Date.now() - 86400_000);
    const [runs, offersToday, matchesToday, bySource, consenting] = await Promise.all([
      this.prisma.automationRun.findMany({ orderBy: { createdAt: 'desc' }, take: 30 }),
      this.prisma.jobOffer.count({ where: { fetchedAt: { gte: since } } }),
      this.prisma.jobMatch.count({ where: { createdAt: { gte: since } } }),
      this.prisma.jobOffer.groupBy({ by: ['source'], _count: { _all: true } }),
      this.prisma.jobPreference.count({ where: { aiConsent: true } }),
    ]);
    const failed24h = runs.filter((r) => r.status !== 'OK' && r.createdAt >= since).length;
    return {
      offersToday,
      matchesToday,
      failed24h,
      consentingUsers: consenting,
      sources: bySource.map((s) => ({ source: s.source, offers: s._count._all })),
      runs,
    };
  }
}
