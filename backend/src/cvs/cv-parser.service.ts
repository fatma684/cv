import { BadRequestException, Injectable } from '@nestjs/common';
import * as mammoth from 'mammoth';
import pdfParse from 'pdf-parse';
import { CvContentData } from './cv.types';

@Injectable()
export class CvParserService {
  async extractText(buffer: Buffer, mimeType: string): Promise<string> {
    if (mimeType === 'application/pdf') {
      const parsed = await pdfParse(buffer);
      return (parsed.text || '').trim();
    }

    if (
      mimeType ===
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ) {
      const parsed = await mammoth.extractRawText({ buffer });
      return (parsed.value || '').trim();
    }

    throw new BadRequestException('Only PDF and DOCX files can be imported as CVs');
  }

  parseTextToStructuredCv(rawText: string, fallbackName = 'Candidate'): CvContentData {
    const lines = rawText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    const emailMatch = rawText.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
    const phoneMatch = rawText.match(/(\+?\d[\d\s\-()]{7,18}\d)/);

    const fullName = lines[0]?.slice(0, 80) || fallbackName;
    const summary = lines.slice(1, 5).join(' ').slice(0, 600);

    return {
      personalInfo: {
        fullName,
        email: emailMatch ? emailMatch[0] : '',
        phone: phoneMatch ? phoneMatch[0].trim() : '',
        location: '',
      },
      summary: summary || rawText.slice(0, 400),
      experiences: [
        {
          title: 'Expérience importée',
          company: 'À compléter',
          startDate: '',
          description: rawText.slice(0, 1200),
        },
      ],
      education: [],
      skills: [],
      languages: [],
      certifications: [],
    };
  }
}
