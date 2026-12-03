'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { PageHeader } from '@/components/layout/page-header';
import { ApiError, apiFetch } from '@/lib/api-client';
import { useI18n } from '@/providers/i18n-provider';

type Mode = 'SUGGEST' | 'PREPARE' | 'AUTO_PREPARE';
interface Settings { active: boolean; mode: Mode; minScore: number; maxPerDay: number; neverCompanies: string[] }
interface Item {
  id: string;
  status: 'WAITING' | 'STOPPED' | 'APPROVED' | 'SKIPPED';
  reason: string | null;
  folderId: string | null;
  score: number;
  offer: { title: string; company: string | null; city: string | null; url: string };
  missingDocuments: string[];
}

export default function AutopilotPage() {
  const { t } = useI18n();
  const A = t.autopilot;
  const [settings, setSettings] = useState<Settings | null>(null);
  const [never, setNever] = useState('');
  const [items, setItems] = useState<Item[]>([]);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState('');

  const loadQueue = () => apiFetch<Item[]>('/autopilot/queue').then(setItems).catch(() => {});

  useEffect(() => {
    apiFetch<Settings>('/autopilot/settings')
      .then((s) => {
        setSettings(s);
        setNever(s.neverCompanies.join(', '));
      })
      .catch((e) => setMsg(e.message));
    void loadQueue();
  }, []);

  const save = async (patch: Partial<Settings>) => {
    if (!settings) return;
    const next = { ...settings, ...patch };
    setSettings(next);
    setMsg('');
    try {
      await apiFetch('/autopilot/settings', {
        method: 'PUT',
        body: JSON.stringify({ ...next, neverCompanies: never.split(',').map((c) => c.trim()).filter(Boolean) }),
      });
      setMsg(A.saved);
      void loadQueue();
    } catch (e) {
      setMsg(e instanceof ApiError ? e.message : String(e));
    }
  };

  const decide = async (id: string, action: 'approve' | 'skip') => {
    setBusy(id);
    try {
      await apiFetch(`/autopilot/items/${id}/${action}`, { method: 'POST' });
      await loadQueue();
    } catch (e) {
      setMsg(e instanceof ApiError ? e.message : String(e));
    } finally {
      setBusy('');
    }
  };

  if (!settings) return <p className="text-sm text-slate-500">{msg || t.common.loading}</p>;

  const open = items.filter((i) => i.status === 'WAITING' || i.status === 'STOPPED');
  const done = items.filter((i) => i.status === 'APPROVED' || i.status === 'SKIPPED');

  return (
    <div className="flex flex-col gap-[22px]">
      <PageHeader title={A.title} subtitle={A.subtitle}>
        <span id="ap-on" className="font-semibold">{settings.active ? A.on : A.off}</span>
        <button
          type="button"
          role="switch"
          aria-checked={settings.active}
          aria-labelledby="ap-on"
          onClick={() => save({ active: !settings.active })}
          className={`relative h-8 w-14 shrink-0 rounded-full transition-colors ${settings.active ? 'bg-brand-600' : 'bg-slate-400'}`}
        >
          <span className={`absolute top-1 h-6 w-6 rounded-full bg-white transition-all ${settings.active ? 'start-7' : 'start-1'}`} />
        </button>
      </PageHeader>

      <fieldset className="card flex flex-col gap-3 p-[18px]">
        <legend className="sr-only">{A.modeTitle}</legend>
        <h2 className="text-[17px] font-semibold" aria-hidden>{A.modeTitle}</h2>
        <div className="grid gap-2.5 sm:grid-cols-3">
          {(['SUGGEST', 'PREPARE', 'AUTO_PREPARE'] as const).map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={settings.mode === m}
              onClick={() => save({ mode: m })}
              className={`flex flex-col gap-1 rounded-xl border p-3.5 text-start ${settings.mode === m ? 'border-2 border-brand-600 bg-brand-50 dark:bg-brand-900/30' : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-slate-800'}`}
            >
              <strong>{A.modes[m].title}</strong>
              <span className="text-sm text-slate-600 dark:text-slate-400">{A.modes[m].text}</span>
            </button>
          ))}
        </div>
      </fieldset>

      {msg && <p role="status" className="text-sm text-slate-600 dark:text-slate-400">{msg}</p>}

      <div className="flex flex-wrap items-start gap-5">
        <section aria-labelledby="q" className="flex min-w-0 flex-[3_1_420px] flex-col gap-3">
          <h2 id="q" className="text-[17px] font-semibold">{A.waiting.replace('{n}', String(open.length))}</h2>
          {open.length === 0 && <p className="card p-5 text-sm text-slate-600 dark:text-slate-400">{A.empty}</p>}
          {open.map((i) => (
            <article key={i.id} className="card flex flex-col gap-2.5 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <strong>{i.offer.title}{i.offer.company ? ` · ${i.offer.company}` : ''}</strong>
                <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${i.status === 'STOPPED' ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'}`}>
                  {i.status === 'STOPPED' ? A.stopped.replace('{list}', i.missingDocuments.join(', ')) : A.ready}
                </span>
              </div>
              <span className="text-sm text-slate-600 dark:text-slate-400"><span className="font-mono">{i.score}</span> · {i.offer.city ?? ''}</span>
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn-primary" disabled={busy === i.id} onClick={() => decide(i.id, 'approve')}>{A.approve}</button>
                <button type="button" className="btn-secondary" disabled={busy === i.id} onClick={() => decide(i.id, 'skip')}>{A.skip}</button>
              </div>
            </article>
          ))}
          {done.length > 0 && (
            <>
              <h2 className="mt-3 text-[17px] font-semibold">{A.history}</h2>
              <ul className="card divide-y divide-slate-100 dark:divide-slate-800">
                {done.map((i) => (
                  <li key={i.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
                    <span>{i.offer.title}{i.offer.company ? ` · ${i.offer.company}` : ''}</span>
                    {i.status === 'APPROVED' && i.folderId
                      ? <Link href={`/applications/${i.folderId}`} className="font-semibold text-brand-700 hover:underline dark:text-brand-200">{A.openFolder} →</Link>
                      : <span className="text-slate-500">{A.skipped}</span>}
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>

        <form
          aria-labelledby="r"
          className="card flex min-w-0 flex-[2_1_300px] flex-col gap-3.5 p-[18px]"
          onSubmit={(e) => {
            e.preventDefault();
            void save({});
          }}
        >
          <h2 id="r" className="text-[17px] font-semibold">{A.rules}</h2>
          <label className="label">
            {A.minScore}
            <input type="number" min={40} max={100} value={settings.minScore} onChange={(e) => setSettings({ ...settings, minScore: Number(e.target.value) })} className="field mt-1.5" />
          </label>
          <label className="label">
            {A.maxPerDay}
            <input type="number" min={1} max={20} value={settings.maxPerDay} onChange={(e) => setSettings({ ...settings, maxPerDay: Number(e.target.value) })} className="field mt-1.5" />
          </label>
          <label className="label">
            {A.never}
            <input value={never} onChange={(e) => setNever(e.target.value)} placeholder={A.neverHint} className="field mt-1.5" />
          </label>
          <p className="text-sm text-slate-600 dark:text-slate-400">{A.safety}</p>
          <button type="submit" className="btn-primary self-start">{A.save}</button>
        </form>
      </div>
    </div>
  );
}
