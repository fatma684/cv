import { EmailKind } from '@prisma/client';

// Checked in this order: a rejection that mentions "your application" must not count as "received".
const RULES: Array<[EmailKind, RegExp]> = [
  [EmailKind.REJECTION, /(ne pas donner suite|pas été retenu|n'avons pas retenu|retenu (un autre|une autre)|profil plus expérimenté|unfortunately|not been selected|not selected|other candidates|regret to inform|leider|absage|nicht berücksichtigen|نأسف|لم يتم (اختيار|قبول))/i],
  [EmailKind.INTERVIEW, /(entretien|interview|vorstellungsgespräch|kennenlernen|vous rencontrer|meet you|call with|مقابلة)/i],
  [EmailKind.DOCUMENTS, /(pièces? (complémentaires|justificatives)|merci de nous (transmettre|envoyer)|please send|send us|could you provide|unterlagen|nachreichen|relevé de notes|transcript|copie de|مستندات|وثائق)/i],
  [EmailKind.RECEIVED, /(bien reçu|accusé de réception|avons reçu votre candidature|received your application|thank you for applying|eingegangen|eingangsbestätigung|استلمنا|تم استلام)/i],
];

export function classifyEmail(subject: string, body: string): EmailKind {
  const text = `${subject}\n${body}`;
  return RULES.find(([, re]) => re.test(text))?.[0] ?? EmailKind.OTHER;
}

/** Folder whose company name appears in the sender, subject or body. */
export function linkFolder<T extends { company: string | null }>(folders: T[], from: string, subject: string, body: string): T | undefined {
  const hay = `${from} ${subject} ${body}`.toLowerCase();
  const compact = hay.replace(/[\s.-]/g, '');
  return folders.find((f) => {
    const c = (f.company ?? '').trim().toLowerCase();
    return c.length >= 3 && (hay.includes(c) || compact.includes(c.replace(/[\s.-]/g, '')));
  });
}

const REPLIES: Record<string, Partial<Record<EmailKind, string>>> = {
  fr: {
    INTERVIEW: 'Bonjour,\n\nMerci pour votre invitation. Je confirme ma disponibilité pour cet entretien.\n\nCordialement,\n{name}',
    DOCUMENTS: 'Bonjour,\n\nVeuillez trouver ci-joint les documents demandés.\n\nCordialement,\n{name}',
    REJECTION: 'Bonjour,\n\nMerci pour votre réponse. Pourriez-vous me dire ce qui m’aurait permis d’être retenu(e) ? Cela m’aiderait pour la suite.\n\nCordialement,\n{name}',
  },
  en: {
    INTERVIEW: 'Hello,\n\nThank you for the invitation. I confirm I am available for the interview.\n\nBest regards,\n{name}',
    DOCUMENTS: 'Hello,\n\nPlease find attached the documents you asked for.\n\nBest regards,\n{name}',
    REJECTION: 'Hello,\n\nThank you for letting me know. Could you share what would have made my application stronger?\n\nBest regards,\n{name}',
  },
  de: {
    INTERVIEW: 'Guten Tag,\n\nvielen Dank für die Einladung. Ich bestätige den Termin für das Gespräch.\n\nMit freundlichen Grüßen\n{name}',
    DOCUMENTS: 'Guten Tag,\n\nanbei sende ich Ihnen die gewünschten Unterlagen.\n\nMit freundlichen Grüßen\n{name}',
    REJECTION: 'Guten Tag,\n\nvielen Dank für Ihre Rückmeldung. Könnten Sie mir sagen, was meine Bewerbung stärker gemacht hätte?\n\nMit freundlichen Grüßen\n{name}',
  },
};

/** Draft reply the user copies into their own mailbox. We never send it. */
export function suggestReply(kind: EmailKind, locale: string, name: string): string | null {
  const t = (REPLIES[locale] ?? REPLIES.en)[kind];
  return t ? t.replace('{name}', name) : null;
}
