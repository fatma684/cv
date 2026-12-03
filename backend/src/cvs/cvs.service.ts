import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService } from '../storage/storage.service';
import { CvAnalyzerService } from './cv-analyzer.service';
import { CvParserService } from './cv-parser.service';
import { CvDocxService } from './cv-docx.service';
import { findCvMistakes } from './cv-mistakes';
import { CvPdfService } from './cv-pdf.service';
import { CvContentData } from './cv.types';
import { CreateCvDto, UpdateCvDto } from './dto/cv.dto';

@Injectable()
export class CvsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly analyzer: CvAnalyzerService,
    private readonly parser: CvParserService,
    private readonly pdfService: CvPdfService,
    private readonly docxService: CvDocxService,
  ) {}

  async findAll(userId: string) {
    return this.prisma.cV.findMany({
      where: { userId },
      orderBy: { updatedAt: 'desc' },
      include: {
        _count: { select: { versions: true } },
      },
    });
  }

  async findOne(userId: string, id: string) {
    const cv = await this.prisma.cV.findFirst({
      where: { id, userId },
      include: {
        versions: { orderBy: { versionNumber: 'desc' } },
      },
    });
    if (!cv) throw new NotFoundException('CV not found');
    return cv;
  }

  async create(userId: string, dto: CreateCvDto, sourceFileKey?: string) {
    const analysis = this.analyzer.analyze(dto.currentData);

    return this.prisma.cV.create({
      data: {
        userId,
        title: dto.title.trim(),
        targetRole: dto.targetRole?.trim(),
        languageCode: dto.languageCode || 'fr',
        templateStyle: dto.templateStyle || 'modern',
        currentData: dto.currentData as unknown as Prisma.InputJsonValue,
        qualityScore: analysis.qualityScore,
        atsScore: analysis.atsScore,
        sourceFileKey,
        versions: {
          create: {
            versionNumber: 1,
            summaryNote: sourceFileKey ? 'Import initial' : 'Création initiale',
            snapshotData: dto.currentData as unknown as Prisma.InputJsonValue,
            qualityScore: analysis.qualityScore,
            atsScore: analysis.atsScore,
          },
        },
      },
      include: { versions: true },
    });
  }

  async importFile(
    userId: string,
    file: Express.Multer.File,
    title?: string,
    languageCode = 'fr',
  ) {
    const uploaded = await this.storage.uploadPrivateObject({
      userId,
      folder: 'cv-imports',
      buffer: file.buffer,
      originalName: file.originalname,
      declaredMime: file.mimetype,
    });

    const text = await this.parser.extractText(file.buffer, uploaded.mimeType);
    const structured = this.parser.parseTextToStructuredCv(
      text,
      title || uploaded.safeName,
    );

    const cv = await this.create(
      userId,
      {
        title: title?.trim() || uploaded.safeName.replace(/\.(pdf|docx)$/i, ''),
        languageCode,
        currentData: structured,
      },
      uploaded.objectKey,
    );

    return { cv, extractedPreview: text.slice(0, 500) };
  }

  async update(userId: string, id: string, dto: UpdateCvDto) {
    const existing = await this.findOne(userId, id);
    const nextData = (dto.currentData ??
      existing.currentData) as unknown as CvContentData;
    const analysis = this.analyzer.analyze(nextData);
    const latestVersion = existing.versions[0]?.versionNumber ?? 0;

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.cV.update({
        where: { id: existing.id },
        data: {
          title: dto.title?.trim() ?? existing.title,
          targetRole:
            dto.targetRole !== undefined
              ? dto.targetRole.trim()
              : existing.targetRole,
          languageCode: dto.languageCode ?? existing.languageCode,
          templateStyle: dto.templateStyle ?? existing.templateStyle,
          currentData: nextData as unknown as Prisma.InputJsonValue,
          qualityScore: analysis.qualityScore,
          atsScore: analysis.atsScore,
        },
      });

      if (dto.createVersion !== false) {
        await tx.cVVersion.create({
          data: {
            cvId: existing.id,
            versionNumber: latestVersion + 1,
            summaryNote: dto.summaryNote || 'Mise à jour',
            snapshotData: nextData as unknown as Prisma.InputJsonValue,
            qualityScore: analysis.qualityScore,
            atsScore: analysis.atsScore,
          },
        });
      }

      return tx.cV.findUnique({
        where: { id: updated.id },
        include: { versions: { orderBy: { versionNumber: 'desc' } } },
      });
    });
  }

  async restoreVersion(userId: string, cvId: string, versionId: string) {
    const existing = await this.findOne(userId, cvId);
    const version = existing.versions.find((v) => v.id === versionId);
    if (!version) throw new NotFoundException('CV version not found');

    return this.update(userId, cvId, {
      currentData: version.snapshotData as unknown as CvContentData,
      createVersion: true,
      summaryNote: `Restauré depuis v${version.versionNumber}`,
    });
  }

  /**
   * Starts another language version of a CV: a copy with the new language, same content.
   * The frontend then asks the AI assistant for a translation proposal the user reviews.
   */
  async duplicate(userId: string, id: string, languageCode: string) {
    const cv = await this.findOne(userId, id);
    const base = cv.title.replace(/\s*\((FR|EN|DE|AR)\)$/i, '');
    return this.create(userId, {
      title: `${base} (${languageCode.toUpperCase()})`.slice(0, 160),
      languageCode,
      targetRole: cv.targetRole ?? undefined,
      currentData: cv.currentData as unknown as CvContentData,
    });
  }

  /** CV score (average of structure quality and ATS) plus the list of concrete mistakes to fix. */
  async corrections(userId: string, id: string) {
    const cv = await this.findOne(userId, id);
    const data = cv.currentData as unknown as CvContentData;
    const report = this.analyzer.analyze(data);
    return { score: Math.round((report.qualityScore + report.atsScore) / 2), mistakes: findCvMistakes(data) };
  }

  async analyzeCv(userId: string, id: string, jobDescription?: string) {
    const cv = await this.findOne(userId, id);
    const report = this.analyzer.analyze(
      cv.currentData as unknown as CvContentData,
      jobDescription,
    );

    await this.prisma.cV.update({
      where: { id: cv.id },
      data: {
        qualityScore: report.qualityScore,
        atsScore: report.atsScore,
      },
    });

    return report;
  }

  /** Builds the CV file in the requested format, in the CV's language (Arabic is laid out right-to-left). */
  async exportDocument(userId: string, id: string, format: 'pdf' | 'docx') {
    const cv = await this.findOne(userId, id);
    const data = cv.currentData as unknown as CvContentData;
    const buffer =
      format === 'docx'
        ? await this.docxService.generateDocx(cv.title, data, cv.languageCode)
        : await this.pdfService.generatePdf(cv.title, data, cv.languageCode);
    return { buffer, title: cv.title || 'cv' };
  }

  async remove(userId: string, id: string) {
    const cv = await this.findOne(userId, id);
    if (cv.sourceFileKey) {
      await this.storage.deleteObject(cv.sourceFileKey).catch(() => {});
    }
    await this.prisma.cV.delete({ where: { id: cv.id } });
    return { deleted: true };
  }
}
