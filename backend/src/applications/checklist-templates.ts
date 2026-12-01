export interface ChecklistTemplateItem {
  title: string;
  description: string;
  category: string;
  isRequired: boolean;
}

const DE_AUSBILDUNG_ITEMS: ChecklistTemplateItem[] = [
  {
    title: 'Lebenslauf',
    description: 'CV chronologique détaillé en allemand (sans trous, daté et signé).',
    category: 'cv',
    isRequired: true,
  },
  {
    title: 'Motivationsschreiben',
    description: 'Lettre de motivation ciblée expliquant le choix du métier et de l’entreprise.',
    category: 'letter',
    isRequired: true,
  },
  {
    title: 'Passeport valide',
    description: 'Passeport biométrique valide couvrant la durée initiale du séjour.',
    category: 'identity',
    isRequired: true,
  },
  {
    title: 'Goethe B2',
    description: 'Certificat de langue allemande reconnu (Goethe-Zertifikat, Telc ou ÖSD niveau B1/B2).',
    category: 'language',
    isRequired: true,
  },
  {
    title: 'Diplômes',
    description: 'Baccalauréat, relevés de notes et diplômes universitaires/professionnels.',
    category: 'academic',
    isRequired: true,
  },
  {
    title: 'Traductions',
    description: 'Traductions assermentées en allemand (avec apostille/légalisation si requise).',
    category: 'academic',
    isRequired: true,
  },
  {
    title: 'Ausbildungsvertrag',
    description: 'Contrat de formation professionnelle signé par l’entreprise d’accueil et approuvé (IHK/HWK).',
    category: 'contract',
    isRequired: true,
  },
  {
    title: 'Justificatif de financement',
    description: 'Compte bloqué (Sperrkonto), attestation de salaire suffisante ou prise en charge.',
    category: 'finance',
    isRequired: true,
  },
  {
    title: 'Assurance maladie',
    description: 'Attestation d’assurance santé entrante (Incoming-Krankenversicherung).',
    category: 'insurance',
    isRequired: true,
  },
  {
    title: 'Photo biométrique',
    description: 'Photos d’identité biométriques conformes aux normes allemandes (35x45 mm).',
    category: 'identity',
    isRequired: true,
  },
  {
    title: 'Formulaire de visa',
    description: 'Formulaire national (Antrag auf Erteilung eines nationalen Visums) complété et signé.',
    category: 'visa',
    isRequired: true,
  },
];

const DE_STUDIUM_ITEMS: ChecklistTemplateItem[] = [
  { title: 'Lebenslauf', description: 'CV académique en allemand ou anglais.', category: 'cv', isRequired: true },
  { title: 'Motivationsschreiben', description: 'Lettre de motivation universitaire.', category: 'letter', isRequired: true },
  { title: 'Passeport valide', description: 'Passeport valide.', category: 'identity', isRequired: true },
  { title: 'TestDaF / Goethe C1 / IELTS', description: 'Justificatif linguistique exigé par l’université.', category: 'language', isRequired: true },
  { title: 'Diplômes & Relevés traduits', description: 'Copies certifiées conformes et traduites.', category: 'academic', isRequired: true },
  { title: 'Zulassungsbescheid', description: 'Lettre d’admission ou attestation uni-assist.', category: 'contract', isRequired: true },
  { title: 'Sperrkonto (Compte bloqué)', description: 'Justificatif de ressources financières.', category: 'finance', isRequired: true },
  { title: 'Assurance maladie', description: 'Couverture santé étudiante.', category: 'insurance', isRequired: true },
  { title: 'Formulaire de visa national', description: 'Dossier consulaire complet.', category: 'visa', isRequired: true },
];

const FR_STUDIUM_ITEMS: ChecklistTemplateItem[] = [
  { title: 'CV académique', description: 'CV à jour au format français.', category: 'cv', isRequired: true },
  { title: 'Lettre de motivation', description: 'Projet d’études et projet professionnel.', category: 'letter', isRequired: true },
  { title: 'Passeport valide', description: 'Passeport en cours de validité.', category: 'identity', isRequired: true },
  { title: 'TCF / DELF B2 ou DALF', description: 'Attestation de niveau de français.', category: 'language', isRequired: true },
  { title: 'Relevés de notes & Diplômes', description: 'Dossier académique complet.', category: 'academic', isRequired: true },
  { title: 'Attestation Campus France / Admission', description: 'Accord préalable d’inscription.', category: 'contract', isRequired: true },
  { title: 'Justificatif financier', description: 'Attestation de prise en charge ou virement irrévocable.', category: 'finance', isRequired: true },
  { title: 'Formulaire visa long séjour (VLS-TS)', description: 'Formulaire France-Visas signé.', category: 'visa', isRequired: true },
];

const DEFAULT_ITEMS: ChecklistTemplateItem[] = [
  { title: 'CV mis à jour', description: 'CV adapté au pays et à la langue cibles.', category: 'cv', isRequired: true },
  { title: 'Lettre de motivation', description: 'Lettre personnalisée pour l’établissement ou l’entreprise.', category: 'letter', isRequired: true },
  { title: 'Passeport valide', description: 'Copie et original du passeport.', category: 'identity', isRequired: true },
  { title: 'Certificat de langue', description: 'Attestation du niveau linguistique requis.', category: 'language', isRequired: true },
  { title: 'Diplômes et traductions', description: 'Diplômes certifiés et traduits.', category: 'academic', isRequired: true },
  { title: 'Contrat / Lettre d’acceptation', description: 'Preuve d’admission ou d’embauche.', category: 'contract', isRequired: true },
  { title: 'Justificatif financier', description: 'Preuve de moyens de subsistance.', category: 'finance', isRequired: true },
  { title: 'Assurance & Formulaire de visa', description: 'Couverture santé et formulaire officiel.', category: 'visa', isRequired: true },
];

export function resolveChecklistTemplate(
  countryCode: string,
  trainingCode: string,
): { title: string; items: ChecklistTemplateItem[] } {
  const key = `${countryCode.toUpperCase()}:${trainingCode.toUpperCase()}`;

  switch (key) {
    case 'DE:AUSBILDUNG':
      return {
        title: 'Checklist Allemagne — Ausbildung',
        items: DE_AUSBILDUNG_ITEMS,
      };
    case 'DE:STUDIUM':
      return {
        title: 'Checklist Allemagne — Studium',
        items: DE_STUDIUM_ITEMS,
      };
    case 'FR:STUDIUM':
      return {
        title: 'Checklist France — Études supérieures',
        items: FR_STUDIUM_ITEMS,
      };
    default:
      return {
        title: `Checklist ${countryCode.toUpperCase()} — ${trainingCode.toUpperCase()}`,
        items: DEFAULT_ITEMS,
      };
  }
}
