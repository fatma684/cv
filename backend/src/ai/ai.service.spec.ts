import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AIActionType, AIAnalysisStatus, AITargetType } from '@prisma/client';
import { BillingService } from '../billing/billing.service';
import { AppLoggerService } from '../common/logger/app-logger.service';
import { CvAnalyzerService } from '../cvs/cv-analyzer.service';
import { PrismaService } from '../prisma/prisma.service';
import { AiService } from './ai.service';

describe('AiService confirmation workflow', () => {
  let service: AiService;
  let prisma: {
    subscription: { findUnique: jest.Mock; update: jest.Mock; updateMany: jest.Mock };
    applicationFolder: { findFirst: jest.Mock };
    aIAnalysis: {
      create: jest.Mock;
      findFirst: jest.Mock;
      update: jest.Mock;
    };
    cV: { findFirst: jest.Mock; update: jest.Mock };
    cVVersion: { create: jest.Mock };
    $transaction: jest.Mock;
  };

  beforeEach(() => {
    prisma = {
      subscription: {
        findUnique: jest.fn().mockResolvedValue({ monthlyAiUsed: 0, monthlyAiQuota: 30 }),
        update: jest.fn().mockResolvedValue({}),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      applicationFolder: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'folder-1',
          title: 'Ausbildung Berlin',
          professionalField: 'IT',
          country: { code: 'DE' },
          trainingType: { code: 'AUSBILDUNG' },
          checklist: {
            progressPercent: 20,
            items: [
              { id: 'i1', title: 'Goethe B2', isRequired: true, status: 'PENDING' },
              { id: 'i2', title: 'Passeport valide', isRequired: true, status: 'UPLOADED' },
            ],
          },
        }),
      },
      aIAnalysis: {
        create: jest.fn().mockImplementation((args) => ({ id: 'ai-1', ...args.data })),
        findFirst: jest.fn(),
        update: jest.fn().mockImplementation((args) => ({ id: 'ai-1', ...args.data })),
      },
      cV: {
        findFirst: jest.fn(),
        update: jest.fn(),
      },
      cVVersion: {
        create: jest.fn(),
      },
      $transaction: jest.fn().mockImplementation((fn) => fn(prisma)),
    };

    const config = {
      get: jest.fn((_k: string, def = '') => def),
    } as unknown as ConfigService;

    service = new AiService(
      config,
      prisma as unknown as PrismaService,
      new CvAnalyzerService(),
      new AppLoggerService(),
      new BillingService(prisma as unknown as PrismaService, {} as never, config, new AppLoggerService()),
    );
  });

  it('blocks requests when monthly AI quota is exhausted', async () => {
    prisma.subscription.findUnique.mockResolvedValueOnce({
      monthlyAiUsed: 30,
      monthlyAiQuota: 30,
    });
    prisma.subscription.updateMany
      .mockResolvedValueOnce({ count: 0 }) // paid period not expired
      .mockResolvedValueOnce({ count: 0 }) // monthly window not due for reset
      .mockResolvedValueOnce({ count: 0 }); // conditional increment refused
    await expect(
      service.propose('user-1', {
        targetType: AITargetType.APPLICATION_FOLDER,
        targetId: 'folder-1',
        actionType: AIActionType.FOLDER_AUDIT,
      }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('audits missing checklist items and creates PENDING_CONFIRMATION proposal', async () => {
    const res = await service.propose('user-1', {
      targetType: AITargetType.APPLICATION_FOLDER,
      targetId: 'folder-1',
      actionType: AIActionType.FOLDER_AUDIT,
    });
    expect(res.status).toBe(AIAnalysisStatus.PENDING_CONFIRMATION);
    expect(res.explanation).toContain('Goethe B2');
  });

  it('prevents re-applying an already applied proposal', async () => {
    prisma.aIAnalysis.findFirst.mockResolvedValueOnce({
      id: 'ai-1',
      status: AIAnalysisStatus.APPLIED,
    });
    await expect(service.confirmAndApply('user-1', 'ai-1')).rejects.toThrow(
      BadRequestException,
    );
  });
});
