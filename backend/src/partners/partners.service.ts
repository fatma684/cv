import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { FolderStatus, InvitationStatus, JobMatchStatus } from '@prisma/client';
import { randomUUID } from 'crypto';
import { AuditService } from '../common/audit/audit.service';
import { CvContentData } from '../cvs/cv.types';
import { detectSkills, cvText } from '../jobs/job-matcher';
import { JobsService } from '../jobs/jobs.service';
import { PrismaService } from '../prisma/prisma.service';
import { CreatePostingDto } from './partners.dto';

const INVITES_PER_POSTING = 10;
const STRONG = 70;

/** Employers publish postings and invite consenting candidates; universities see aggregated placement. */
@Injectable()
export class PartnersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jobs: JobsService,
    private readonly audit: AuditService,
    private readonly config: ConfigService,
  ) {}

  // ---------------------------------------------------------------- employers

  async postings(employerId: string) {
    const postings = await this.prisma.employerPosting.findMany({
      where: { ownerId: employerId },
      include: { jobOffer: true },
      orderBy: { createdAt: 'desc' },
    });
    const offerIds = postings.map((p) => p.jobOfferId);
    const [strong, invites] = await Promise.all([
      this.prisma.jobMatch.groupBy({ by: ['jobOfferId'], where: { jobOfferId: { in: offerIds }, score: { gte: STRONG } }, _count: { _all: true } }),
      this.prisma.invitation.groupBy({ by: ['jobOfferId'], where: { employerId, jobOfferId: { in: offerIds } }, _count: { _all: true } }),
    ]);
    const s = new Map(strong.map((x) => [x.jobOfferId, x._count._all]));
    const i = new Map(invites.map((x) => [x.jobOfferId, x._count._all]));
    return postings.map((p) => ({ id: p.id, offer: p.jobOffer, strongMatches: s.get(p.jobOfferId) ?? 0, invitations: i.get(p.jobOfferId) ?? 0 }));
  }

  async createPosting(employerId: string, dto: CreatePostingDto) {
    const profile = await this.prisma.profile.findUnique({ where: { userId: employerId } });
    const app = this.config.get<string>('APP_PUBLIC_URL', 'http://localhost:3000').replace(/\/$/, '');
    const offer = await this.prisma.jobOffer.create({
      data: {
        source: 'direct',
        externalId: randomUUID(),
        title: dto.title.trim(),
        company: profile?.organization ?? null,
        city: dto.city?.trim() || null,
        countryCode: dto.countryCode.toUpperCase(),
        type: dto.type,
        remote: dto.remote ?? false,
        url: `${app}/jobs`,
        description: [dto.description.trim(), dto.skills?.length ? `Skills: ${dto.skills.join(', ')}` : ''].filter(Boolean).join('\n\n'),
        deadline: dto.deadline ? new Date(dto.deadline) : null,
        postedAt: new Date(),
      },
    });
    const posting = await this.prisma.employerPosting.create({ data: { ownerId: employerId, jobOfferId: offer.id } });
    // Score every consenting candidate against the new posting, in the background.
    void this.jobs.runMatching().catch(() => undefined);
    return { id: posting.id, offer };
  }

  async closePosting(employerId: string, postingId: string) {
    const p = await this.ownPosting(employerId, postingId);
    await this.prisma.jobOffer.update({ where: { id: p.jobOfferId }, data: { closedAt: new Date() } });
    return { closed: true };
  }

  /** Candidates who chose to be visible, best score first. Names only after they accept an invitation. */
  async candidates(employerId: string, postingId: string) {
    const p = await this.ownPosting(employerId, postingId);
    const matches = await this.prisma.jobMatch.findMany({
      where: { jobOfferId: p.jobOfferId, score: { gte: 60 }, user: { isActive: true, jobPreference: { visibleToEmployers: true, aiConsent: true } } },
      orderBy: { score: 'desc' },
      take: 50,
      include: { user: { select: { id: true, email: true, profile: { select: { firstName: true, lastName: true } }, jobPreference: { select: { cities: true, professionalField: true } } } } },
    });
    const invites = await this.prisma.invitation.findMany({ where: { employerId, jobOfferId: p.jobOfferId } });
    const byCandidate = new Map(invites.map((i) => [i.candidateId, i]));
    const cvs = await this.prisma.cV.findMany({ where: { id: { in: matches.map((m) => m.cvId).filter((x): x is string => !!x) } } });
    const cvById = new Map(cvs.map((c) => [c.id, c.currentData as unknown as CvContentData]));
    return matches.map((m) => {
      const inv = byCandidate.get(m.userId);
      const cv = m.cvId ? cvById.get(m.cvId) : undefined;
      const accepted = inv?.status === InvitationStatus.ACCEPTED;
      return {
        candidateId: m.userId,
        score: m.score,
        headline: m.user.jobPreference?.professionalField ?? cv?.experiences?.[0]?.title ?? '',
        city: m.user.jobPreference?.cities?.[0] ?? '',
        degree: cv?.education?.[0]?.degree ?? '',
        skills: cv ? detectSkills(cvText(cv)).slice(0, 6) : [],
        invitation: inv?.status ?? null,
        name: accepted ? [m.user.profile?.firstName, m.user.profile?.lastName].filter(Boolean).join(' ') : null,
        email: accepted ? m.user.email : null,
      };
    });
  }

  async invite(employerId: string, postingId: string, candidateId: string) {
    const p = await this.ownPosting(employerId, postingId);
    const visible = await this.prisma.jobMatch.findFirst({
      where: { jobOfferId: p.jobOfferId, userId: candidateId, user: { jobPreference: { visibleToEmployers: true } } },
    });
    if (!visible) throw new ForbiddenException('This candidate is not visible for this posting');
    const used = await this.prisma.invitation.count({ where: { employerId, jobOfferId: p.jobOfferId } });
    if (used >= INVITES_PER_POSTING) throw new BadRequestException(`You can send ${INVITES_PER_POSTING} invitations per posting`);
    try {
      const inv = await this.prisma.invitation.create({ data: { employerId, candidateId, jobOfferId: p.jobOfferId } });
      await this.audit.log(employerId, 'employer.invite', candidateId, { postingId });
      return inv;
    } catch {
      throw new ConflictException('Already invited');
    }
  }

  // --------------------------------------------------------------- candidates

  async myInvitations(candidateId: string) {
    const list = await this.prisma.invitation.findMany({
      where: { candidateId },
      orderBy: { createdAt: 'desc' },
      include: { employer: { select: { profile: { select: { organization: true } } } } },
    });
    const offers = await this.prisma.jobOffer.findMany({ where: { id: { in: list.map((i) => i.jobOfferId) } }, select: { id: true, title: true, city: true } });
    const byId = new Map(offers.map((o) => [o.id, o]));
    return list.map((i) => ({ id: i.id, status: i.status, createdAt: i.createdAt, company: i.employer.profile?.organization ?? '', offer: byId.get(i.jobOfferId) ?? null }));
  }

  async answer(candidateId: string, id: string, accept: boolean) {
    const inv = await this.prisma.invitation.findFirst({ where: { id, candidateId } });
    if (!inv) throw new NotFoundException('Invitation not found');
    if (accept) {
      // Accepting puts the posting in the candidate's matches so they can apply like any other offer.
      await this.prisma.jobMatch.updateMany({ where: { userId: candidateId, jobOfferId: inv.jobOfferId, status: JobMatchStatus.DISMISSED }, data: { status: JobMatchStatus.SAVED } });
    }
    await this.audit.log(candidateId, accept ? 'invitation.accept' : 'invitation.decline', inv.employerId);
    return this.prisma.invitation.update({ where: { id }, data: { status: accept ? InvitationStatus.ACCEPTED : InvitationStatus.DECLINED, answeredAt: new Date() } });
  }

  // ------------------------------------------------------------- universities

  private async universityCode(userId: string) {
    const code = (await this.prisma.profile.findUnique({ where: { userId } }))?.universityCode;
    if (!code) throw new BadRequestException('This account has no university code');
    return code;
  }

  /** Aggregated placement of students who linked their account and chose to share. */
  async cohort(universityId: string, program?: string) {
    const code = await this.universityCode(universityId);
    const students = await this.prisma.profile.findMany({
      where: { universityCode: code, shareWithSchool: true, user: { isActive: true, role: 'USER' } },
      select: { userId: true, firstName: true, lastName: true, targetField: true },
    });
    const programs = [...new Set(students.map((s) => s.targetField || 'Other'))].sort();
    const inScope = program ? students.filter((s) => (s.targetField || 'Other') === program) : students;
    const ids = inScope.map((s) => s.userId);
    const since = new Date(Date.now() - 42 * 86400_000);
    const [folders, strong, gapsRows] = await Promise.all([
      this.prisma.applicationFolder.findMany({ where: { userId: { in: ids } }, select: { userId: true, status: true } }),
      this.prisma.jobMatch.groupBy({ by: ['userId'], where: { userId: { in: ids }, score: { gte: STRONG }, createdAt: { gte: since } } }),
      this.prisma.jobMatch.findMany({ where: { userId: { in: ids } }, select: { missingSkills: true } }),
    ]);
    const reached = (statuses: FolderStatus[]) => new Set(folders.filter((f) => statuses.includes(f.status)).map((f) => f.userId)).size;
    const pct = (n: number) => (ids.length ? Math.round((n / ids.length) * 100) : 0);
    const counts = new Map<string, number>();
    for (const m of gapsRows) for (const s of (m.missingSkills as string[]) ?? []) counts.set(s, (counts.get(s) ?? 0) + 1);
    const withStrong = new Set(strong.map((s) => s.userId));
    return {
      code,
      programs,
      students: ids.length,
      applied: pct(reached([FolderStatus.SUBMITTED, FolderStatus.INTERVIEW, FolderStatus.OFFER, FolderStatus.REJECTED])),
      interviews: pct(reached([FolderStatus.INTERVIEW, FolderStatus.OFFER])),
      offers: pct(reached([FolderStatus.OFFER])),
      gaps: [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([skill, n]) => ({ skill, share: gapsRows.length ? Math.round((n / gapsRows.length) * 100) : 0 })),
      needHelp: inScope.filter((s) => !withStrong.has(s.userId)).slice(0, 20).map((s) => ({ id: s.userId, name: `${s.firstName} ${s.lastName}`.trim(), program: s.targetField || 'Other' })),
    };
  }

  async offerAdvising(universityId: string, studentId: string) {
    const code = await this.universityCode(universityId);
    const student = await this.prisma.profile.findFirst({ where: { userId: studentId, universityCode: code, shareWithSchool: true } });
    if (!student) throw new NotFoundException('Student not found in your cohort');
    await this.audit.log(universityId, 'university.advising', studentId);
    return { offered: true };
  }

  private async ownPosting(employerId: string, id: string) {
    const p = await this.prisma.employerPosting.findFirst({ where: { id, ownerId: employerId } });
    if (!p) throw new NotFoundException('Posting not found');
    return p;
  }
}

