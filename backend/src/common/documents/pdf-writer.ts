import * as path from 'path';
import PDFDocument from 'pdfkit';

const ARABIC = /[؀-ۿݐ-ݿࢠ-ࣿﭐ-﷿ﹰ-﻿]/;
export const hasArabic = (s: string | null | undefined) => !!s && ARABIC.test(s);

const FONT_DIR = path.join(process.cwd(), 'assets', 'fonts');
const AMIRI = { regular: path.join(FONT_DIR, 'Amiri-Regular.ttf'), bold: path.join(FONT_DIR, 'Amiri-Bold.ttf') };

export interface TextStyle {
  size: number;
  bold?: boolean;
  italic?: boolean;
  color?: string;
  /** Extra space between wrapped lines. */
  lineGap?: number;
}

const isLatinWord = (w: string) => !hasArabic(w) && /[\p{L}\p{N}]/u.test(w);

/**
 * Splits a line into bidi runs: each Arabic word is its own run; consecutive Latin words
 * (e.g. "AWS Cloud Practitioner") stay together so they keep their LTR order. Separators such as
 * "•" or "–" stand alone, so lists and date ranges flow right-to-left.
 */
export function rtlRuns(text: string): string[] {
  const runs: string[] = [];
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const last = runs[runs.length - 1];
    if (last !== undefined && isLatinWord(word) && isLatinWord(last.split(' ').pop() ?? '')) runs[runs.length - 1] = `${last} ${word}`;
    else runs.push(word);
  }
  return runs;
}

/**
 * Thin layer over PDFKit used by every generated document.
 * Latin documents use Helvetica. As soon as Arabic appears, the Amiri font (Arabic + Latin, OFL)
 * is used, and Arabic lines are laid out right-to-left run by run: PDFKit shapes each Arabic word
 * correctly but does not order words or spaces of an RTL line on its own.
 */
export class PdfWriter {
  readonly doc: PDFKit.PDFDocument;
  private readonly amiri: boolean;

  constructor(
    private readonly rtl: boolean,
    usesArabic: boolean,
    margin: number,
  ) {
    this.amiri = rtl || usesArabic;
    this.doc = new PDFDocument({ size: 'A4', margin });
  }

  /** Collects the PDF into a buffer; call before writing, then `end()`. */
  toBuffer(): Promise<Buffer> {
    const chunks: Buffer[] = [];
    return new Promise((resolve, reject) => {
      this.doc.on('data', (c: Buffer) => chunks.push(c));
      this.doc.on('end', () => resolve(Buffer.concat(chunks)));
      this.doc.on('error', reject);
    });
  }

  end() {
    this.doc.end();
  }

  text(value: string, style: TextStyle) {
    if (!value) return;
    this.applyStyle(style);
    for (const paragraph of value.split(/\r?\n/)) {
      if (this.rtl || hasArabic(paragraph)) this.rtlParagraph(paragraph, style);
      else this.doc.text(paragraph, this.doc.page.margins.left, this.doc.y, { lineGap: style.lineGap ?? 0, width: this.width });
    }
  }

  moveDown(lines = 1) {
    this.doc.moveDown(lines);
  }

  divider() {
    const { left, right } = this.doc.page.margins;
    this.doc.strokeColor('#cbd5e1').lineWidth(1).moveTo(left, this.doc.y).lineTo(this.doc.page.width - right, this.doc.y).stroke();
    this.doc.moveDown(0.6);
  }

  private get width() {
    return this.doc.page.width - this.doc.page.margins.left - this.doc.page.margins.right;
  }

  private applyStyle(style: TextStyle) {
    const font = this.amiri
      ? style.bold ? AMIRI.bold : AMIRI.regular
      : style.bold ? 'Helvetica-Bold' : style.italic ? 'Helvetica-Oblique' : 'Helvetica';
    this.doc.font(font).fontSize(style.size).fillColor(style.color ?? '#1e293b');
  }

  /** Greedy word-wrap on bidi runs, then draws each line from the right margin leftwards. */
  private rtlParagraph(paragraph: string, style: TextStyle) {
    const doc = this.doc;
    const runs = rtlRuns(paragraph);
    if (runs.length === 0) {
      doc.moveDown(1);
      return;
    }
    const space = doc.widthOfString(' ');
    const lines: string[][] = [[]];
    let used = 0;
    for (const run of runs) {
      const w = doc.widthOfString(run);
      const line = lines[lines.length - 1];
      if (line.length > 0 && used + space + w > this.width) {
        lines.push([run]);
        used = w;
      } else {
        line.push(run);
        used += (line.length > 1 ? space : 0) + w;
      }
    }
    const right = doc.page.width - doc.page.margins.right;
    const lineHeight = doc.currentLineHeight(true) + (style.lineGap ?? 0);
    for (const line of lines) {
      if (doc.y + lineHeight > doc.page.height - doc.page.margins.bottom) doc.addPage();
      const y = doc.y;
      let x = right;
      for (const run of line) {
        x -= doc.widthOfString(run);
        doc.text(run, x, y, { lineBreak: false });
        x -= space;
      }
      doc.x = doc.page.margins.left;
      doc.y = y + lineHeight;
    }
  }
}
