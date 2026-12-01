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
});
