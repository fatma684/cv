import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { ChecklistItemStatus, FolderStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService } from '../storage/storage.service';
import { ChecklistTemplateItem, resolveChecklistTemplate } from './checklist-templates';
import {
  AddChecklistItemDto,
  CreateApplicationFolderDto,
  UpdateApplicationFolderDto,
  UpdateChecklistItemDto,
} from './dto/application.dto';

@Injectable()
export class ApplicationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
  ) {}

  async getReferences() {
    const [countries, trainingTypes, languages] = await Promise.all([
      this.prisma.country.findMany({
        where: { isActive: true },
        orderBy: { nameFr: 'asc' },
      }),
      this.prisma.trainingType.findMany({ orderBy: { nameFr: 'asc' } }),
      this.prisma.language.findMany({ orderBy: { code: 'asc' } }),
    ]);
    return { countries, trainingTypes, languages };
  }

  async findAll(userId: string) {
    return this.prisma.applicationFolder.findMany({
      where: { userId },
      orderBy: { updatedAt: 'desc' },
      include: {
        country: true,
        trainingType: true,
        language: true,
        checklist: {
          select: {
            id: true,
            title: true,
            progressPercent: true,
            _count: { select: { items: true } },
          },
        },
      },
    });
  }

  async findOne(userId: string, id: string) {
    const folder = await this.prisma.applicationFolder.findFirst({
      where: { id, userId },
      include: {
        country: true,
        trainingType: true,
        language: true,
        checklist: {
          include: {
            items: {
              orderBy: { sortOrder: 'asc' },
              include: {
                document: {
                  select: {
                    id: true,
                    originalFilename: true,
                    mimeType: true,
                    sizeBytes: true,
                    createdAt: true,
                  },
                },
              },
            },
          },
        },
        documents: {
          orderBy: { createdAt: 'desc' },
        },
        coverLetters: {
          select: { id: true, title: true, languageCode: true },
        },
      },
    });
    if (!folder) throw new NotFoundException('Application folder not found');
    return folder;
  }

  async create(
    userId: string,
    dto: CreateApplicationFolderDto,
    extraItems: ChecklistTemplateItem[] = [],
  ) {
    const [country, trainingType, language] = await Promise.all([
      this.prisma.country.findUnique({ where: { id: dto.countryId } }),
      this.prisma.trainingType.findUnique({ where: { id: dto.trainingTypeId } }),
      this.prisma.language.findUnique({ where: { id: dto.languageId } }),
    ]);

    if (!country) throw new NotFoundException('Country not found');
    if (!trainingType) throw new NotFoundException('Training type not found');
    if (!language) throw new NotFoundException('Language not found');

    const template = resolveChecklistTemplate(country.code, trainingType.code);

    return this.prisma.applicationFolder.create({
      data: {
        userId,
        title: dto.title.trim(),
        countryId: country.id,
        trainingTypeId: trainingType.id,
        languageId: language.id,
        professionalField: dto.professionalField.trim(),
        institution: dto.institution?.trim(),
        company: dto.company?.trim(),
        deadline: dto.deadline ? new Date(dto.deadline) : undefined,
        notes: dto.notes,
        checklist: {
          create: {
            title: template.title,
            countryCode: country.code,
            trainingCode: trainingType.code,
            progressPercent: 0,
            items: {
              create: [...template.items, ...extraItems].map((item, index) => ({
                title: item.title,
                description: item.description,
                category: item.category,
                isRequired: item.isRequired,
                status: ChecklistItemStatus.PENDING,
                sortOrder: index + 1,
              })),
            },
          },
        },
      },
      include: {
        country: true,
        trainingType: true,
        language: true,
        checklist: { include: { items: { orderBy: { sortOrder: 'asc' } } } },
      },
    });
  }

  async update(userId: string, id: string, dto: UpdateApplicationFolderDto) {
    const existing = await this.findOne(userId, id);
    const proof = dto.proof?.trim() || existing.proof;
    // "Sent" is a claim we only show with evidence.
    if (dto.status === FolderStatus.SUBMITTED && !proof) {
      throw new BadRequestException('Add a proof (receipt, confirmation email or sent-mail reference) to mark it as sent');
    }
    const becameSubmitted = dto.status === FolderStatus.SUBMITTED && existing.status !== FolderStatus.SUBMITTED;
    return this.prisma.applicationFolder.update({
      where: { id: existing.id },
      data: {
        title: dto.title?.trim() ?? existing.title,
        professionalField:
          dto.professionalField?.trim() ?? existing.professionalField,
        institution:
          dto.institution !== undefined
            ? dto.institution.trim()
            : existing.institution,
        company:
          dto.company !== undefined ? dto.company.trim() : existing.company,
        status: dto.status ?? existing.status,
        deadline: dto.deadline ? new Date(dto.deadline) : existing.deadline,
        notes: dto.notes !== undefined ? dto.notes : existing.notes,
        proof,
        submittedAt: becameSubmitted ? new Date() : existing.submittedAt,
        interviewAt: dto.interviewAt ? new Date(dto.interviewAt) : existing.interviewAt,
      },
    });
  }

  async addChecklistItem(
    userId: string,
    folderId: string,
    dto: AddChecklistItemDto,
  ) {
    const folder = await this.findOne(userId, folderId);
    if (!folder.checklist) {
      throw new NotFoundException('Checklist not found for this folder');
    }

    const nextOrder = (folder.checklist.items.at(-1)?.sortOrder ?? 0) + 1;
    const item = await this.prisma.checklistItem.create({
      data: {
        checklistId: folder.checklist.id,
        title: dto.title.trim(),
        description: dto.description?.trim(),
        isRequired: dto.isRequired ?? true,
        status: ChecklistItemStatus.PENDING,
        sortOrder: nextOrder,
      },
    });

    await this.recomputeChecklistProgress(folder.checklist.id);
    return item;
  }

  async updateChecklistItem(
    userId: string,
    folderId: string,
    itemId: string,
    dto: UpdateChecklistItemDto,
  ) {
    const folder = await this.findOne(userId, folderId);
    const item = folder.checklist?.items.find((i) => i.id === itemId);
    if (!folder.checklist || !item) {
      throw new NotFoundException('Checklist item not found');
    }

    const updated = await this.prisma.checklistItem.update({
      where: { id: item.id },
      data: {
        status: dto.status ?? item.status,
        comments: dto.comments !== undefined ? dto.comments : item.comments,
      },
    });

    await this.recomputeChecklistProgress(folder.checklist.id);
    return updated;
  }

  async attachDocumentToItem(
    userId: string,
    folderId: string,
    itemId: string,
    file: Express.Multer.File,
  ) {
    const folder = await this.findOne(userId, folderId);
    const item = folder.checklist?.items.find((i) => i.id === itemId);
    if (!folder.checklist || !item) {
      throw new NotFoundException('Checklist item not found');
    }

    const uploaded = await this.storage.uploadPrivateObject({
      userId,
      folder: `applications/${folder.id}`,
      buffer: file.buffer,
      originalName: file.originalname,
      declaredMime: file.mimetype,
    });

    const doc = await this.prisma.document.create({
      data: {
        userId,
        applicationFolderId: folder.id,
        title: item.title,
        originalFilename: uploaded.safeName,
        mimeType: uploaded.mimeType,
        sizeBytes: uploaded.size,
        objectKey: uploaded.objectKey,
        category: item.category,
      },
    });

    const updatedItem = await this.prisma.checklistItem.update({
      where: { id: item.id },
      data: {
        documentId: doc.id,
        status: ChecklistItemStatus.UPLOADED,
      },
      include: { document: true },
    });

    await this.recomputeChecklistProgress(folder.checklist.id);
    return updatedItem;
  }

  async downloadDocument(userId: string, documentId: string) {
    const doc = await this.prisma.document.findFirst({
      where: { id: documentId, userId },
    });
    if (!doc) throw new NotFoundException('Document not found');

    const stream = await this.storage.getPrivateObjectStream(doc.objectKey);
    return { doc, stream };
  }

  async recomputeChecklistProgress(checklistId: string): Promise<number> {
    const items = await this.prisma.checklistItem.findMany({
      where: { checklistId },
    });
    const requiredItems = items.filter((i) => i.isRequired);
    const targetPool = requiredItems.length > 0 ? requiredItems : items;
    if (targetPool.length === 0) return 0;

    const doneCount = targetPool.filter(
      (i) =>
        i.status === ChecklistItemStatus.UPLOADED ||
        i.status === ChecklistItemStatus.VERIFIED,
    ).length;

    const progressPercent = Math.round((doneCount / targetPool.length) * 100);
    await this.prisma.checklist.update({
      where: { id: checklistId },
      data: { progressPercent },
    });
    return progressPercent;
  }

  async remove(userId: string, id: string) {
    const folder = await this.findOne(userId, id);
    for (const doc of folder.documents) {
      await this.storage.deleteObject(doc.objectKey).catch(() => {});
    }
    await this.prisma.applicationFolder.delete({ where: { id: folder.id } });
    return { deleted: true };
  }
}
