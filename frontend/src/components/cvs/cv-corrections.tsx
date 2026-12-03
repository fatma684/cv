'use client';

import { useState } from 'react';
import Link from 'next/link';
import { CvCorrections, CvData, CvMistake, MISTAKE_TARGET } from '@/lib/cv';
import { fill } from '@/lib/jobs';
import { useI18n } from '@/providers/i18n-provider';

const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2', 'Native'];
const FIELD = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900';

/** Patch applied to the CV data by an inline fix. */
function inlineFix(m: CvMistake, data: CvData, v: Record<string, string>): CvData | null {
  switch (m.id) {
    case 'no-link':
      return v.link?.trim() ? { ...data, personalInfo: { ...data.personalInfo, linkedin: v.link.trim() } } : null;
    case 'no-phone':
      return v.phone?.trim() ? { ...data, personalInfo: { ...data.personalInfo, phone: v.phone.trim() } } : null;
    case 'no-languages':
      return v.lang?.trim() ? { ...data, languages: [...data.languages, { name: v.lang.trim(), level: v.level || 'B2' }] } : null;
    case 'no-education':
      return v.degree?.trim() && v.school?.trim()
        ? { ...data, education: [...data.education, { degree: v.degree.trim(), institution: v.school.trim(), startDate: v.year?.trim() || '' }] }
        : null;
    default:
      return null;
  }
}

const INLINE = new Set(['no-link', 'no-phone', 'no-languages', 'no-education']);

/**
 * "Correction" panel: CV score and the numbered mistakes the backend found.
 * Simple ones are fixed in place (and saved); the others take you to the field to edit.
 */
export function CvCorrectionsPanel({
  cvId,
  data,
  corrections,
  error,
  onApply,
}: {
  cvId: string;
  data: CvData;
  corrections: CvCorrections | null;
  error: string;
  onApply: (next: CvData, note: string) => Promise<void>;
}) {
  const { t } = useI18n();
  const F = t.cvFix;
  const [open, setOpen] = useState<string | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  if (error) return <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{F.loadError}</p>;
  if (!corrections) return <div className="h-40 animate-pulse rounded-2xl bg-slate-100 dark:bg-slate-800" aria-busy />;

  const left = corrections.mistakes.length;
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setValues({ ...values, [k]: e.target.value });

  const showMe = (m: CvMistake) => {
    const id = MISTAKE_TARGET[m.id]?.(m);
    const el = id ? document.getElementById(id) : null;
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    (el as HTMLElement | null)?.focus({ preventScroll: true });
  };

  const save = async (m: CvMistake) => {
    const next = inlineFix(m, data, values);
    if (!next) return;
    setSaving(true);
    try {
      await onApply(next, `${F.fixed}: ${F.m[m.id].t}`);
      setOpen(null);
      setValues({});
    } finally {
      setSaving(false);
    }
  };

  return (
    <section aria-labelledby="cv-fix-title" className="space-y-4 card p-6">
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1">
          <h2 id="cv-fix-title" className="text-xl font-bold">{F.title}</h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">{F.intro}</p>
        </div>
        <div className="shrink-0 text-end">
          <div className="font-mono text-2xl font-semibold">{corrections.score}<span className="text-sm text-slate-500">/100</span></div>
          <div className="text-xs text-slate-600 dark:text-slate-400">{F.score}</div>
        </div>
      </div>

      <p role="status" className={`text-sm font-semibold ${left ? 'text-red-700 dark:text-red-300' : 'text-emerald-700 dark:text-emerald-300'}`}>
        {left === 0 ? F.ready : left === 1 ? F.leftOne : fill(F.left, left)}
      </p>

      <ol className="space-y-2">
        {corrections.mistakes.map((m, i) => {
          const key = `${m.id}-${m.index ?? ''}`;
          const isOpen = open === key;
          return (
            <li key={key} className="rounded-xl bg-red-50 p-3 dark:bg-red-950/30">
              <div className="flex flex-wrap items-center gap-3">
                <span aria-hidden className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-red-700 text-sm font-bold text-white">{i + 1}</span>
                <div className="min-w-0 flex-1 basis-48">
                  <div className="text-sm font-semibold">{fill(F.mistake, i + 1)}: {F.m[m.id].t}</div>
                  <div className="text-sm text-slate-700 dark:text-slate-300">{F.m[m.id].why}</div>
                </div>
                {INLINE.has(m.id) ? (
                  <button type="button" onClick={() => setOpen(isOpen ? null : key)} aria-expanded={isOpen} className="btn-primary min-h-[42px] px-4 py-0 text-sm">
                    {F.fix}
                  </button>
                ) : (
                  <span className="flex flex-wrap gap-2">
                    <button type="button" onClick={() => showMe(m)} className="btn-primary min-h-[42px] px-4 py-0 text-sm">{F.showMe}</button>
                    {m.id === 'no-numbers' || m.id === 'thin-experience' || m.id === 'short-summary' ? (
                      <Link href={`/assistant?targetType=CV&targetId=${cvId}`} className="btn-secondary min-h-[42px] px-3 py-0 text-sm">{F.askAi}</Link>
                    ) : null}
                  </span>
                )}
              </div>

              {isOpen && (
                <form
                  onSubmit={(e) => { e.preventDefault(); save(m); }}
                  className="mt-3 grid gap-2 sm:grid-cols-[1fr_auto] sm:items-end"
                >
                  {m.id === 'no-link' && (
                    <label className="text-sm font-medium">{F.linkLabel}<input autoFocus type="url" required placeholder="https://github.com/…" onChange={set('link')} className={`mt-1 ${FIELD}`} /></label>
                  )}
                  {m.id === 'no-phone' && (
                    <label className="text-sm font-medium">{F.phoneLabel}<input autoFocus type="tel" required autoComplete="tel" onChange={set('phone')} className={`mt-1 ${FIELD}`} /></label>
                  )}
                  {m.id === 'no-languages' && (
                    <div className="grid gap-2 sm:grid-cols-[1fr_8rem]">
                      <label className="text-sm font-medium">{F.langName}<input autoFocus required placeholder="English" onChange={set('lang')} className={`mt-1 ${FIELD}`} /></label>
                      <label className="text-sm font-medium">{F.langLevel}<select defaultValue="B2" onChange={set('level')} className={`mt-1 ${FIELD}`}>{LEVELS.map((l) => <option key={l}>{l}</option>)}</select></label>
                    </div>
                  )}
                  {m.id === 'no-education' && (
                    <div className="grid gap-2 sm:grid-cols-3">
                      <label className="text-sm font-medium">{F.degree}<input autoFocus required onChange={set('degree')} className={`mt-1 ${FIELD}`} /></label>
                      <label className="text-sm font-medium">{F.institution}<input required onChange={set('school')} className={`mt-1 ${FIELD}`} /></label>
                      <label className="text-sm font-medium">{F.year}<input inputMode="numeric" onChange={set('year')} className={`mt-1 ${FIELD}`} /></label>
                    </div>
                  )}
                  <span className="flex gap-2">
                    <button type="submit" disabled={saving} className="btn-primary min-h-[40px] px-4 py-0 text-sm">{saving ? F.saving : F.save}</button>
                    <button type="button" onClick={() => setOpen(null)} className="btn-secondary min-h-[40px] px-3 py-0 text-sm">{F.cancel}</button>
                  </span>
                </form>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
