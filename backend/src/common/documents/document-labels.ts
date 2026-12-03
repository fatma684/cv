/** Section headings for generated CVs, in the CV's own language (falls back to French, the historic default). */
const LABELS = {
  fr: { summary: 'PROFIL', experience: 'EXPÉRIENCE PROFESSIONNELLE', education: 'FORMATION', skills: 'COMPÉTENCES', languages: 'LANGUES', certifications: 'CERTIFICATIONS', present: 'Présent' },
  en: { summary: 'PROFILE', experience: 'WORK EXPERIENCE', education: 'EDUCATION', skills: 'SKILLS', languages: 'LANGUAGES', certifications: 'CERTIFICATIONS', present: 'Present' },
  de: { summary: 'PROFIL', experience: 'BERUFSERFAHRUNG', education: 'AUSBILDUNG', skills: 'KENNTNISSE', languages: 'SPRACHEN', certifications: 'ZERTIFIKATE', present: 'heute' },
  ar: { summary: 'الملف الشخصي', experience: 'الخبرة المهنية', education: 'التعليم', skills: 'المهارات', languages: 'اللغات', certifications: 'الشهادات', present: 'حتى الآن' },
};

export type CvLabels = (typeof LABELS)['fr'];

export function cvLabels(languageCode: string | null | undefined): CvLabels {
  return LABELS[(languageCode ?? 'fr').slice(0, 2).toLowerCase() as keyof typeof LABELS] ?? LABELS.fr;
}

export const isRtlLanguage = (languageCode: string | null | undefined) => (languageCode ?? '').toLowerCase().startsWith('ar');
