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
