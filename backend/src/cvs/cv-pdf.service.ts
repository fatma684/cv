import { Injectable } from '@nestjs/common';
import PDFDocument from 'pdfkit';
import { CvContentData } from './cv.types';

@Injectable()
export class CvPdfService {
  generatePdf(title: string, data: CvContentData): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({ size: 'A4', margin: 48 });
      const chunks: Buffer[] = [];

      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      const info = data.personalInfo || { fullName: title, email: '' };

      // Header
      doc.fontSize(20).font('Helvetica-Bold').fillColor('#0f172a').text(info.fullName || title);
      const contactLine = [info.email, info.phone, info.location, info.linkedin]
        .filter(Boolean)
        .join('  •  ');
      if (contactLine) {
        doc.moveDown(0.3).fontSize(10).font('Helvetica').fillColor('#475569').text(contactLine);
      }

      doc.moveDown(0.8);
      this.drawDivider(doc);

      if (data.summary) {
        this.sectionHeader(doc, 'PROFIL / SUMMARY');
        doc.fontSize(10).font('Helvetica').fillColor('#1e293b').text(data.summary);
        doc.moveDown(0.8);
      }

      if (data.experiences?.length) {
        this.sectionHeader(doc, 'EXPÉRIENCES PROFESSIONNELLES');
        for (const exp of data.experiences) {
          doc.fontSize(11).font('Helvetica-Bold').fillColor('#0f172a').text(`${exp.title} — ${exp.company}`);
          const dates = `${exp.startDate || ''}${exp.endDate ? ` - ${exp.endDate}` : exp.current ? ' - Présent' : ''}`;
          if (dates.trim()) {
            doc.fontSize(9).font('Helvetica-Oblique').fillColor('#64748b').text(dates);
          }
          if (exp.description) {
            doc.moveDown(0.2).fontSize(10).font('Helvetica').fillColor('#1e293b').text(exp.description);
          }
          doc.moveDown(0.5);
        }
      }

      if (data.education?.length) {
        this.sectionHeader(doc, 'FORMATION / EDUCATION');
        for (const edu of data.education) {
          doc.fontSize(11).font('Helvetica-Bold').fillColor('#0f172a').text(`${edu.degree} — ${edu.institution}`);
          const dates = `${edu.startDate || ''}${edu.endDate ? ` - ${edu.endDate}` : ''}`;
          if (dates.trim()) {
            doc.fontSize(9).font('Helvetica-Oblique').fillColor('#64748b').text(dates);
          }
          if (edu.details) {
            doc.fontSize(10).font('Helvetica').fillColor('#1e293b').text(edu.details);
          }
          doc.moveDown(0.4);
        }
      }

      if (data.skills?.length) {
        this.sectionHeader(doc, 'COMPÉTENCES');
        doc.fontSize(10).font('Helvetica').fillColor('#1e293b').text(data.skills.join('  •  '));
        doc.moveDown(0.6);
      }

      if (data.languages?.length) {
        this.sectionHeader(doc, 'LANGUES');
        doc
          .fontSize(10)
          .font('Helvetica')
          .fillColor('#1e293b')
          .text(data.languages.map((l) => `${l.name} (${l.level})`).join('  •  '));
        doc.moveDown(0.6);
      }

      if (data.certifications?.length) {
        this.sectionHeader(doc, 'CERTIFICATIONS');
        for (const cert of data.certifications) {
          doc.fontSize(10).font('Helvetica').fillColor('#1e293b').text(`• ${cert}`);
        }
      }

      doc.end();
    });
  }

  private sectionHeader(doc: PDFKit.PDFDocument, title: string) {
    doc.fontSize(11).font('Helvetica-Bold').fillColor('#2952e3').text(title);
    doc.moveDown(0.25);
  }

  private drawDivider(doc: PDFKit.PDFDocument) {
    doc
      .strokeColor('#cbd5e1')
      .lineWidth(1)
      .moveTo(doc.page.margins.left, doc.y)
      .lineTo(doc.page.width - doc.page.margins.right, doc.y)
      .stroke();
    doc.moveDown(0.6);
  }
}
