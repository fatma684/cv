import { Injectable } from '@nestjs/common';
import PDFDocument from 'pdfkit';

@Injectable()
export class CoverLetterPdfService {
  generatePdf(params: {
    title: string;
    senderName: string;
    senderEmail: string;
    recipientCompany?: string | null;
    recipientRole?: string | null;
    content: string;
  }): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({ size: 'A4', margin: 56 });
      const chunks: Buffer[] = [];

      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      doc.fontSize(12).font('Helvetica-Bold').fillColor('#0f172a').text(params.senderName);
      if (params.senderEmail) {
        doc.fontSize(10).font('Helvetica').fillColor('#475569').text(params.senderEmail);
      }

      doc.moveDown(1.2);
      if (params.recipientCompany || params.recipientRole) {
        doc
          .fontSize(11)
          .font('Helvetica-Bold')
          .fillColor('#0f172a')
          .text(params.recipientCompany || '');
        if (params.recipientRole) {
          doc.fontSize(10).font('Helvetica').fillColor('#334155').text(params.recipientRole);
        }
        doc.moveDown(1);
      }

      doc
        .fontSize(12)
        .font('Helvetica-Bold')
        .fillColor('#1e293b')
        .text(params.title);
      doc.moveDown(0.8);

      doc
        .fontSize(11)
        .font('Helvetica')
        .fillColor('#1e293b')
        .text(params.content, { lineGap: 4, align: 'left' });

      doc.end();
    });
  }
}
