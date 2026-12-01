import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CoverLetterPdfService } from './cover-letter-pdf.service';
import { CoverLettersService } from './cover-letters.service';

describe('CoverLettersService', () => {
  let service: CoverLettersService;
  let prisma: {
    coverLetter: { findFirst: jest.Mock; create: jest.Mock };
    profile: { findUnique: jest.Mock };
    cV: { findFirst: jest.Mock };
  };

  beforeEach(() => {
    prisma = {
      coverLetter: {
        findFirst: jest.fn(),
        create: jest.fn().mockImplementation((args) => ({ id: 'cl-1', ...args.data })),
      },
      profile: {
        findUnique: jest.fn().mockResolvedValue({ firstName: 'Sara', lastName: 'K' }),
      },
      cV: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
    };
    service = new CoverLettersService(
      prisma as unknown as PrismaService,
      new CoverLetterPdfService(),
    );
  });

  it('enforces ownership when fetching cover letter', async () => {
    prisma.coverLetter.findFirst.mockResolvedValueOnce(null);
    await expect(service.findOne('user-a', 'cl-999')).rejects.toThrow(NotFoundException);
  });

  it('generates personalized German draft', async () => {
    const res = await service.generatePersonalizedTemplate('user-1', {
      title: 'Motivationsschreiben Ausbildung',
      recipientCompany: 'Siemens AG',
      recipientRole: 'Fachinformatiker',
      languageCode: 'de',
    });
    expect(res.content).toContain('Siemens AG');
    expect(res.content).toContain('Sara K');
  });
});
