import { NotFoundException } from '@nestjs/common';
import { ChecklistItemStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService } from '../storage/storage.service';
import { ApplicationsService } from './applications.service';

describe('ApplicationsService functional tests', () => {
  let service: ApplicationsService;
  let prisma: {
    applicationFolder: { findFirst: jest.Mock };
    checklistItem: { findMany: jest.Mock; update: jest.Mock };
    checklist: { update: jest.Mock };
    document: { findFirst: jest.Mock };
  };

  beforeEach(() => {
    prisma = {
      applicationFolder: { findFirst: jest.fn() },
      checklistItem: {
        findMany: jest.fn(),
        update: jest.fn(),
      },
      checklist: { update: jest.fn().mockResolvedValue({}) },
      document: { findFirst: jest.fn() },
    };
    service = new ApplicationsService(
      prisma as unknown as PrismaService,
      {} as StorageService,
    );
  });

  it('isolates folders per user (rejects access to another user folder)', async () => {
    prisma.applicationFolder.findFirst.mockResolvedValueOnce(null);
    await expect(service.findOne('user-b', 'folder-of-user-a')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('isolates private documents per user', async () => {
    prisma.document.findFirst.mockResolvedValueOnce(null);
    await expect(
      service.downloadDocument('user-b', 'doc-of-user-a'),
    ).rejects.toThrow(NotFoundException);
  });

  it('recomputes checklist progress accurately based on required items', async () => {
    prisma.checklistItem.findMany.mockResolvedValueOnce([
      { id: '1', isRequired: true, status: ChecklistItemStatus.UPLOADED },
      { id: '2', isRequired: true, status: ChecklistItemStatus.VERIFIED },
      { id: '3', isRequired: true, status: ChecklistItemStatus.PENDING },
      { id: '4', isRequired: true, status: ChecklistItemStatus.IN_PROGRESS },
      { id: '5', isRequired: false, status: ChecklistItemStatus.PENDING },
    ]);

    const pct = await service.recomputeChecklistProgress('chk-1');
    expect(pct).toBe(50);
    expect(prisma.checklist.update).toHaveBeenCalledWith({
      where: { id: 'chk-1' },
      data: { progressPercent: 50 },
    });
  });
});
