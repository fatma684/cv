import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CoverLetterPdfService } from './cover-letter-pdf.service';
import {
  CreateCoverLetterDto,
  GenerateCoverLetterTemplateDto,
  UpdateCoverLetterDto,
} from './dto/cover-letter.dto';

@Injectable()
export class CoverLettersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly pdfService: CoverLetterPdfService,
  ) {}

  async findAll(userId: string) {
    return this.prisma.coverLetter.findMany({
      where: { userId },
      orderBy: { updatedAt: 'desc' },
      include: {
        cv: { select: { id: true, title: true } },
        applicationFolder: { select: { id: true, title: true } },
      },
    });
  }

  async findOne(userId: string, id: string) {
    const letter = await this.prisma.coverLetter.findFirst({
      where: { id, userId },
      include: {
        cv: { select: { id: true, title: true } },
        applicationFolder: { select: { id: true, title: true } },
      },
    });
    if (!letter) throw new NotFoundException('Cover letter not found');
    return letter;
  }

  async create(userId: string, dto: CreateCoverLetterDto) {
    if (dto.cvId) {
      const cv = await this.prisma.cV.findFirst({
        where: { id: dto.cvId, userId },
      });
      if (!cv) throw new NotFoundException('Referenced CV not found');
    }
    if (dto.applicationFolderId) {
      const folder = await this.prisma.applicationFolder.findFirst({
        where: { id: dto.applicationFolderId, userId },
      });
      if (!folder) throw new NotFoundException('Referenced folder not found');
    }

    return this.prisma.coverLetter.create({
      data: {
        userId,
        cvId: dto.cvId,
        applicationFolderId: dto.applicationFolderId,
        title: dto.title.trim(),
        recipientCompany: dto.recipientCompany?.trim(),
        recipientRole: dto.recipientRole?.trim(),
        languageCode: dto.languageCode || 'fr',
        tone: dto.tone || 'professional',
        content: dto.content,
      },
    });
  }

  async generatePersonalizedTemplate(
    userId: string,
    dto: GenerateCoverLetterTemplateDto,
  ) {
    const [profile, cv] = await Promise.all([
      this.prisma.profile.findUnique({ where: { userId } }),
      dto.cvId
        ? this.prisma.cV.findFirst({ where: { id: dto.cvId, userId } })
        : Promise.resolve(null),
    ]);

    const fullName = profile
      ? `${profile.firstName} ${profile.lastName}`
      : 'Candidat';
    const targetRole = dto.recipientRole || cv?.targetRole || 'le poste visé';
    const company = dto.recipientCompany || 'votre établissement';
    const lang = dto.languageCode || 'fr';

    const templates: Record<string, string> = {
      de: `Sehr geehrte Damen und Herren,\n\nmit großem Interesse bewerbe ich mich bei ${company} für die Position als ${targetRole}.\n\nDurch meine bisherigen Erfahrungen und meine hohe Lernbereitschaft bringe ich eine strukturierte Arbeitsweise sowie ausgeprägte Teamfähigkeit mit. Besonders reizt mich die Möglichkeit, meine Fähigkeiten in einem internationalen Umfeld einzubringen und kontinuierlich weiterzuentwickeln.\n\nÜber die Einladung zu einem persönlichen Gespräch freue ich mich sehr.\n\nMit freundlichen Grüßen\n${fullName}`,
      en: `Dear Hiring Manager,\n\nI am writing to express my strong interest in the ${targetRole} opportunity at ${company}.\n\nWith a solid foundation in my field and strong adaptability in multicultural environments, I am eager to contribute effectively to your team from day one while pursuing long-term professional growth.\n\nThank you for your time and consideration. I look forward to discussing my application with you.\n\nSincerely,\n${fullName}`,
      ar: `السيدات والسادة الكرام،\n\nيسعدني التقدم بطلب الترشح لدى ${company} بخصوص ${targetRole}.\n\nبفضل مساري الدراسي والمهني والتزامي المستمر بالتطوير، أتطلع للمساهمة بفعالية ضمن فريقكم وتطوير مهاراتي في بيئة دولية محفزة.\n\nأشكركم على حسن اهتمامكم وأتطلع إلى فرصة إجراء مقابلة معكم.\n\nمع فائق التقدير،\n${fullName}`,
      fr: `Madame, Monsieur,\n\nC'est avec un vif intérêt que je vous soumets ma candidature pour ${targetRole} au sein de ${company}.\n\nFort(e) d'un parcours rigoureux et d'une solide motivation pour l'international, je souhaite mettre mes compétences, mon sérieux et ma capacité d'adaptation au service de votre organisation.\n\nJe reste à votre entière disposition pour un entretien afin de vous exposer plus en détail mes motivations.\n\nJe vous prie d'agréer, Madame, Monsieur, l'expression de mes salutations distinguées.\n${fullName}`,
    };

    const content = templates[lang] || templates.fr;

    return this.create(userId, {
      title: dto.title,
      cvId: dto.cvId,
      recipientCompany: dto.recipientCompany,
      recipientRole: dto.recipientRole,
      languageCode: lang,
      tone: dto.tone || 'professional',
      content,
    });
  }

  async update(userId: string, id: string, dto: UpdateCoverLetterDto) {
    const existing = await this.findOne(userId, id);
    return this.prisma.coverLetter.update({
      where: { id: existing.id },
      data: {
        title: dto.title?.trim() ?? existing.title,
        recipientCompany:
          dto.recipientCompany !== undefined
            ? dto.recipientCompany.trim()
            : existing.recipientCompany,
        recipientRole:
          dto.recipientRole !== undefined
            ? dto.recipientRole.trim()
            : existing.recipientRole,
        languageCode: dto.languageCode ?? existing.languageCode,
        tone: dto.tone ?? existing.tone,
        content: dto.content ?? existing.content,
      },
    });
  }

  /** Builds the letter file in the requested format; the title is returned for the download name. */
  async exportDocument(userId: string, id: string, format: 'pdf' | 'docx') {
    const [letter, user] = await Promise.all([
      this.findOne(userId, id),
      this.prisma.user.findUnique({
        where: { id: userId },
        include: { profile: true },
      }),
    ]);

    const senderName = user?.profile
      ? `${user.profile.firstName} ${user.profile.lastName}`
      : user?.email || 'Candidat';

    const params = {
      title: letter.title,
      senderName,
      senderEmail: user?.email || '',
      recipientCompany: letter.recipientCompany,
      recipientRole: letter.recipientRole,
      content: letter.content,
      languageCode: letter.languageCode,
    };
    const buffer =
      format === 'docx' ? await this.pdfService.generateDocx(params) : await this.pdfService.generatePdf(params);
    return { buffer, title: letter.title || 'cover_letter' };
  }

  async remove(userId: string, id: string) {
    const existing = await this.findOne(userId, id);
    await this.prisma.coverLetter.delete({ where: { id: existing.id } });
    return { deleted: true };
  }
}
