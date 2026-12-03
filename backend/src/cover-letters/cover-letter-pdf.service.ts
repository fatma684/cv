import { Injectable } from '@nestjs/common';
import { AlignmentType, Document, Packer, Paragraph } from 'docx';
import { isRtlLanguage } from '../common/documents/document-labels';
import { PdfWriter, hasArabic } from '../common/documents/pdf-writer';
import { textRuns } from '../cvs/cv-docx.service';

export interface CoverLetterDocParams {
  title: string;
  senderName: string;
  senderEmail: string;
  recipientCompany?: string | null;
  recipientRole?: string | null;
  content: string;
  languageCode?: string;
}

/** Ordered lines of a letter with their style; shared by the PDF and DOCX renderers. */
function letterLines(p: CoverLetterDocParams) {
  return [
    { text: p.senderName, size: 12, bold: true, color: '#0f172a', after: 0, lineGap: 0 },
    { text: p.senderEmail, size: 10, bold: false, color: '#475569', after: 1.2, lineGap: 0 },
    { text: p.recipientCompany ?? '', size: 11, bold: true, color: '#0f172a', after: 0, lineGap: 0 },
    { text: p.recipientRole ?? '', size: 10, bold: false, color: '#334155', after: 1, lineGap: 0 },
    { text: p.title, size: 12, bold: true, color: '#1e293b', after: 0.8, lineGap: 0 },
    { text: p.content, size: 11, bold: false, color: '#1e293b', after: 0, lineGap: 4 },
  ].filter((l) => l.text);
}

@Injectable()
export class CoverLetterPdfService {
  generatePdf(p: CoverLetterDocParams): Promise<Buffer> {
    const lines = letterLines(p);
    const pdf = new PdfWriter(isRtlLanguage(p.languageCode), lines.some((l) => hasArabic(l.text)), 56);
    const done = pdf.toBuffer();
    for (const l of lines) {
      pdf.text(l.text, l);
      pdf.moveDown(l.after);
    }
    pdf.end();
    return done;
  }

  generateDocx(p: CoverLetterDocParams): Promise<Buffer> {
    const children = letterLines(p).map((l) => {
      const rtl = isRtlLanguage(p.languageCode) || hasArabic(l.text);
      return new Paragraph({
        bidirectional: rtl,
        alignment: rtl ? AlignmentType.RIGHT : AlignmentType.LEFT,
        spacing: { after: Math.round(l.after * 240), line: l.lineGap ? 300 : undefined },
        children: textRuns(l.text, rtl, { size: l.size * 2, bold: l.bold, color: l.color.slice(1).toUpperCase() }),
      });
    });
    const font = isRtlLanguage(p.languageCode) || hasArabic(p.content) ? 'Arial' : 'Calibri';
    return Packer.toBuffer(
      new Document({
        creator: 'CareerPilot',
        title: p.title,
        styles: { default: { document: { run: { font } } } },
        sections: [{ children }],
      }),
    );
  }
}
