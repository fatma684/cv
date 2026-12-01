import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  AIActionType,
  AIAnalysisStatus,
  AITargetType,
  ChecklistItemStatus,
  Prisma,
} from '@prisma/client';
import OpenAI from 'openai';
import { AppLoggerService } from '../common/logger/app-logger.service';
import { CvAnalyzerService } from '../cvs/cv-analyzer.service';
import { CvContentData } from '../cvs/cv.types';
import { PrismaService } from '../prisma/prisma.service';
import { ProposeAiActionDto } from './dto/ai.dto';

@Injectable()
export class AiService {
  private readonly openai: OpenAI | null;
  private readonly model: string;

  constructor(
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
    private readonly cvAnalyzer: CvAnalyzerService,
    private readonly logger: AppLoggerService,
  ) {
    const apiKey = this.config.get<string>('OPENAI_API_KEY', '').trim();
    this.openai = apiKey ? new OpenAI({ apiKey }) : null;
    this.model = this.config.get<string>('OPENAI_MODEL', 'gpt-4o-mini');
  }

  async listAnalyses(userId: string) {
    return this.prisma.aIAnalysis.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 30,
    });
  }

  private async checkAndConsumeQuota(userId: string) {
    const sub = await this.prisma.subscription.findUnique({ where: { userId } });
    if (sub && sub.monthlyAiUsed >= sub.monthlyAiQuota) {
      throw new ForbiddenException(
        'Monthly AI assistant quota exceeded for your current plan',
      );
    }
    if (sub) {
      await this.prisma.subscription.update({
        where: { userId },
        data: { monthlyAiUsed: { increment: 1 } },
      });
    }
  }

  private async runStructuredCompletion(
    systemPrompt: string,
    userPrompt: string,
  ): Promise<{ explanation: string; proposedChanges: Record<string, unknown> }> {
    if (!this.openai) {
      throw new ServiceUnavailableException(
        'OPENAI_API_KEY is not configured on the server. Set it in .env to enable AI generation.',
      );
    }

    const completion = await this.openai.chat.completions.create({
      model: this.model,
      temperature: 0.3,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
    });

    const raw = completion.choices[0]?.message?.content;
    if (!raw) {
      throw new ServiceUnavailableException('Empty response from OpenAI API');
    }

    const parsed = JSON.parse(raw) as {
      explanation?: string;
      proposedChanges?: Record<string, unknown>;
    };

    return {
      explanation:
        parsed.explanation || 'Analyse et proposition générées par l’assistant IA.',
      proposedChanges: parsed.proposedChanges || {},
    };
  }

  async propose(userId: string, dto: ProposeAiActionDto) {
    await this.checkAndConsumeQuota(userId);

    let inputSnapshot: Record<string, unknown> = {};
    let systemPrompt = '';
    let userPrompt = '';

    if (dto.targetType === AITargetType.CV) {
      const cv = await this.prisma.cV.findFirst({
        where: { id: dto.targetId, userId },
      });
      if (!cv) throw new NotFoundException('CV not found');

      inputSnapshot = {
        title: cv.title,
        languageCode: cv.languageCode,
        currentData: cv.currentData,
      };

      systemPrompt = [
        'You are a senior international career coach and ATS expert.',
        'Always respond strictly in JSON with keys: "explanation" (string) and "proposedChanges" (object).',
        'For CV updates, "proposedChanges" must contain "currentData" matching the exact input JSON schema and optionally "languageCode".',
      ].join(' ');

      userPrompt = JSON.stringify({
        action: dto.actionType,
        targetLanguage: dto.targetLanguage || cv.languageCode,
        instructions: dto.instructions || '',
        cv: inputSnapshot,
      });
    } else if (dto.targetType === AITargetType.COVER_LETTER) {
      const letter = await this.prisma.coverLetter.findFirst({
        where: { id: dto.targetId, userId },
      });
      if (!letter) throw new NotFoundException('Cover letter not found');

      inputSnapshot = {
        title: letter.title,
        recipientCompany: letter.recipientCompany,
        recipientRole: letter.recipientRole,
        languageCode: letter.languageCode,
        content: letter.content,
      };

      systemPrompt = [
        'You are a senior career writer specializing in international applications.',
        'Always respond strictly in JSON with keys: "explanation" (string) and "proposedChanges" (object with "content" string and optional "languageCode").',
      ].join(' ');

      userPrompt = JSON.stringify({
        action: dto.actionType,
        targetLanguage: dto.targetLanguage || letter.languageCode,
        instructions: dto.instructions || '',
        coverLetter: inputSnapshot,
      });
    } else {
      const folder = await this.prisma.applicationFolder.findFirst({
        where: { id: dto.targetId, userId },
        include: {
          country: true,
          trainingType: true,
          language: true,
          checklist: { include: { items: { orderBy: { sortOrder: 'asc' } } } },
        },
      });
      if (!folder) throw new NotFoundException('Application folder not found');

      const missingItems = (folder.checklist?.items || [])
        .filter(
          (i) =>
            i.isRequired &&
            i.status !== ChecklistItemStatus.UPLOADED &&
            i.status !== ChecklistItemStatus.VERIFIED,
        )
        .map((i) => ({ id: i.id, title: i.title, status: i.status }));

      inputSnapshot = {
        title: folder.title,
        country: folder.country.code,
        trainingType: folder.trainingType.code,
        professionalField: folder.professionalField,
        progressPercent: folder.checklist?.progressPercent ?? 0,
        missingItems,
      };

      // Folder audit can combine deterministic missing-document detection with OpenAI advice if configured
      if (!this.openai && dto.actionType === AIActionType.FOLDER_AUDIT) {
        const explanation =
          missingItems.length === 0
            ? 'Toutes les pièces requises du dossier sont téléversées ou vérifiées.'
            : `${missingItems.length} document(s) requis manquant(s) : ${missingItems.map((m) => m.title).join(', ')}.`;

        return this.prisma.aIAnalysis.create({
          data: {
            userId,
            targetType: dto.targetType,
            targetId: dto.targetId,
            actionType: dto.actionType,
            promptSummary: `Audit dossier ${folder.title}`,
            inputSnapshot: inputSnapshot as Prisma.InputJsonValue,
            proposedChanges: { missingItems } as Prisma.InputJsonValue,
            explanation,
            status: AIAnalysisStatus.PENDING_CONFIRMATION,
          },
        });
      }

      systemPrompt = [
        'You are an international visa & academic/employment application auditor.',
        'Always respond strictly in JSON with keys: "explanation" (detailed audit summary) and "proposedChanges" (object with "missingItems" array and "recommendations" array).',
      ].join(' ');

      userPrompt = JSON.stringify({
        action: dto.actionType,
        instructions: dto.instructions || '',
        folder: inputSnapshot,
      });
    }

    const aiResult = await this.runStructuredCompletion(systemPrompt, userPrompt);

    const analysis = await this.prisma.aIAnalysis.create({
      data: {
        userId,
        targetType: dto.targetType,
        targetId: dto.targetId,
        actionType: dto.actionType,
        promptSummary: `${dto.actionType} on ${dto.targetType}`,
        inputSnapshot: inputSnapshot as Prisma.InputJsonValue,
        proposedChanges: aiResult.proposedChanges as Prisma.InputJsonValue,
        explanation: aiResult.explanation,
        status: AIAnalysisStatus.PENDING_CONFIRMATION,
      },
    });

    this.logger.log(
      `Created pending AI analysis ${analysis.id} (requires user confirmation)`,
      'AiService',
    );
    return analysis;
  }

  async confirmAndApply(userId: string, analysisId: string) {
    const analysis = await this.prisma.aIAnalysis.findFirst({
      where: { id: analysisId, userId },
    });
    if (!analysis) throw new NotFoundException('AI analysis not found');
    if (analysis.status !== AIAnalysisStatus.PENDING_CONFIRMATION) {
      throw new BadRequestException(
        `Analysis is already ${analysis.status} and cannot be re-applied`,
      );
    }

    const changes = analysis.proposedChanges as Record<string, unknown>;

    return this.prisma.$transaction(async (tx) => {
      if (analysis.targetType === AITargetType.CV && changes.currentData) {
        const cv = await tx.cV.findFirst({
          where: { id: analysis.targetId, userId },
          include: { versions: { orderBy: { versionNumber: 'desc' }, take: 1 } },
        });
        if (!cv) throw new NotFoundException('Target CV no longer exists');

        const nextData = changes.currentData as CvContentData;
        const scores = this.cvAnalyzer.analyze(nextData);
        const nextVersion = (cv.versions[0]?.versionNumber ?? 0) + 1;

        await tx.cV.update({
          where: { id: cv.id },
          data: {
            currentData: nextData as unknown as Prisma.InputJsonValue,
            languageCode:
              typeof changes.languageCode === 'string'
                ? changes.languageCode
                : cv.languageCode,
            qualityScore: scores.qualityScore,
            atsScore: scores.atsScore,
          },
        });

        await tx.cVVersion.create({
          data: {
            cvId: cv.id,
            versionNumber: nextVersion,
            summaryNote: `Assistant IA (${analysis.actionType})`,
            snapshotData: nextData as unknown as Prisma.InputJsonValue,
            qualityScore: scores.qualityScore,
            atsScore: scores.atsScore,
          },
        });
      } else if (
        analysis.targetType === AITargetType.COVER_LETTER &&
        typeof changes.content === 'string'
      ) {
        const letter = await tx.coverLetter.findFirst({
          where: { id: analysis.targetId, userId },
        });
        if (!letter) {
          throw new NotFoundException('Target cover letter no longer exists');
        }

        await tx.coverLetter.update({
          where: { id: letter.id },
          data: {
            content: changes.content,
            languageCode:
              typeof changes.languageCode === 'string'
                ? changes.languageCode
                : letter.languageCode,
          },
        });
      }

      return tx.aIAnalysis.update({
        where: { id: analysis.id },
        data: {
          status: AIAnalysisStatus.APPLIED,
          appliedAt: new Date(),
        },
      });
    });
  }

  async rejectProposal(userId: string, analysisId: string) {
    const analysis = await this.prisma.aIAnalysis.findFirst({
      where: { id: analysisId, userId },
    });
    if (!analysis) throw new NotFoundException('AI analysis not found');
    if (analysis.status !== AIAnalysisStatus.PENDING_CONFIRMATION) {
      throw new BadRequestException(`Analysis is already ${analysis.status}`);
    }

    return this.prisma.aIAnalysis.update({
      where: { id: analysis.id },
      data: { status: AIAnalysisStatus.REJECTED },
    });
  }
}
