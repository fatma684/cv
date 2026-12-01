export interface CvExperienceItem {
  title: string;
  company: string;
  location?: string;
  startDate: string;
  endDate?: string;
  current?: boolean;
  description: string;
}

export interface CvEducationItem {
  degree: string;
  institution: string;
  location?: string;
  startDate: string;
  endDate?: string;
  details?: string;
}

export interface CvLanguageItem {
  name: string;
  level: string;
}

export interface CvContentData {
  personalInfo: {
    fullName: string;
    email: string;
    phone?: string;
    location?: string;
    linkedin?: string;
    portfolio?: string;
  };
  summary: string;
  experiences: CvExperienceItem[];
  education: CvEducationItem[];
  skills: string[];
  languages: CvLanguageItem[];
  certifications: string[];
}
