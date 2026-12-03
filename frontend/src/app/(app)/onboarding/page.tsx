'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Sparkles } from 'lucide-react';
import {
  ConsentBox,
  CvAndAlertFields,
  FieldFields,
  PlaceFields,
  PreferencesDraft,
  TypePicker,
  draftFrom,
  emptyDraft,
  toPayload,
} from '@/components/jobs/preferences-fields';
import { ApiError, apiFetch } from '@/lib/api-client';
import { JobPreferences, fill } from '@/lib/jobs';
import { useI18n } from '@/providers/i18n-provider';

export default function OnboardingPage() {
  const { t } = useI18n();
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [draft, setDraft] = useState<PreferencesDraft>(emptyDraft);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const set = (patch: Partial<PreferencesDraft>) => setDraft((d) => ({ ...d, ...patch }));

  useEffect(() => {
    apiFetch<{ preferences: JobPreferences | null }>('/jobs/preferences')
      .then((r) => r.preferences && setDraft(draftFrom(r.preferences)))
      .catch(() => {});
  }, []);

  const validate = (): string => {
    if (step === 1 && draft.opportunityTypes.length === 0) return t.onboarding.pickOne;
    if (step === 3 && draft.professionalField.trim().length < 2) return t.onboarding.fieldRequired;
    if (step === 4 && !draft.aiConsent) return t.onboarding.consentRequired;
    return '';
  };

  const next = async () => {
    const problem = validate();
    setError(problem);
    if (problem) return;
    if (step < 4) return setStep(step + 1);
    setSaving(true);
    try {
      await apiFetch('/jobs/preferences', { method: 'PUT', body: JSON.stringify(toPayload(draft)) });
      router.push('/jobs');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : String(err));
      setSaving(false);
    }
  };

  const titles = [t.onboarding.q1Title, t.onboarding.q2Title, t.onboarding.q3Title, t.onboarding.q4Title];

  return (
    <div className="min-h-screen bg-[var(--surface)] px-4 py-10">
      <div className="mx-auto flex max-w-2xl flex-col gap-6">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2 font-display text-lg font-bold">
            <Sparkles className="h-5 w-5 text-brand-600" aria-hidden /> {t.appName}
          </span>
          <span className="text-sm text-slate-600 dark:text-slate-400">{fill(t.onboarding.stepOf, step)}</span>
        </div>

        <div className="grid grid-cols-4 gap-2" aria-hidden>
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className={`h-1.5 rounded-full transition-colors ${n <= step ? 'bg-brand-600' : 'bg-slate-200 dark:bg-slate-800'}`} />
          ))}
        </div>

        <form
          className="card flex flex-col gap-6 p-6 sm:p-8"
          onSubmit={(e) => {
            e.preventDefault();
            void next();
          }}
        >
          <div className="space-y-2">
            <h1 className="text-2xl sm:text-[32px]">{titles[step - 1]}</h1>
            {step === 1 && <p className="text-slate-600 dark:text-slate-400">{t.onboarding.q1Sub}</p>}
          </div>

          {step === 1 && <TypePicker draft={draft} set={set} />}
          {step === 2 && <PlaceFields draft={draft} set={set} />}
          {step === 3 && <FieldFields draft={draft} set={set} />}
          {step === 4 && (
            <>
              <CvAndAlertFields draft={draft} set={set} />
              <ConsentBox draft={draft} set={set} />
            </>
          )}

          {error && (
            <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950/40 dark:text-red-200">
              {error}
            </p>
          )}

          <div className="flex items-center justify-between gap-3 border-t border-slate-200 pt-5 dark:border-slate-800">
            {step > 1 ? (
              <button type="button" className="btn-secondary" onClick={() => { setError(''); setStep(step - 1); }}>
                {t.onboarding.back}
              </button>
            ) : (
              <Link href="/dashboard" className="text-sm font-medium text-slate-600 underline-offset-4 hover:underline dark:text-slate-400">
                {t.onboarding.skip}
              </Link>
            )}
            <button type="submit" className="btn-primary" disabled={saving}>
              {saving ? t.onboarding.saving : step < 4 ? t.onboarding.continue : `${t.onboarding.finish} →`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
