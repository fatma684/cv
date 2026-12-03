export type OpportunityType = 'JOB' | 'AUSBILDUNG' | 'INTERNSHIP';
export type JobMatchStatus = 'NEW' | 'SAVED' | 'APPLIED' | 'DISMISSED';
export const OPPORTUNITY_TYPES: OpportunityType[] = ['AUSBILDUNG', 'INTERNSHIP', 'JOB'];
export const MATCH_STATUSES: JobMatchStatus[] = ['NEW', 'SAVED', 'APPLIED', 'DISMISSED'];

export interface JobPreferences {
  opportunityTypes: OpportunityType[];
  countryCode: string;
  cities: string[];
  professionalField: string;
  keywords: string[];
  remoteOk: boolean;
  minScore: number;
  cvId: string | null;
  alertChannel: 'EMAIL' | 'TELEGRAM' | 'NONE';
  alertFrequency: 'DAILY' | 'WEEKLY';
  telegramChatId: string | null;
  aiConsent: boolean;
}

export interface JobOffer {
  id: string;
  source: string;
  title: string;
  company: string | null;
  city: string | null;
  countryCode: string;
  type: OpportunityType;
  url: string;
  description: string | null;
  startDate: string | null;
  deadline: string | null;
  postedAt: string | null;
  remote: boolean;
  closedAt: string | null;
}

export interface JobMatch {
  id: string;
  score: number;
  status: JobMatchStatus;
  reasons: string[];
  missingSkills: string[];
  missingDocuments: string[];
  tips: string[];
  cvId: string | null;
  applicationFolderId: string | null;
  createdAt: string;
  jobOffer: JobOffer;
}

export type MatchStats = Record<JobMatchStatus, number>;

/** Colour by score; pairs pass 4.5:1 contrast in light and dark mode. */
export function scoreTone(score: number) {
  if (score >= 80) return 'bg-emerald-100 text-emerald-900 dark:bg-emerald-900/50 dark:text-emerald-100';
  if (score >= 65) return 'bg-brand-100 text-brand-900 dark:bg-brand-900/60 dark:text-brand-100';
  return 'bg-amber-100 text-amber-900 dark:bg-amber-900/50 dark:text-amber-100';
}

export const fill = (s: string, n: number | string) => s.replace('{n}', String(n));

export const formatDate = (iso: string | null, locale: string) =>
  iso ? new Date(iso).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' }) : null;

export const splitList = (s: string) =>
  s
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean);
