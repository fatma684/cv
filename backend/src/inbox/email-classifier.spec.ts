import { EmailKind } from '@prisma/client';
import { classifyEmail, linkFolder, suggestReply } from './email-classifier';

describe('email classifier', () => {
  it('recognises the four recruiter replies in French, English and German', () => {
    expect(classifyEmail('Invitation à un entretien', 'Nous souhaitons vous rencontrer jeudi.')).toBe(EmailKind.INTERVIEW);
    expect(classifyEmail('Pièces complémentaires', 'Merci de nous transmettre votre relevé de notes.')).toBe(EmailKind.DOCUMENTS);
    expect(classifyEmail('Accusé de réception', 'Nous avons bien reçu votre candidature.')).toBe(EmailKind.RECEIVED);
    expect(classifyEmail('Your application', 'Unfortunately you have not been selected.')).toBe(EmailKind.REJECTION);
    expect(classifyEmail('Ihre Bewerbung', 'Leider müssen wir Ihnen eine Absage erteilen.')).toBe(EmailKind.REJECTION);
    expect(classifyEmail('Newsletter', 'Our latest products')).toBe(EmailKind.OTHER);
  });

  it('prefers rejection over received when both appear', () => {
    expect(classifyEmail('Suite à votre candidature', 'Nous avons bien reçu votre candidature mais avons retenu un autre profil.')).toBe(EmailKind.REJECTION);
  });

  it('links the email to the folder of the company that wrote', () => {
    const folders = [{ id: 'f1', company: 'Medina Soft' }, { id: 'f2', company: 'Atlas Logistics' }];
    expect(linkFolder(folders, 'rh@atlas-logistics.example', 'Entretien', '')?.id).toBe('f2');
    expect(linkFolder(folders, 'jobs@medinasoft.example', 'Pièces', '')?.id).toBe('f1');
    expect(linkFolder(folders, 'x@y.example', 'Hello', '')).toBeUndefined();
  });

  it('drafts replies only where one makes sense', () => {
    expect(suggestReply(EmailKind.INTERVIEW, 'fr', 'Amina')).toContain('Amina');
    expect(suggestReply(EmailKind.RECEIVED, 'fr', 'Amina')).toBeNull();
  });
});
