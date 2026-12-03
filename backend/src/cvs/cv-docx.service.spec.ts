import { CvDocxService } from './cv-docx.service';

describe('CvDocxService', () => {
  it('produces a Word file with right-to-left paragraphs for Arabic CVs', async () => {
    const buf = await new CvDocxService().generateDocx('سيرة', {
      personalInfo: { fullName: 'أمينة', email: 'a@example.com' },
      summary: 'سطر أول\nسطر ثان',
      experiences: [],
      education: [],
      skills: [],
      languages: [],
      certifications: [],
    }, 'ar');
    expect(buf.subarray(0, 2).toString('latin1')).toBe('PK'); // .docx is a zip
    const xml = await import('jszip').then((z) => z.default.loadAsync(buf)).then((zip) => zip.file('word/document.xml')!.async('string'));
    expect(xml).toContain('<w:bidi/>');
    expect(xml).toContain('سطر ثان');
    expect(xml).toContain('<w:br/>');
  });
});
