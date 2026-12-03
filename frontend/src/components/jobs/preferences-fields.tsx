'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Check } from 'lucide-react';
import { apiFetch } from '@/lib/api-client';
import { JobPreferences, OPPORTUNITY_TYPES, splitList } from '@/lib/jobs';
import { useI18n } from '@/providers/i18n-provider';

export interface PreferencesDraft {
  opportunityTypes: JobPreferences['opportunityTypes'];
  countryCode: string;
  citiesText: string;
  professionalField: string;
  keywordsText: string;
  remoteOk: boolean;
  minScore: number;
  cvId: string;
  alertChannel: JobPreferences['alertChannel'];
  alertFrequency: JobPreferences['alertFrequency'];
  telegramChatId: string;
  aiConsent: boolean;
}

export const emptyDraft: PreferencesDraft = {
  opportunityTypes: ['AUSBILDUNG'],
  countryCode: 'DE',
  citiesText: '',
  professionalField: '',
  keywordsText: '',
  remoteOk: false,
  minScore: 60,
  cvId: '',
  alertChannel: 'EMAIL',
  alertFrequency: 'DAILY',
  telegramChatId: '',
  aiConsent: false,
};

export const draftFrom = (p: JobPreferences | null): PreferencesDraft =>
  p
    ? {
        opportunityTypes: p.opportunityTypes,
        countryCode: p.countryCode,
        citiesText: p.cities.join(', '),
        professionalField: p.professionalField,
        keywordsText: p.keywords.join(', '),
        remoteOk: p.remoteOk,
        minScore: p.minScore,
        cvId: p.cvId ?? '',
        alertChannel: p.alertChannel,
        alertFrequency: p.alertFrequency,
        telegramChatId: p.telegramChatId ?? '',
        aiConsent: p.aiConsent,
      }
    : emptyDraft;

export const toPayload = (d: PreferencesDraft) => ({
  opportunityTypes: d.opportunityTypes,
  countryCode: d.countryCode,
  cities: splitList(d.citiesText),
  professionalField: d.professionalField.trim(),
  keywords: splitList(d.keywordsText),
  remoteOk: d.remoteOk,
  minScore: d.minScore,
  cvId: d.cvId || undefined,
  alertChannel: d.alertChannel,
  alertFrequency: d.alertFrequency,
  telegramChatId: d.alertChannel === 'TELEGRAM' ? d.telegramChatId.trim() : undefined,
  aiConsent: d.aiConsent,
});

type Props = { draft: PreferencesDraft; set: (patch: Partial<PreferencesDraft>) => void };

export function TypePicker({ draft, set }: Props) {
  const { t } = useI18n();
  const toggle = (type: (typeof OPPORTUNITY_TYPES)[number]) => {
    const has = draft.opportunityTypes.includes(type);
    set({ opportunityTypes: has ? draft.opportunityTypes.filter((x) => x !== type) : [...draft.opportunityTypes, type] });
  };
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      {OPPORTUNITY_TYPES.map((type) => {
        const on = draft.opportunityTypes.includes(type);
        return (
          <button
            key={type}
            type="button"
            aria-pressed={on}
            onClick={() => toggle(type)}
            className={`relative flex min-h-[112px] flex-col gap-1.5 rounded-2xl border-2 p-5 text-start transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-600 ${
              on
                ? 'border-brand-600 bg-brand-50 dark:bg-brand-900/40'
                : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900'
            }`}
          >
            {on && <Check className="absolute end-4 top-4 h-5 w-5 text-brand-600" aria-hidden />}
            <strong className="text-base">{t.onboarding.types[type].label}</strong>
            <span className="text-sm text-slate-600 dark:text-slate-400">{t.onboarding.types[type].desc}</span>
          </button>
        );
      })}
    </div>
  );
}

interface Country {
  code: string;
  nameFr: string;
  nameEn: string;
  nameDe: string;
  nameAr: string;
}

export function PlaceFields({ draft, set }: Props) {
  const { t, locale } = useI18n();
  const [countries, setCountries] = useState<Country[]>([]);
  useEffect(() => {
    apiFetch<{ countries: Country[] }>('/applications/references')
      .then((r) => setCountries(r.countries))
      .catch(() => {});
  }, []);
  const nameKey = ({ fr: 'nameFr', en: 'nameEn', de: 'nameDe', ar: 'nameAr' } as const)[locale];
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="pref-country" className="label">{t.onboarding.country}</label>
          <select id="pref-country" className="field" value={draft.countryCode} onChange={(e) => set({ countryCode: e.target.value })}>
            {countries.length === 0 && <option value={draft.countryCode}>{draft.countryCode}</option>}
            {countries.map((c) => (
              <option key={c.code} value={c.code}>{c[nameKey]}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="pref-cities" className="label">{t.onboarding.cities}</label>
          <input id="pref-cities" className="field" value={draft.citiesText} placeholder="Stuttgart, München" onChange={(e) => set({ citiesText: e.target.value })} aria-describedby="pref-cities-hint" />
          <p id="pref-cities-hint" className="mt-1 text-xs text-slate-500">{t.onboarding.citiesHint}</p>
        </div>
      </div>
      {draft.countryCode !== 'DE' && (
        <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-900/30 dark:text-amber-100">{t.onboarding.countryNote}</p>
      )}
      <label className="flex min-h-[44px] items-center gap-3 text-sm">
        <input type="checkbox" className="h-5 w-5 accent-brand-600" checked={draft.remoteOk} onChange={(e) => set({ remoteOk: e.target.checked })} />
        {t.onboarding.remote}
      </label>
    </div>
  );
}

export function FieldFields({ draft, set }: Props) {
  const { t } = useI18n();
  return (
    <div className="space-y-4">
      <div>
        <label htmlFor="pref-field" className="label">{t.onboarding.field}</label>
        <input id="pref-field" className="field" required value={draft.professionalField} placeholder={t.onboarding.fieldHint} onChange={(e) => set({ professionalField: e.target.value })} />
      </div>
      <div>
        <label htmlFor="pref-keywords" className="label">{t.onboarding.keywords}</label>
        <input id="pref-keywords" className="field" value={draft.keywordsText} placeholder="Mechatroniker, Elektroniker" onChange={(e) => set({ keywordsText: e.target.value })} aria-describedby="pref-keywords-hint" />
        <p id="pref-keywords-hint" className="mt-1 text-xs text-slate-500">{t.onboarding.keywordsHint}</p>
      </div>
    </div>
  );
}

export function CvAndAlertFields({ draft, set }: Props) {
  const { t } = useI18n();
  const [cvs, setCvs] = useState<Array<{ id: string; title: string }> | null>(null);
  useEffect(() => {
    apiFetch<Array<{ id: string; title: string }>>('/cvs')
      .then(setCvs)
      .catch(() => setCvs([]));
  }, []);
  const radio = (name: string, value: string, current: string, label: string, onPick: () => void) => (
    <label className="flex min-h-[44px] items-center gap-2 text-sm">
      <input type="radio" name={name} className="h-4 w-4 accent-brand-600" checked={current === value} onChange={onPick} />
      {label}
    </label>
  );
  return (
    <div className="space-y-5">
      <div>
        <label htmlFor="pref-cv" className="label">{t.onboarding.cv}</label>
        {cvs && cvs.length === 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-slate-300 p-4 text-sm dark:border-slate-700">
            <span>{t.onboarding.cvNone}</span>
            <Link href="/cvs" className="btn-secondary">{t.onboarding.createCv}</Link>
          </div>
        ) : (
          <select id="pref-cv" className="field" value={draft.cvId} onChange={(e) => set({ cvId: e.target.value })}>
            <option value="">—</option>
            {(cvs ?? []).map((cv) => (
              <option key={cv.id} value={cv.id}>{cv.title}</option>
            ))}
          </select>
        )}
      </div>
      <fieldset className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
        <legend className="px-1 text-sm font-semibold">{t.onboarding.alerts}</legend>
        <div className="flex flex-wrap gap-x-6">
          {radio('alert-channel', 'EMAIL', draft.alertChannel, t.onboarding.email, () => set({ alertChannel: 'EMAIL' }))}
          {radio('alert-channel', 'TELEGRAM', draft.alertChannel, t.onboarding.telegram, () => set({ alertChannel: 'TELEGRAM' }))}
          {radio('alert-channel', 'NONE', draft.alertChannel, t.onboarding.none, () => set({ alertChannel: 'NONE' }))}
        </div>
        {draft.alertChannel !== 'NONE' && (
          <div className="flex flex-wrap gap-x-6 border-t border-slate-100 pt-2 dark:border-slate-800">
            {radio('alert-freq', 'DAILY', draft.alertFrequency, t.onboarding.daily, () => set({ alertFrequency: 'DAILY' }))}
            {radio('alert-freq', 'WEEKLY', draft.alertFrequency, t.onboarding.weekly, () => set({ alertFrequency: 'WEEKLY' }))}
          </div>
        )}
        {draft.alertChannel === 'TELEGRAM' && (
          <div className="mt-3">
            <label htmlFor="pref-tg" className="label">{t.onboarding.telegramId}</label>
            <input id="pref-tg" className="field" inputMode="numeric" value={draft.telegramChatId} onChange={(e) => set({ telegramChatId: e.target.value })} aria-describedby="pref-tg-hint" />
            <p id="pref-tg-hint" className="mt-1 text-xs text-slate-500">{t.onboarding.telegramHint}</p>
          </div>
        )}
      </fieldset>
    </div>
  );
}

export function ConsentBox({ draft, set }: Props) {
  const { t } = useI18n();
  return (
    <label className="flex items-start gap-3 rounded-xl bg-slate-100 p-4 text-sm leading-relaxed dark:bg-slate-800">
      <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-brand-600" checked={draft.aiConsent} onChange={(e) => set({ aiConsent: e.target.checked })} />
      <span>{t.onboarding.consent}</span>
    </label>
  );
}
