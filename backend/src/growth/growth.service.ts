import { Injectable, NotFoundException } from '@nestjs/common';
import { JobMatchStatus } from '@prisma/client';
import { CvContentData } from '../cvs/cv.types';
import { detectSkills, cvText } from '../jobs/job-matcher';
import { PrismaService } from '../prisma/prisma.service';
import { InterviewType, answerFeedback, interviewQuestions } from './interview-coach';

// Generic, honest learning steps; the skill name makes them specific.
const TASK_TEMPLATES = [
  { title: 'Read the official getting-started guide', detail: 'About 1 hour · the tool’s own documentation' },
  { title: 'Follow one hands-on tutorial end to end', detail: 'About 2 hours · type the code, don’t copy it' },
  { title: 'Use it in one of your own projects', detail: 'Half a day · your PFE or a small side project' },
  { title: 'Add it to your CV with what you built', detail: '10 minutes · one line with a number' },
];

@Injectable()
export class GrowthService {
  constructor(private readonly prisma: PrismaService) {}

  /** Skills your matches ask for that your CV lacks, by share of matches. */
  async gaps(userId: string) {
    const matches = await this.prisma.jobMatch.findMany({
      where: { userId, status: { not: JobMatchStatus.DISMISSED } },
      select: { missingSkills: true },
    });
    const counts = new Map<string, number>();
    for (const m of matches) for (const s of (m.missingSkills as string[]) ?? []) counts.set(s, (counts.get(s) ?? 0) + 1);
    const total = matches.length || 1;
    return {
      matches: matches.length,
      gaps: [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([skill, n]) => ({ skill, count: n, share: Math.round((n / total) * 100) })),
    };
  }

  async tasks(userId: string, skill: string) {
    const s = skill.trim().slice(0, 60);
    await this.prisma.learningTask.createMany({
      data: TASK_TEMPLATES.map((t) => ({ userId, skill: s, title: t.title, detail: t.detail })),
      skipDuplicates: true,
    });
    return this.prisma.learningTask.findMany({ where: { userId, skill: s }, orderBy: { createdAt: 'asc' } });
  }

  async setDone(userId: string, id: string, done: boolean) {
    const task = await this.prisma.learningTask.findFirst({ where: { id, userId } });
    if (!task) throw new NotFoundException('Task not found');
    return this.prisma.learningTask.update({ where: { id }, data: { done } });
  }

  async interview(userId: string, matchId: string, type: InterviewType) {
    const match = await this.prisma.jobMatch.findFirst({ where: { id: matchId, userId }, include: { jobOffer: true } });
    if (!match) throw new NotFoundException('Match not found');
    const cv = match.cvId ? await this.prisma.cV.findFirst({ where: { id: match.cvId, userId } }) : null;
    const offerSkills = detectSkills(`${match.jobOffer.title}\n${match.jobOffer.description ?? ''}`);
    const cvSkills = new Set(cv ? detectSkills(cvText(cv.currentData as unknown as CvContentData)) : []);
    return {
      offer: { title: match.jobOffer.title, company: match.jobOffer.company },
      questions: interviewQuestions(type, {
        title: match.jobOffer.title,
        company: match.jobOffer.company,
        countryCode: match.jobOffer.countryCode,
        missingSkills: (match.missingSkills as string[]) ?? [],
        matchedSkills: offerSkills.filter((s) => cvSkills.has(s)),
      }),
    };
  }

  feedback(answer: string) {
    return answerFeedback(answer);
  }
}
