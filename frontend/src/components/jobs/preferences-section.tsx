'use client';

import { useEffect, useState } from 'react';
import { ApiError, apiFetch } from '@/lib/api-client';
import { JobPreferences } from '@/lib/jobs';
import { useI18n } from '@/providers/i18n-provider';
import {
  CvAndAlertFields,
  FieldFields,
  PlaceFields,
  PreferencesDraft,
  TypePicker,
  draftFrom,
  toPayload,
} from './preferences-fields';

/** Profile page: edit job preferences, consent and data deletion. */
export function PreferencesSection() {
  const { t } = useI18n();
  const [draft, setDraft] = useState<PreferencesDraft | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const set = (patch: Partial<PreferencesDraft>) => setDraft((d) => (d ? { ...d, ...patch } : d));

  useEffect(() => {
    apiFetch<{ preferences: JobPreferences | null }>('/jobs/preferences')
      .then((r) => setDraft(draftFrom(r.preferences)))
      .catch(() => {});
  }, []);

  if (!draft) return null;

  const save = async (next: PreferencesDraft) => {
    setSaving(true);
    setMsg(null);
    try {
      await apiFetch('/jobs/preferences', { method: 'PUT', body: JSON.stringify(toPayload(next)) });
      setMsg({ ok: true, text: t.jobs.savedOk });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof ApiError ? e.message : String(e) });
    } finally {
      setSaving(false);
    }
  };

  const toggleConsent = () => {
    const next = { ...draft, aiConsent: !draft.aiConsent };
    setDraft(next);
    if (next.professionalField.trim().length >= 2) void save(next);
  };

  const deleteMatches = async () => {
    if (!window.confirm(t.jobs.deleteConfirm)) return;
    await apiFetch('/jobs/matches', { method: 'DELETE' });
    setMsg({ ok: true, text: t.jobs.deleted });
  };

  return (
    <>
      <form
        className="card space-y-6 p-6"
        onSubmit={(e) => {
          e.preventDefault();
          void save(draft);
        }}
      >
        <div>
          <h2 className="text-lg font-semibold">{t.jobs.preferencesTitle}</h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{t.jobs.preferencesHint}</p>
        </div>
        <TypePicker draft={draft} set={set} />
        <PlaceFields draft={draft} set={set} />
        <FieldFields draft={draft} set={set} />
        <CvAndAlertFields draft={draft} set={set} />
        {msg && (
          <p role="status" className={`rounded-xl p-3 text-sm ${msg.ok ? 'bg-emerald-50 text-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-100' : 'bg-red-50 text-red-800 dark:bg-red-950/40 dark:text-red-200'}`}>
            {msg.text}
          </p>
        )}
        <button type="submit" className="btn-primary" disabled={saving}>{t.common.save}</button>
      </form>

      <section className="card space-y-4 p-6">
        <h2 className="text-lg font-semibold">{t.jobs.privacyTitle}</h2>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <span id="consent-label" className="flex-1 basis-64 text-[15px]">{t.jobs.consentLabel}</span>
          <button
            type="button"
            role="switch"
            aria-checked={draft.aiConsent}
            aria-labelledby="consent-label"
            onClick={toggleConsent}
            disabled={saving}
            className={`relative h-8 w-14 shrink-0 rounded-full transition-colors ${draft.aiConsent ? 'bg-emerald-700' : 'bg-slate-400'}`}
          >
            <span className={`absolute top-1 h-6 w-6 rounded-full bg-white transition-all ${draft.aiConsent ? 'start-7' : 'start-1'}`} />
          </button>
        </div>
        {!draft.aiConsent && (
          <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-900/30 dark:text-amber-100">{t.jobs.consentOff}</p>
        )}
        <button type="button" onClick={deleteMatches} className="btn-secondary border-red-300 text-red-700 dark:border-red-800 dark:text-red-300">
          {t.jobs.deleteMatches}
        </button>
      </section>
    </>
  );
}
