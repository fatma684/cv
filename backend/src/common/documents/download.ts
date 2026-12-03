import type { Response } from 'express';

export const MIME = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
} as const;

/** Sends a generated file; keeps non-Latin titles (e.g. Arabic) via the RFC 5987 filename* parameter. */
export function sendDocument(res: Response, buffer: Buffer, title: string, ext: keyof typeof MIME) {
  const ascii = title.replace(/[^a-zA-Z0-9_-]/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '') || 'document';
  const utf8 = encodeURIComponent(`${title.trim() || 'document'}.${ext}`);
  res.setHeader('Content-Type', MIME[ext]);
  res.setHeader('Content-Disposition', `attachment; filename="${ascii}.${ext}"; filename*=UTF-8` + `''${utf8}`);
  res.send(buffer);
}
