import { Injectable } from '@nestjs/common';
import { isRtlLanguage } from '../common/documents/document-labels';
import { PdfWriter, TextStyle, hasArabic } from '../common/documents/pdf-writer';
import { CvBlockKind, cvBlocks } from './cv-blocks';
import { CvContentData } from './cv.types';

const STYLE: Record<Exclude<CvBlockKind, 'divider' | 'gap'>, TextStyle & { after: number }> = {
  name: { size: 20, bold: true, color: '#0f172a', after: 0.3 },
  contact: { size: 10, color: '#475569', after: 0.8 },
  heading: { size: 11, bold: true, color: '#2952e3', after: 0.25 },
  itemTitle: { size: 11, bold: true, color: '#0f172a', after: 0 },
  meta: { size: 9, italic: true, color: '#64748b', after: 0.2 },
  body: { size: 10, color: '#1e293b', after: 0.3 },
};

@Injectable()
export class CvPdfService {
  generatePdf(title: string, data: CvContentData, languageCode = 'fr'): Promise<Buffer> {
    const blocks = cvBlocks(title, data, languageCode);
    const pdf = new PdfWriter(isRtlLanguage(languageCode), blocks.some((b) => hasArabic(b.text)), 48);
    const done = pdf.toBuffer();
    for (const b of blocks) {
      if (b.kind === 'divider') pdf.divider();
      else if (b.kind === 'gap') pdf.moveDown(0.4);
      else {
        pdf.text(b.text, STYLE[b.kind]);
        pdf.moveDown(STYLE[b.kind].after);
      }
    }
    pdf.end();
    return done;
  }
}
