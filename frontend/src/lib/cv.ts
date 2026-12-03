export interface CvData {
  personalInfo: {
    fullName: string;
    email: string;
    phone?: string;
    location?: string;
    linkedin?: string;
  };
  summary: string;
  experiences: Array<{
    title: string;
    company: string;
    startDate: string;
    endDate?: string;
    description: string;
  }>;
  education: Array<{
    degree: string;
    institution: string;
    startDate: string;
    endDate?: string;
  }>;
  skills: string[];
  languages: Array<{ name: string; level: string }>;
  certifications: string[];
}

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
  section: 'contact' | 'summary' | 'experience' | 'education' | 'skills' | 'languages';
  index?: number;
}

export interface CvCorrections {
  score: number;
  mistakes: CvMistake[];
}

/** Editor element each "Show me" fix scrolls to and focuses. */
export const MISTAKE_TARGET: Partial<Record<CvMistakeId, (m: CvMistake) => string>> = {
  'short-summary': () => 'cv-summary',
  'few-skills': () => 'cv-skills',
  'no-experience': () => 'cv-add-experience',
  'thin-experience': (m) => `exp-desc-${m.index ?? 0}`,
  'no-numbers': (m) => `exp-desc-${m.index ?? 0}`,
};
