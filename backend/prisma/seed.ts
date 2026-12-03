import { PrismaClient, Role, SubscriptionPlan } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('[seed] Seeding reference tables (Country, TrainingType, Language)...');

  const countries = [
    {
      code: 'DE',
      nameFr: 'Allemagne',
      nameEn: 'Germany',
      nameDe: 'Deutschland',
      nameAr: 'ألمانيا',
    },
    {
      code: 'FR',
      nameFr: 'France',
      nameEn: 'France',
      nameDe: 'Frankreich',
      nameAr: 'فرنسا',
    },
    {
      code: 'CA',
      nameFr: 'Canada',
      nameEn: 'Canada',
      nameDe: 'Kanada',
      nameAr: 'كندا',
    },
    {
      code: 'CH',
      nameFr: 'Suisse',
      nameEn: 'Switzerland',
      nameDe: 'Schweiz',
      nameAr: 'سويسرا',
    },
    {
      code: 'UK',
      nameFr: 'Royaume-Uni',
      nameEn: 'United Kingdom',
      nameDe: 'Vereinigtes Königreich',
      nameAr: 'المملكة المتحدة',
    },
    {
      code: 'US',
      nameFr: 'États-Unis',
      nameEn: 'United States',
      nameDe: 'Vereinigte Staaten',
      nameAr: 'الولايات المتحدة',
    },
    {
      code: 'BE',
      nameFr: 'Belgique',
      nameEn: 'Belgium',
      nameDe: 'Belgien',
      nameAr: 'بلجيكا',
    },
    { code: 'TN', nameFr: 'Tunisie', nameEn: 'Tunisia', nameDe: 'Tunesien', nameAr: 'تونس' },
    { code: 'MA', nameFr: 'Maroc', nameEn: 'Morocco', nameDe: 'Marokko', nameAr: 'المغرب' },
    { code: 'DZ', nameFr: 'Algérie', nameEn: 'Algeria', nameDe: 'Algerien', nameAr: 'الجزائر' },
    {
      code: 'ES',
      nameFr: 'Espagne',
      nameEn: 'Spain',
      nameDe: 'Spanien',
      nameAr: 'إسبانيا',
    },
  ];

  for (const country of countries) {
    await prisma.country.upsert({
      where: { code: country.code },
      update: country,
      create: country,
    });
  }

  const trainingTypes = [
    {
      code: 'AUSBILDUNG',
      nameFr: 'Ausbildung (Formation en alternance)',
      nameEn: 'Ausbildung (Vocational Training)',
      nameDe: 'Ausbildung',
      nameAr: 'تكوين مهني مزدوج (Ausbildung)',
      description:
        'Programme de formation professionnelle duale en entreprise et en école.',
    },
    {
      code: 'STUDIUM',
      nameFr: 'Études Universitaires (Licence / Master)',
      nameEn: 'University Studies (Bachelor / Master)',
      nameDe: 'Studium (Bachelor / Master)',
      nameAr: 'دراسة جامعية (إجازة / ماستر)',
      description: 'Admission académique dans une université ou Fachhochschule.',
    },
    {
      code: 'WORK_VISA',
      nameFr: 'Emploi qualifié / Visa de travail',
      nameEn: 'Skilled Work / Work Visa',
      nameDe: 'Arbeitsvisum / Fachkraft',
      nameAr: 'عقد عمل / تأشيرة عمل',
      description: 'Recrutement direct ou carte bleue / visa travailleur qualifié.',
    },
    {
      code: 'INTERNSHIP',
      nameFr: 'Stage international',
      nameEn: 'International Internship',
      nameDe: 'Auslandspraktikum',
      nameAr: 'تدريب مهني بالخارج',
      description: 'Stage académique ou professionnel à l’étranger.',
    },
    {
      code: 'LANGUAGE_COURSE',
      nameFr: 'Visa Cours de langue',
      nameEn: 'Language Course Visa',
      nameDe: 'Sprachkursvisum',
      nameAr: 'تأشيرة دراسة اللغة',
      description: 'Séjour linguistique intensif préparatoire.',
    },
  ];

  for (const tt of trainingTypes) {
    await prisma.trainingType.upsert({
      where: { code: tt.code },
      update: tt,
      create: tt,
    });
  }

  const languages = [
    { code: 'fr', nativeName: 'Français', isRtl: false },
    { code: 'de', nativeName: 'Deutsch', isRtl: false },
    { code: 'en', nativeName: 'English', isRtl: false },
    { code: 'ar', nativeName: 'العربية', isRtl: true },
  ];

  for (const lang of languages) {
    await prisma.language.upsert({
      where: { code: lang.code },
      update: lang,
      create: lang,
    });
  }

  // Seed default dev admin if explicitly requested or in non-production
  if (process.env.NODE_ENV !== 'production' || process.env.SEED_DEMO_USERS === 'true') {
    const adminEmail = process.env.SEED_ADMIN_EMAIL || 'admin@careerpilot.local';
    const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'AdminCareer2026!';
    const adminHash = await bcrypt.hash(adminPassword, 12);

    await prisma.user.upsert({
      where: { email: adminEmail },
      update: {},
      create: {
        email: adminEmail,
        passwordHash: adminHash,
        role: Role.ADMIN,
        profile: {
          create: {
            firstName: 'Admin',
            lastName: 'CareerPilot',
            preferredLocale: 'fr',
          },
        },
        subscription: {
          create: {
            plan: SubscriptionPlan.ENTERPRISE,
            monthlyAiQuota: 1000,
          },
        },
      },
    });
  }

  // Demo accounts for each role (never in production unless SEED_DEMO_USERS=true)
  if (process.env.NODE_ENV !== 'production' || process.env.SEED_DEMO_USERS === 'true') {
    const demo = async (email: string, role: Role, firstName: string, lastName: string, extra: Record<string, unknown> = {}) => {
      const passwordHash = await bcrypt.hash(process.env.SEED_DEMO_PASSWORD || 'DemoCareer2026!', 12);
      return prisma.user.upsert({
        where: { email },
        update: {},
        create: {
          email, passwordHash, role,
          profile: { create: { firstName, lastName, preferredLocale: 'fr', ...extra } },
          subscription: { create: { plan: SubscriptionPlan.FREE, monthlyAiQuota: 30 } },
        },
      });
    };
    await demo('employer@careerpilot.local', Role.EMPLOYER, 'Leila', 'Hammami', { organization: 'Atlas Logistics' });
    await demo('university@careerpilot.local', Role.UNIVERSITY, 'Career', 'Office', { organization: 'ISET Sfax', universityCode: 'ISET-SFAX' });
    const candidate = await demo('candidate@careerpilot.local', Role.USER, 'Amina', 'Ben Salah', {
      targetField: 'Computer science', universityCode: 'ISET-SFAX', shareWithSchool: true, currentCountry: 'TN',
    });
    if (!(await prisma.cV.findFirst({ where: { userId: candidate.id } }))) {
      const cv = await prisma.cV.create({
        data: {
          userId: candidate.id,
          title: 'Backend CV (FR)',
          languageCode: 'fr',
          targetRole: 'Backend developer',
          currentData: {
            personalInfo: { fullName: 'Amina Ben Salah', email: 'candidate@careerpilot.local', location: 'Sfax' },
            summary: 'Développeuse backend : API REST avec Node.js et PostgreSQL.',
            experiences: [{ title: 'Stagiaire backend', company: 'Medina Soft', startDate: '2025-06', endDate: '2025-09', description: 'Développement des endpoints REST du module réservations. Tests unitaires.' }],
            education: [{ degree: 'Licence en informatique', institution: 'ISET Sfax', startDate: '2022', endDate: '2025' }],
            skills: ['Node.js', 'PostgreSQL', 'REST', 'Git', 'Docker'],
            languages: [],
            certifications: [],
          },
        },
      });
      await prisma.jobPreference.create({
        data: {
          userId: candidate.id, opportunityTypes: ['JOB', 'INTERNSHIP'], countryCode: 'TN', cities: ['Sfax', 'Tunis'],
          professionalField: 'Backend developer', keywords: ['Backend', 'Node.js'], remoteOk: true, cvId: cv.id,
          alertChannel: 'NONE', aiConsent: true, consentAt: new Date(), visibleToEmployers: true,
        },
      });
    }
  }

  console.log('[seed] Seeding completed.');
}

main()
  .catch((err) => {
    console.error('[seed] Error:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
