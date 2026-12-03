import { OpportunityType } from '@prisma/client';
import { CvContentData } from '../cvs/cv.types';
import { detectSkills, matchOffer, OFF_FIELD_MAX_SCORE, requiredLanguageLevel } from './job-matcher';

const cv: CvContentData = {
  personalInfo: { fullName: 'Amina Ben Salah', email: 'a@example.com' },
  summary: 'Technical baccalaureate graduate passionate about robotics and electronics repair.',
  experiences: [
    {
      title: 'Electronics repair intern',
      company: 'TechFix',
      startDate: '2025-06',
      description: 'Repaired control boards, soldering, circuit testing.',
    },
  ],
  education: [{ degree: 'Baccalauréat technique', institution: 'Lycée', startDate: '2022' }],
  skills: ['Soldering', 'AutoCAD'],
  languages: [{ name: 'German', level: 'B1' }],
  certifications: [],
};

const prefs = {
  opportunityTypes: [OpportunityType.AUSBILDUNG],
  countryCode: 'DE',
  cities: ['Stuttgart'],
  professionalField: 'Mechatronik Elektronik',
  keywords: ['Mechatroniker'],
  remoteOk: false,
};

describe('job matcher', () => {
  it('scores a relevant offer far above an unrelated one', () => {
    const good = matchOffer(cv, prefs, {
      title: 'Ausbildung Mechatroniker (m/w/d)',
      city: 'Stuttgart',
      countryCode: 'DE',
      type: OpportunityType.AUSBILDUNG,
      description: 'Löten, SPS Grundlagen. Deutschkenntnisse B1.',
    });
    const bad = matchOffer(cv, prefs, {
      title: 'Koch (m/w/d)',
      city: 'Hamburg',
      countryCode: 'DE',
      type: OpportunityType.JOB,
      description: 'Kochen in unserer Küche. Deutsch C1.',
    });
    expect(good.score).toBeGreaterThanOrEqual(70);
    expect(bad.score).toBeLessThan(35);
    expect(good.score).toBeLessThanOrEqual(100);
  });

  it('lists skills the offer asks for that the CV lacks', () => {
    const r = matchOffer(cv, prefs, {
      title: 'Ausbildung Mechatroniker',
      countryCode: 'DE',
      type: OpportunityType.AUSBILDUNG,
      description: 'Wir erwarten Kenntnisse in SPS und Pneumatik sowie Löten.',
    });
    expect(r.missingSkills).toEqual(expect.arrayContaining(['SPS / PLC', 'Pneumatics']));
    expect(r.missingSkills).not.toContain('Soldering');
  });

  it('flags a language gap as a missing certificate', () => {
    const r = matchOffer(cv, prefs, {
      title: 'Mechatroniker',
      countryCode: 'DE',
      type: OpportunityType.AUSBILDUNG,
      description: 'Sehr gute Deutschkenntnisse (B2) erforderlich.',
    });
    expect(r.missingDocuments).toContain('German B2 language certificate');
  });

  it('detects CEFR requirement only when tied to the country language', () => {
    expect(requiredLanguageLevel('Deutsch B1 oder B2', 'DE')).toBe('B2');
    expect(requiredLanguageLevel('English C1', 'DE')).toBeNull();
    expect(detectSkills('Erfahrung mit Docker und Git')).toEqual(['Docker', 'Git']);
  });

  it('gives location points to remote-flagged offers only when the user accepts remote', () => {
    const remoteOffer = {
      title: 'Ausbildung Mechatroniker',
      city: null,
      countryCode: 'ZZ',
      type: OpportunityType.AUSBILDUNG,
      remote: true,
    };
    const accepts = matchOffer(cv, { ...prefs, remoteOk: true }, remoteOffer);
    const refuses = matchOffer(cv, prefs, remoteOffer);
    expect(accepts.reasons).toContain('Remote work possible');
    expect(accepts.score - refuses.score).toBe(15);
  });

  it('never surfaces an off-field remote offer, even when type and location fit', () => {
    const r = matchOffer(cv, { ...prefs, remoteOk: true }, {
      title: 'Account Executive',
      countryCode: 'ZZ',
      type: OpportunityType.AUSBILDUNG,
      remote: true,
    });
    expect(r.score).toBeLessThanOrEqual(OFF_FIELD_MAX_SCORE);
  });

  it('returns points per criterion that add up to the score', () => {
    const r = matchOffer(cv, prefs, { title: 'Ausbildung Mechatroniker (m/w/d)', city: 'Stuttgart', countryCode: 'DE', type: OpportunityType.AUSBILDUNG, description: 'Löten, SPS. Deutsch B1.' });
    const b = r.breakdown;
    expect(b.field.max + b.skills.max + b.type.max + b.location.max + b.language.max).toBe(100);
    expect(b.field.got + b.skills.got + b.type.got + b.location.got + b.language.got).toBe(r.score);
    expect(b.location).toEqual({ got: 15, max: 15 });
  });
});
