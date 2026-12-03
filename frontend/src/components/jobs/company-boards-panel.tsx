'use client';

import { useCallback, useEffect, useState } from 'react';
import { ApiError, apiFetch } from '@/lib/api-client';
import { fill } from '@/lib/jobs';
import { useI18n } from '@/providers/i18n-provider';

type Provider = 'GREENHOUSE' | 'LEVER' | 'ASHBY';
const PROVIDERS: Provider[] = ['GREENHOUSE', 'LEVER', 'ASHBY'];

interface Board {
  id: string;
  provider: Provider;
  slug: string;
  name: string;
  active: boolean;
  lastScanAt: string | null;
  lastStatus: string | null;
  lastCount: number | null;
}

/** Admin: manage the company career pages watched by W5. */
export function CompanyBoardsPanel({ onScanned }: { onScanned?: () => void }) {
  const { t, locale } = useI18n();
  const A = t.automation;
  const [boards, setBoards] = useState<Board[] | null>(null);
  const [form, setForm] = useState({ provider: 'GREENHOUSE' as Provider, slug: '', name: '' });
  const [busy, setBusy] = useState<'' | 'add' | 'scan'>('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(() => apiFetch<Board[]>('/jobs/admin/company-boards').then(setBoards), []);
  useEffect(() => {
    load().catch((e) => setError(e.message));
  }, [load]);

  const run = async (kind: 'add' | 'scan', fn: () => Promise<void>) => {
    setBusy(kind);
    setError('');
    setNotice('');
    try {
      await fn();
      await load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : String(e));
    } finally {
      setBusy('');
    }
  };

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    run('add', async () => {
      await apiFetch('/jobs/admin/company-boards', { method: 'POST', body: JSON.stringify(form) });
      setForm({ ...form, slug: '', name: '' });
    });
  };

  const scan = () =>
    run('scan', async () => {
      const r = await apiFetch<{ upserted: number }>('/jobs/admin/company-boards/scan', { method: 'POST' });
      setNotice(fill(A.scanResult, r.upserted));
      onScanned?.();
    });

  const toggle = (b: Board) =>
    apiFetch(`/jobs/admin/company-boards/${b.id}`, { method: 'PATCH', body: JSON.stringify({ active: !b.active }) })
      .then(load)
      .catch((e) => setError(e.message));

  const remove = (b: Board) => {
    if (!window.confirm(A.removeConfirm)) return;
    apiFetch(`/jobs/admin/company-boards/${b.id}`, { method: 'DELETE' })
      .then(load)
      .catch((e) => setError(e.message));
  };

  return (
    <section className="card space-y-4 p-5" aria-labelledby="boards-title">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="boards-title" className="font-semibold">{A.boardsTitle}</h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">{A.boardsText}</p>
        </div>
        <button type="button" className="btn-secondary" onClick={scan} disabled={!!busy || !boards?.some((b) => b.active)}>
          {busy === 'scan' ? A.scanning : A.scanNow}
        </button>
      </div>

      <form onSubmit={add} className="grid gap-3 sm:grid-cols-[10rem_1fr_1fr_auto] sm:items-end">
        <label className="block">
          <span className="label">{A.provider}</span>
          <select className="field" value={form.provider} onChange={(e) => setForm({ ...form, provider: e.target.value as Provider })}>
            {PROVIDERS.map((p) => <option key={p} value={p}>{p[0] + p.slice(1).toLowerCase()}</option>)}
          </select>
        </label>
        <label className="block">
          <span className="label">{A.slug}</span>
          <input className="field" required pattern="[a-zA-Z0-9][a-zA-Z0-9._\-]{0,79}" value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} aria-describedby="slug-hint" />
        </label>
        <label className="block">
          <span className="label">{A.company}</span>
          <input className="field" required minLength={2} maxLength={120} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </label>
        <button type="submit" className="btn-primary" disabled={!!busy}>{busy === 'add' ? A.adding : A.add}</button>
      </form>
      <p id="slug-hint" className="text-xs text-slate-500 dark:text-slate-400">{A.slugHint}</p>

      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950/40 dark:text-red-200">{error}</p>}
      {notice && <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900 dark:bg-emerald-900/30 dark:text-emerald-100">{notice}</p>}

      {boards === null ? (
        <div className="h-20 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" aria-busy />
      ) : boards.length === 0 ? (
        <p className="text-sm text-slate-600 dark:text-slate-400">{A.noBoards}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="text-xs uppercase text-slate-600 dark:text-slate-400">
              <tr>
                <th scope="col" className="px-3 py-2 text-start">{A.company}</th>
                <th scope="col" className="px-3 py-2 text-start">{A.provider}</th>
                <th scope="col" className="px-3 py-2 text-start">{A.lastScan}</th>
                <th scope="col" className="px-3 py-2 text-start">{A.postings}</th>
                <th scope="col" className="px-3 py-2 text-start">{A.active}</th>
                <th scope="col" className="px-3 py-2"><span className="sr-only">{A.remove}</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {boards.map((b) => (
                <tr key={b.id}>
                  <td className="px-3 py-2.5 font-medium">{b.name} <span className="text-slate-500">/{b.slug}</span></td>
                  <td className="px-3 py-2.5">{b.provider}</td>
                  <td className="px-3 py-2.5 text-slate-600 dark:text-slate-400">
                    {b.lastScanAt ? new Date(b.lastScanAt).toLocaleString(locale) : A.never}
                    {b.lastStatus === 'FAILED' && <span className="ms-2 rounded-full bg-red-100 px-2 py-0.5 text-xs font-bold text-red-900 dark:bg-red-900/50 dark:text-red-100">FAILED</span>}
                  </td>
                  <td className="px-3 py-2.5">{b.lastCount ?? '—'}</td>
                  <td className="px-3 py-2.5">
                    <input type="checkbox" checked={b.active} onChange={() => toggle(b)} aria-label={`${A.active}: ${b.name}`} className="h-4 w-4" />
                  </td>
                  <td className="px-3 py-2.5 text-end">
                    <button type="button" onClick={() => remove(b)} className="text-sm font-semibold text-red-700 hover:underline dark:text-red-300">{A.remove}</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
