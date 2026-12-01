import { resolveChecklistTemplate } from './checklist-templates';

describe('Checklist Templates', () => {
  it('generates the 11 required items for Germany -> Ausbildung', () => {
    const tpl = resolveChecklistTemplate('DE', 'AUSBILDUNG');
    const titles = tpl.items.map((i) => i.title);
    expect(titles).toEqual([
      'Lebenslauf',
      'Motivationsschreiben',
      'Passeport valide',
      'Goethe B2',
      'Diplômes',
      'Traductions',
      'Ausbildungsvertrag',
      'Justificatif de financement',
      'Assurance maladie',
      'Photo biométrique',
      'Formulaire de visa',
    ]);
  });

  it('provides fallback checklist for other country/training combinations', () => {
    const tpl = resolveChecklistTemplate('CA', 'WORK_VISA');
    expect(tpl.items.length).toBeGreaterThanOrEqual(6);
    expect(tpl.title).toContain('CA');
  });
});
