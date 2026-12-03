import { OpportunityType } from '@prisma/client';
import { CvContentData } from '../cvs/cv.types';

export interface MatchPreferences {
  opportunityTypes: OpportunityType[];
  countryCode: string;
  cities: string[];
  professionalField: string;
  keywords: string[];
  remoteOk: boolean;
}

export interface MatchOffer {
  title: string;
  company?: string | null;
  city?: string | null;
  countryCode: string;
  type: OpportunityType;
  description?: string | null;
  remote?: boolean;
}

export interface ScorePart {
  got: number;
  max: number;
}

/** Points per criterion, so the UI can show how the score adds up. */
export interface ScoreBreakdown {
  field: ScorePart;
  skills: ScorePart;
  type: ScorePart;
  location: ScorePart;
  language: ScorePart;
}

export interface MatchResult {
  score: number;
  breakdown: ScoreBreakdown;
  reasons: string[];
  missingSkills: string[];
  missingDocuments: string[];
  tips: string[];
}

// Skills we can reliably detect in offer text. Each entry: display name + lowercase aliases.
// shortcut: static dictionary, replace with an embeddings/AI extraction when offers get more diverse.
const SKILLS: Array<[string, string[]]> = [
  ['SPS / PLC', ['sps', 'plc', 'speicherprogrammierbare']],
  ['Siemens TIA Portal', ['tia portal', 'step 7', 'step7']],
  ['Pneumatics', ['pneumatik', 'pneumatics', 'pneumatique']],
  ['Hydraulics', ['hydraulik', 'hydraulics', 'hydraulique']],
  ['CNC', ['cnc']],
  ['Soldering', ['löten', 'soldering', 'soudure']],
  ['Technical drawing', ['technische zeichnung', 'technical drawing', 'dessin technique']],
  ['AutoCAD', ['autocad']],
  ['SolidWorks', ['solidworks']],
  ['Electrical installation', ['elektroinstallation', 'electrical installation']],
  ['Welding', ['schweißen', 'schweissen', 'welding']],
  ['Python', ['python']],
  ['Java', ['java']],
  ['JavaScript', ['javascript']],
  ['TypeScript', ['typescript']],
  ['React', ['react']],
  ['Node.js', ['node.js', 'nodejs']],
  ['SQL', ['sql', 'postgresql', 'mysql']],
  ['Docker', ['docker']],
  ['Kubernetes', ['kubernetes']],
  ['Git', ['git']],
  ['Linux', ['linux']],
  ['Networking', ['netzwerk', 'networking', 'réseaux']],
  ['SAP', ['sap']],
  ['Excel', ['excel']],
  ['Accounting', ['buchhaltung', 'accounting', 'comptabilité']],
  ['Customer service', ['kundenservice', 'customer service', 'service client']],
  ['Patient care', ['pflege', 'patient care', 'soins']],
  ['First aid', ['erste hilfe', 'first aid', 'premiers secours']],
  ['Cooking', ['kochen', 'küche', 'cooking', 'cuisine']],
  ['Driving licence B', ['führerschein', 'driving licence', 'driver’s license', 'permis b']],
];

const CEFR = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

const COUNTRY_LANGUAGE: Record<string, { label: string; aliases: string[] }> = {
  DE: { label: 'German', aliases: ['german', 'deutsch', 'allemand', 'الألمانية', 'ألماني'] },
  CH: { label: 'German', aliases: ['german', 'deutsch', 'allemand'] },
  FR: { label: 'French', aliases: ['french', 'français', 'francais', 'französisch', 'الفرنسية'] },
  BE: { label: 'French', aliases: ['french', 'français', 'francais'] },
  ES: { label: 'Spanish', aliases: ['spanish', 'español', 'espagnol'] },
};

const LANGUAGE_CERTS = ['goethe', 'telc', 'ösd', 'osd', 'testdaf', 'delf', 'dalf', 'tcf', 'dele', 'ielts', 'toefl'];

const STOPWORDS = new Set([
  'und', 'oder', 'der', 'die', 'das', 'für', 'mit', 'bei', 'von', 'zum', 'zur', 'the', 'and', 'for', 'with',
  'les', 'des', 'pour', 'avec', 'une', 'job', 'jobs', 'stelle', 'm/w/d', 'mwd', 'w/m/d', 'gmbh', 'ausbildung',
  'praktikum', 'internship', 'stage', 'trainee', 'junior', 'senior',
]);

const norm = (s: string | null | undefined) =>
  (s ?? '').toLowerCase().normalize('NFC');

export function tokenize(text: string): Set<string> {
  return new Set(
    norm(text)
      .split(/[^\p{L}\p{N}+#.]+/u)
      .map((w) => w.replace(/^[.]+|[.]+$/g, ''))
      .filter((w) => w.length >= 3 && !STOPWORDS.has(w)),
  );
}

function hasTerm(text: string, alias: string): boolean {
  const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|[^\\p{L}\\p{N}])${escaped}($|[^\\p{L}\\p{N}])`, 'u').test(text);
}

export function detectSkills(text: string): string[] {
  const t = norm(text);
  return SKILLS.filter(([, aliases]) => aliases.some((a) => hasTerm(t, a))).map(([name]) => name);
}

/** Highest CEFR level the offer asks for in the country language, or null. */
export function requiredLanguageLevel(text: string, countryCode: string): string | null {
  const lang = COUNTRY_LANGUAGE[countryCode.toUpperCase()];
  if (!lang) return null;
  const t = norm(text);
  if (!lang.aliases.some((a) => t.includes(a))) return null;
  const levels = [...t.toUpperCase().matchAll(/\b([ABC][12])\b/g)].map((m) => m[1]);
  if (levels.length === 0) return null;
  return levels.sort((a, b) => CEFR.indexOf(b) - CEFR.indexOf(a))[0];
}

function cvLanguageLevel(cv: CvContentData, countryCode: string): string | null {
  const lang = COUNTRY_LANGUAGE[countryCode.toUpperCase()];
  if (!lang) return null;
  const entry = (cv.languages ?? []).find((l) => lang.aliases.some((a) => norm(l.name).includes(a)));
  if (!entry) return null;
  if (/native|mother|langue maternelle|muttersprache|c2/i.test(entry.level)) return 'C2';
  const m = entry.level.toUpperCase().match(/[ABC][12]/);
  return m ? m[0] : null;
}

export function cvText(cv: CvContentData): string {
  return [
    cv.summary,
    ...(cv.skills ?? []),
    ...(cv.certifications ?? []),
    ...(cv.experiences ?? []).flatMap((e) => [e.title, e.description]),
    ...(cv.education ?? []).flatMap((e) => [e.degree, e.details ?? '']),
  ].join(' \n ');
}

/** Below the stored-match threshold (40), so off-field offers never reach the user. */
export const OFF_FIELD_MAX_SCORE = 30;

export function matchOffer(cv: CvContentData, prefs: MatchPreferences, offer: MatchOffer): MatchResult {
  const reasons: string[] = [];
  const missingDocuments: string[] = [];
  const tips: string[] = [];
  const offerText = `${offer.title}\n${offer.description ?? ''}`;
  const cvAll = norm(cvText(cv));
  const b: ScoreBreakdown = {
    field: { got: 0, max: 30 },
    skills: { got: 0, max: 25 },
    type: { got: 0, max: 20 },
    location: { got: 0, max: 15 },
    language: { got: 0, max: 10 },
  };

  // 1. Opportunity type (20)
  if (prefs.opportunityTypes.includes(offer.type)) {
    b.type.got = 20;
  }

  // 2. Location (15)
  const city = norm(offer.city);
  if (city && prefs.cities.some((c) => city.includes(norm(c).trim()) && c.trim())) {
    b.location.got = 15;
    reasons.push(`Located in ${offer.city}, one of your preferred cities`);
  } else if (prefs.remoteOk && (offer.remote || /remote|home.?office|télétravail/i.test(offerText))) {
    b.location.got = 15;
    reasons.push('Remote work possible');
  } else if (offer.countryCode.toUpperCase() === prefs.countryCode.toUpperCase()) {
    b.location.got = prefs.cities.length === 0 ? 15 : 8;
  }

  // 3. Field relevance (30): overlap between what you target and the offer title
  const profileTokens = tokenize(
    [prefs.professionalField, ...prefs.keywords, ...(cv.experiences ?? []).map((e) => e.title)].join(' '),
  );
  const titleTokens = tokenize(offer.title);
  const overlap = [...titleTokens].filter((w) =>
    [...profileTokens].some((p) => p === w || (p.length >= 5 && (w.includes(p) || p.includes(w)))),
  );
  let fieldRatio = 0;
  if (titleTokens.size > 0) {
    const ratio = Math.min(1, overlap.length / Math.min(titleTokens.size, 3));
    fieldRatio = ratio;
    b.field.got = Math.round(30 * ratio);
    if (ratio >= 0.5) reasons.push(`Matches your field (${prefs.professionalField})`);
  }

  // 4. Skills (25)
  const offerSkills = detectSkills(offerText);
  const cvSkills = new Set(detectSkills(cvAll));
  const covered = offerSkills.filter((s) => cvSkills.has(s));
  const missingSkills = offerSkills.filter((s) => !cvSkills.has(s));
  if (offerSkills.length === 0) {
    b.skills.got = 15;
  } else {
    b.skills.got = Math.round(25 * (covered.length / offerSkills.length));
    if (covered.length > 0) reasons.push(`You already have: ${covered.join(', ')}`);
  }

  // 5. Language (10)
  const required = requiredLanguageLevel(offerText, offer.countryCode);
  const lang = COUNTRY_LANGUAGE[offer.countryCode.toUpperCase()];
  if (required && lang) {
    const have = cvLanguageLevel(cv, offer.countryCode);
    if (have && CEFR.indexOf(have) >= CEFR.indexOf(required)) {
      b.language.got = 10;
      reasons.push(`${lang.label} ${required} required — you have ${have}`);
    } else {
      missingDocuments.push(`${lang.label} ${required} language certificate`);
      tips.push(
        have
          ? `The offer asks for ${lang.label} ${required}; your CV says ${have}. Mention your course and exam date.`
          : `Add your ${lang.label} level to your CV (the offer asks for ${required}).`,
      );
    }
    if (have && !LANGUAGE_CERTS.some((c) => cvAll.includes(c)) && !missingDocuments.some((d) => d.includes(lang.label))) {
      missingDocuments.push(`${lang.label} ${required} language certificate`);
    }
  } else {
    b.language.got = 5;
  }

  if (missingSkills.includes('Driving licence B')) {
    missingDocuments.push('Driving licence (copy)');
  }

  // Best practices
  if (missingSkills.length > 0) {
    tips.push(`If you have these skills, add them to your CV: ${missingSkills.join(', ')}.`);
  }
  if (!cv.summary || cv.summary.trim().length < 40) {
    tips.push('Add a 2–3 line profile summary at the top of your CV aimed at this role.');
  }
  const country = offer.countryCode.toUpperCase();
  if (country === 'DE' || country === 'CH') {
    tips.push('Use a German-style CV (Lebenslauf): tabular, with photo, place, date and signature.');
    tips.push('Write the cover letter (Anschreiben) in German and address the contact person by name.');
  }
  if (offer.type === OpportunityType.AUSBILDUNG) {
    tips.push('Ausbildung places fill 6–12 months before the start date: apply early and attach school certificates.');
  } else if (offer.type === OpportunityType.INTERNSHIP) {
    tips.push('State the exact internship period and whether it is mandatory for your studies.');
  }

  let score = b.field.got + b.skills.got + b.type.got + b.location.got + b.language.got;
  // Location, type and language alone must not make an off-field offer look like a match.
  if (fieldRatio === 0) score = Math.min(score, OFF_FIELD_MAX_SCORE);

  return {
    score: Math.max(0, Math.min(100, score)),
    breakdown: b,
    reasons,
    missingSkills,
    missingDocuments: [...new Set(missingDocuments)],
    tips,
  };
}
