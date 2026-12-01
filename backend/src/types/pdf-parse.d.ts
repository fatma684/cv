declare module 'pdf-parse' {
  interface PdfParseResult {
    numpages: number;
    text: string;
  }
  export default function pdfParse(dataBuffer: Buffer): Promise<PdfParseResult>;
}
