import { findCvMistakes } from './cv-mistakes';
import { CvContentData } from './cv.types';

const base: CvContentData = {
  personalInfo: { fullName: 'Amina Ben Salah', email: 'a@example.com', phone: '+216 22 333 444', linkedin: 'github.com/amina' },
  summary: 'Backend developer building REST APIs with Node.js and PostgreSQL, focused on reliable booking systems and clean documentation.',
  experiences: [{ title: 'Backend intern', company: 'Medina Soft', startDate: '2025-06', description: 'Built 9 REST endpoints for the reservations module, used by 3 partner agencies. Wrote unit tests.' }],
  education: [{ degree: 'Licence', institution: 'ISET Sfax', startDate: '2022' }],
  skills: ['Node.js', 'PostgreSQL', 'REST', 'Git', 'Docker', 'NestJS'],
  languages: [{ name: 'English', level: 'B2' }],
  certifications: [],
};

describe('findCvMistakes', () => {
  it('finds nothing on a complete CV', () => {
    expect(findCvMistakes(base)).toEqual([]);
  });

  it('flags the artifact’s three mistakes: no link, no numbers, no languages', () => {
    const cv = {
      ...base,
      personalInfo: { ...base.personalInfo, linkedin: '' },
      experiences: [{ ...base.experiences[0], description: 'Developed REST endpoints for the reservations module from 2024 to 2025. Wrote unit tests.' }],
      languages: [],
    };
    expect(findCvMistakes(cv).map((m) => m.id)).toEqual(['no-link', 'no-numbers', 'no-languages']);
    expect(findCvMistakes(cv)[1]).toEqual({ id: 'no-numbers', section: 'experience', index: 0 });
  });

  it('does not count dates as numbers, but counts percentages', () => {
    const withDate = { ...base, experiences: [{ ...base.experiences[0], description: 'Worked on the booking API between 06/2024 and 2025, writing tests and docs.' }] };
    const withPct = { ...base, experiences: [{ ...base.experiences[0], description: 'Cut booking API response time by 40% with an index, writing tests and docs.' }] };
    expect(findCvMistakes(withDate).map((m) => m.id)).toContain('no-numbers');
    expect(findCvMistakes(withPct).map((m) => m.id)).not.toContain('no-numbers');
  });

  it('survives an empty CV', () => {
    expect(findCvMistakes({} as CvContentData).map((m) => m.id)).toEqual(['no-link', 'no-phone', 'no-experience', 'no-languages', 'short-summary', 'few-skills', 'no-education']);
  });
});
