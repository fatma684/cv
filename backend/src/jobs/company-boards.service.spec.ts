import { BadRequestException } from '@nestjs/common';
import { AppLoggerService } from '../common/logger/app-logger.service';
import { PrismaService } from '../prisma/prisma.service';
import { NormalizedOffer } from './ats-sources';
import { CompanyBoardsService } from './company-boards.service';
import { JobsService } from './jobs.service';

const offer = (id: string, title = `Role ${id}`): NormalizedOffer => ({
  externalId: `acme:${id}`,
  title,
  company: 'Acme',
  city: 'Tunis',
  countryCode: 'TN',
  remote: false,
  type: 'JOB',
  url: `https://jobs.example/${id}`,
  description: null,
  postedAt: null,
  deadline: null,
});

describe('CompanyBoardsService', () => {
  const board = { id: 'b1', provider: 'GREENHOUSE', slug: 'acme', name: 'Acme', active: true };
  let prisma: any;
  let jobs: { runMatching: jest.Mock; logRun: jest.Mock };
  let service: CompanyBoardsService;

  beforeEach(() => {
    prisma = {
      companyBoard: {
        findMany: jest.fn().mockResolvedValue([board]),
        findUnique: jest.fn().mockResolvedValue(null),
        create: jest.fn(async ({ data }) => ({ id: 'new', ...data })),
        update: jest.fn().mockResolvedValue({}),
      },
      jobOffer: {
        findFirst: jest.fn().mockResolvedValue(null),
        upsert: jest.fn().mockResolvedValue({}),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };
    jobs = { runMatching: jest.fn().mockResolvedValue({ created: 2, updated: 0 }), logRun: jest.fn() };
    service = new CompanyBoardsService(
      prisma as PrismaService,
      jobs as unknown as JobsService,
      new AppLoggerService(),
    );
  });

  it('upserts published offers, skips cross-source duplicates, closes vanished ones, then re-matches', async () => {
    service.fetcher = jest.fn().mockResolvedValue([offer('1'), offer('2', 'Already on BA')]);
    prisma.jobOffer.findFirst.mockImplementation(async ({ where }: any) =>
      where.title.equals === 'Already on BA' ? { id: 'ba-1' } : null,
    );

    const r = await service.scanAll();

    expect(r).toMatchObject({ status: 'OK', boards: 1, upserted: 1, duplicates: 1, closed: 1, failed: 0 });
    expect(prisma.jobOffer.upsert).toHaveBeenCalledTimes(1);
    expect(prisma.jobOffer.upsert.mock.calls[0][0].where).toEqual({
      source_externalId: { source: 'greenhouse', externalId: 'acme:1' },
    });
    expect(prisma.jobOffer.updateMany.mock.calls[0][0].where).toMatchObject({
      source: 'greenhouse',
      externalId: { startsWith: 'acme:', notIn: ['acme:1', 'acme:2'] },
      closedAt: null,
    });
    expect(jobs.runMatching).toHaveBeenCalledTimes(1);
    expect(jobs.logRun.mock.calls[0][0]).toMatchObject({ workflow: 'W5 company career pages', status: 'OK' });
  });

  it('records a failed board without closing its offers or re-matching', async () => {
    service.fetcher = jest.fn().mockRejectedValue(new Error('HTTP 404'));
    const r = await service.scanAll();
    expect(r).toMatchObject({ status: 'FAILED', failed: 1 });
    expect(prisma.jobOffer.updateMany).not.toHaveBeenCalled();
    expect(jobs.runMatching).not.toHaveBeenCalled();
    expect(prisma.companyBoard.update.mock.calls[0][0].data.lastStatus).toBe('FAILED');
  });

  it('refuses to add a board that cannot be fetched', async () => {
    service.fetcher = jest.fn().mockRejectedValue(new Error('HTTP 404'));
    await expect(service.create({ provider: 'LEVER', slug: 'nope', name: 'Nope' })).rejects.toThrow(BadRequestException);
    expect(prisma.companyBoard.create).not.toHaveBeenCalled();
  });

  it('normalizes the slug and stores the verified count', async () => {
    service.fetcher = jest.fn().mockResolvedValue([offer('1'), offer('2')]);
    const b = await service.create({ provider: 'ASHBY', slug: ' Acme ', name: ' Acme ' });
    expect(b).toMatchObject({ slug: 'acme', name: 'Acme', lastCount: 2, lastStatus: 'VERIFIED' });
  });
});
