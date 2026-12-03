import { CvContentData } from './cv.types';

/**
 * A concrete, fixable mistake in a CV. The frontend owns the wording (4 languages);
 * the backend decides what is wrong, so every client shows the same list.
 */
export type CvMistakeId =
  | 'no-link'
  | 'no-phone'
  | 'short-summary'
  | 'no-experience'
  | 'thin-experience'
  | 'no-numbers'
  | 'no-education'
  | 'few-skills'
  | 'no-languages';

export interface CvMistake {
  id: CvMistakeId;
  /** CV section the red circle goes around. */
  section: 'contact' | 'summary' | 'experience' | 'education' | 'skills' | 'languages';
  /** Experience index for experience mistakes. */
  index?: number;
}

const filled = (s?: string | null) => !!s && s.trim().length > 0;
// A number that is not just a year or a month: "9 endpoints", "30%", "3 agencies".
const HAS_METRIC = /(\d+\s?%|\b\d{1,3}(?:[.,]\d+)?\s?(?:k|m|\+)?\s+[a-zA-Zéèàäöüß؀-ۿ]|\b\d{1,3}\+)/i;
const stripDates = (s: string) => s.replace(/\b(19|20)\d{2}\b/g, ' ').replace(/\b\d{1,2}[/.-]\d{2,4}\b/g, ' ');

/** Ordered by impact on a recruiter's first read. */
export function findCvMistakes(data: CvContentData): CvMistake[] {
  const out: CvMistake[] = [];
  const info = data?.personalInfo ?? ({} as CvContentData['personalInfo']);
  const exps = Array.isArray(data?.experiences) ? data.experiences : [];

  if (!filled(info.linkedin) && !filled(info.portfolio)) out.push({ id: 'no-link', section: 'contact' });
  if (!filled(info.phone)) out.push({ id: 'no-phone', section: 'contact' });

  if (exps.length === 0) {
    out.push({ id: 'no-experience', section: 'experience' });
  } else {
    const noNumbers = exps.findIndex((e) => filled(e.description) && !HAS_METRIC.test(stripDates(e.description)));
    if (noNumbers >= 0) out.push({ id: 'no-numbers', section: 'experience', index: noNumbers });
    const thin = exps.findIndex((e) => (e.description || '').trim().length < 50);
    if (thin >= 0) out.push({ id: 'thin-experience', section: 'experience', index: thin });
  }

  if ((data?.languages ?? []).filter((l) => filled(l?.name)).length === 0) out.push({ id: 'no-languages', section: 'languages' });
  if ((data?.summary || '').trim().length < 100) out.push({ id: 'short-summary', section: 'summary' });
  if ((data?.skills ?? []).filter(Boolean).length < 6) out.push({ id: 'few-skills', section: 'skills' });
  if ((data?.education ?? []).length === 0) out.push({ id: 'no-education', section: 'education' });
  return out;
}
