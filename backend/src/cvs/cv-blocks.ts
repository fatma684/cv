import { cvLabels } from '../common/documents/document-labels';
import { CvContentData } from './cv.types';

export type CvBlockKind = 'name' | 'contact' | 'divider' | 'heading' | 'itemTitle' | 'meta' | 'body' | 'gap';
export interface CvBlock {
  kind: CvBlockKind;
  text: string;
}

/**
 * The CV as an ordered list of typed blocks, in the CV's language.
 * PDF and DOCX renderers both draw this list, so the two exports always contain the same content.
 */
export function cvBlocks(title: string, data: CvContentData, languageCode: string): CvBlock[] {
  const L = cvLabels(languageCode);
  const info = data.personalInfo ?? { fullName: title, email: '' };
  const out: CvBlock[] = [{ kind: 'name', text: info.fullName || title }];
  const contact = [info.email, info.phone, info.location, info.linkedin, info.portfolio].filter(Boolean).join('  •  ');
  if (contact) out.push({ kind: 'contact', text: contact });
  out.push({ kind: 'divider', text: '' });

  const section = (heading: string, blocks: CvBlock[]) => {
    if (blocks.length) out.push({ kind: 'heading', text: heading }, ...blocks, { kind: 'gap', text: '' });
  };
  const range = (start?: string, end?: string, current?: boolean) =>
    [start, end || (current ? L.present : '')].filter(Boolean).join(' – ');

  section(L.summary, data.summary ? [{ kind: 'body', text: data.summary }] : []);
  section(
    L.experience,
    (data.experiences ?? []).flatMap((e) => [
      { kind: 'itemTitle' as const, text: [e.title, e.company].filter(Boolean).join(' — ') },
      ...(range(e.startDate, e.endDate, e.current) || e.location
        ? [{ kind: 'meta' as const, text: [range(e.startDate, e.endDate, e.current), e.location].filter(Boolean).join(' · ') }]
        : []),
      ...(e.description ? [{ kind: 'body' as const, text: e.description }] : []),
    ]),
  );
  section(
    L.education,
    (data.education ?? []).flatMap((e) => [
      { kind: 'itemTitle' as const, text: [e.degree, e.institution].filter(Boolean).join(' — ') },
      ...(range(e.startDate, e.endDate) ? [{ kind: 'meta' as const, text: range(e.startDate, e.endDate) }] : []),
      ...(e.details ? [{ kind: 'body' as const, text: e.details }] : []),
    ]),
  );
  section(L.skills, data.skills?.length ? [{ kind: 'body', text: data.skills.join('  •  ') }] : []);
  section(
    L.languages,
    data.languages?.length ? [{ kind: 'body', text: data.languages.map((l) => `${l.name} (${l.level})`).join('  •  ') }] : [],
  );
  section(L.certifications, (data.certifications ?? []).map((c) => ({ kind: 'body' as const, text: `• ${c}` })));
  return out;
}
