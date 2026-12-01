import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { FolderStatus } from '@prisma/client';
import { AuthenticatedUser, CurrentUser } from '../auth/decorators/auth.decorators';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PrismaService } from '../prisma/prisma.service';

@ApiTags('Dashboard')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('summary')
  @ApiOperation({ summary: 'Get SaaS dashboard statistics and folder progress' })
  async getSummary(@CurrentUser() user: AuthenticatedUser) {
    const [cvs, coverLettersCount, folders, recentAnalyses, subscription] =
      await Promise.all([
        this.prisma.cV.findMany({
          where: { userId: user.id },
          select: { id: true, title: true, atsScore: true, qualityScore: true, updatedAt: true },
          orderBy: { updatedAt: 'desc' },
        }),
        this.prisma.coverLetter.count({ where: { userId: user.id } }),
        this.prisma.applicationFolder.findMany({
          where: { userId: user.id, status: { not: FolderStatus.ARCHIVED } },
          include: {
            country: true,
            trainingType: true,
            language: true,
            checklist: {
              select: { id: true, progressPercent: true },
            },
          },
          orderBy: { updatedAt: 'desc' },
          take: 6,
        }),
        this.prisma.aIAnalysis.findMany({
          where: { userId: user.id },
          orderBy: { createdAt: 'desc' },
          take: 5,
          select: {
            id: true,
            targetType: true,
            actionType: true,
            status: true,
            explanation: true,
            createdAt: true,
          },
        }),
        this.prisma.subscription.findUnique({
          where: { userId: user.id },
          select: { plan: true, monthlyAiQuota: true, monthlyAiUsed: true },
        }),
      ]);

    const scoredCvs = cvs.filter((c) => typeof c.atsScore === 'number');
    const avgAtsScore =
      scoredCvs.length > 0
        ? Math.round(
            scoredCvs.reduce((acc, c) => acc + (c.atsScore ?? 0), 0) /
              scoredCvs.length,
          )
        : 0;

    return {
      stats: {
        totalCvs: cvs.length,
        totalCoverLetters: coverLettersCount,
        activeFolders: folders.length,
        avgAtsScore,
      },
      folders: folders.map((f) => ({
        id: f.id,
        title: f.title,
        status: f.status,
        professionalField: f.professionalField,
        country: f.country,
        trainingType: f.trainingType,
        progressPercent: f.checklist?.progressPercent ?? 0,
        deadline: f.deadline,
      })),
      recentCvs: cvs.slice(0, 4),
      recentAnalyses,
      subscription,
    };
  }
}
