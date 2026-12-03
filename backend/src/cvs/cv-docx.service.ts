import { Injectable } from '@nestjs/common';
import { AlignmentType, BorderStyle, Document, Packer, Paragraph, TextRun } from 'docx';
import { isRtlLanguage } from '../common/documents/document-labels';
import { hasArabic } from '../common/documents/pdf-writer';
import { CvBlock, cvBlocks } from './cv-blocks';
import { CvContentData } from './cv.types';

/** Word export: real headings and paragraphs (ATS-readable), right-to-left paragraphs for Arabic. */
@Injectable()
export class CvDocxService {
  async generateDocx(title: string, data: CvContentData, languageCode = 'fr'): Promise<Buffer> {
    const rtl = isRtlLanguage(languageCode);
    const font = rtl || hasArabic(JSON.stringify(data)) ? 'Arial' : 'Calibri';
    const doc = new Document({
      creator: 'CareerPilot',
      title,
      styles: { default: { document: { run: { font, size: 21 } } } },
      sections: [{ children: cvBlocks(title, data, languageCode).map((b) => paragraph(b, rtl || hasArabic(b.text))) }],
    });
    return Packer.toBuffer(doc);
  }
}

/** One run per line, so line breaks typed in the editor survive. */
export function textRuns(text: string, rtl: boolean, opts: { size?: number; bold?: boolean; italics?: boolean; color?: string } = {}) {
  return text.split(/\r?\n/).map((line, i) => new TextRun({ text: line, break: i ? 1 : 0, rightToLeft: rtl, ...opts }));
}

export function paragraph(b: CvBlock, rtl: boolean): Paragraph {
  const base = { bidirectional: rtl, alignment: rtl ? AlignmentType.RIGHT : AlignmentType.LEFT };
  const run = (opts: { size?: number; bold?: boolean; italics?: boolean; color?: string } = {}) => textRuns(b.text, rtl, opts);
  switch (b.kind) {
    case 'name':
      return new Paragraph({ ...base, children: run({ size: 36, bold: true, color: '0F172A' }) });
    case 'contact':
      return new Paragraph({ ...base, spacing: { after: 120 }, children: run({ size: 19, color: '475569' }) });
    case 'divider':
      return new Paragraph({ border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: 'CBD5E1', space: 1 } }, children: [] });
    case 'heading':
      return new Paragraph({ ...base, spacing: { before: 200, after: 80 }, children: run({ size: 22, bold: true, color: '2952E3' }) });
    case 'itemTitle':
      return new Paragraph({ ...base, spacing: { before: 80 }, children: run({ bold: true }) });
    case 'meta':
      return new Paragraph({ ...base, children: run({ size: 18, italics: true, color: '64748B' }) });
    case 'gap':
      return new Paragraph({ children: [] });
    default:
      return new Paragraph({ ...base, spacing: { after: 60 }, children: run() });
  }
}
