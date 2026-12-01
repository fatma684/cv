import { CvAnalyzerService } from './cv-analyzer.service';
import { CvContentData } from './cv.types';

describe('CvAnalyzerService', () => {
  const analyzer = new CvAnalyzerService();

  it('scores a complete CV highly', () => {
    const data: CvContentData = {
      personalInfo: {
        fullName: 'Yassine El Amrani',
        email: 'yassine@example.com',
        phone: '+212600000000',
        location: 'Casablanca',
      },
      summary:
        'Développeur logiciel orienté systèmes Linux et cloud avec 3 ans d’expérience en automatisation et déploiement Docker en environnement international.',
      experiences: [
        {
          title: 'Junior Software Developer',
          company: 'TechCorp',
          startDate: '2023-01',
          endDate: '2025-06',
          description:
            'Développement d’APIs TypeScript et réduction de 35% des temps de réponse pour 12000 utilisateurs actifs.',
        },
      ],
      education: [
        {
          degree: 'Licence Informatique',
          institution: 'Université Hassan II',
          startDate: '2020',
          endDate: '2023',
        },
      ],
      skills: ['TypeScript', 'NestJS', 'Docker', 'PostgreSQL', 'Linux', 'Git'],
      languages: [
        { name: 'Français', level: 'C1' },
        { name: 'Allemand', level: 'B2' },
      ],
      certifications: ['Goethe-Zertifikat B2'],
    };

    const report = analyzer.analyze(
      data,
      'Looking for TypeScript Docker PostgreSQL Linux developer',
    );
    expect(report.qualityScore).toBeGreaterThanOrEqual(90);
    expect(report.atsScore).toBeGreaterThanOrEqual(80);
    expect(report.issues.length).toBe(0);
  });

  it('flags missing sections on minimal CV', () => {
    const report = analyzer.analyze({
      personalInfo: { fullName: 'Test', email: '' },
      summary: '',
      experiences: [],
      education: [],
      skills: [],
      languages: [],
      certifications: [],
    });
    expect(report.qualityScore).toBeLessThan(30);
    expect(report.issues.length).toBeGreaterThan(3);
  });
});
