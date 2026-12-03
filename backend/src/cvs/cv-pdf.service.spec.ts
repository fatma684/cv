import { cvLabels } from '../common/documents/document-labels';
import { rtlRuns } from '../common/documents/pdf-writer';
import { CvPdfService } from './cv-pdf.service';

describe('CvPdfService', () => {
  it('generates a valid PDF binary buffer', async () => {
    const pdfService = new CvPdfService();
    const buf = await pdfService.generatePdf('Lebenslauf Test', {
      personalInfo: {
        fullName: 'Amina Benali',
        email: 'amina@example.com',
        phone: '+212600000000',
        location: 'Rabat',
      },
      summary: 'Candidate motivée pour Ausbildung Pflege en Allemagne.',
      experiences: [
        {
          title: 'Stagiaire Aide-Soignante',
          company: 'Clinique Atlas',
          startDate: '2024-01',
          endDate: '2024-06',
          description: 'Accompagnement des patients et suivi des dossiers.',
        },
      ],
      education: [
        {
          degree: 'Baccalauréat Sciences',
          institution: 'Lycée Descartes',
          startDate: '2021',
          endDate: '2023',
        },
      ],
      skills: ['Soins', 'Communication', 'Travail en équipe'],
      languages: [
        { name: 'Allemand', level: 'B2' },
        { name: 'Français', level: 'C1' },
      ],
      certifications: ['Goethe-Zertifikat B2'],
    });

    expect(Buffer.isBuffer(buf)).toBe(true);
    expect(buf.subarray(0, 5).toString('utf8')).toBe('%PDF-');
    expect(buf.length).toBeGreaterThan(500);
  });

  it('embeds the Arabic font and localized headings for Arabic CVs', async () => {
    const buf = await new CvPdfService().generatePdf('سيرة', {
      personalInfo: { fullName: 'أمينة بن صالح', email: 'a@example.com' },
      summary: 'مهندسة برمجيات، خبرة 3 سنوات في Node.js',
      experiences: [],
      education: [],
      skills: ['Docker', 'العمل الجماعي'],
      languages: [],
      certifications: [],
    }, 'ar');
    expect(buf.subarray(0, 5).toString('utf8')).toBe('%PDF-');
    expect(buf.toString('latin1')).toContain('Amiri');
  });
});

describe('rtlRuns', () => {
  it('keeps Latin phrases together and isolates Arabic words and separators', () => {
    expect(rtlRuns('خبرة 3 سنوات في AWS Cloud Practitioner')).toEqual(['خبرة', '3', 'سنوات', 'في', 'AWS Cloud Practitioner']);
    expect(rtlRuns('2023-01 – حتى الآن')).toEqual(['2023-01', '–', 'حتى', 'الآن']);
    expect(rtlRuns('Node.js  •  Docker')).toEqual(['Node.js', '•', 'Docker']);
  });
});

describe('cvLabels', () => {
  it('localizes headings and falls back to French', () => {
    expect(cvLabels('de').experience).toBe('BERUFSERFAHRUNG');
    expect(cvLabels('ar').skills).toBe('المهارات');
    expect(cvLabels('xx').skills).toBe('COMPÉTENCES');
  });
});
