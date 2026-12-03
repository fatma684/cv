'use client';

import { useCallback, useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api-client';
import { useI18n } from '@/providers/i18n-provider';
import { CompanyBoardsPanel } from './company-boards-panel';

interface Overview {
  offersToday: number;
  matchesToday: number;
  failed24h: number;
  consentingUsers: number;
  sources: Array<{ source: string; offers: number }>;
  runs: Array<{ id: string; workflow: string; status: string; message: string | null; createdAt: string }>;
}

const STATUS_TONE: Record<string, string> = {
  OK: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-900/50 dark:text-emerald-100',
  PARTIAL: 'bg-amber-100 text-amber-900 dark:bg-amber-900/50 dark:text-amber-100',
  FAILED: 'bg-red-100 text-red-900 dark:bg-red-900/50 dark:text-red-100',
};

/** Admin view of the n8n automation health. */
export function AutomationPanel() {
  const { t, locale } = useI18n();
  const [data, setData] = useState<Overview | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    apiFetch<Overview>('/jobs/admin/overview').then(setData).catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  if (error) return <p role="alert" className="text-sm text-red-700">{error}</p>;
  if (!data) return <div className="card h-40 animate-pulse" aria-busy />;

  const tiles = [
    { label: t.automation.offersToday, value: data.offersToday },
    { label: t.automation.matchesToday, value: data.matchesToday },
    { label: t.automation.consenting, value: data.consentingUsers },
    { label: t.automation.failed, value: data.failed24h, alert: data.failed24h > 0 },
  ];

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {tiles.map((tile) => (
          <div key={tile.label} className={`rounded-2xl border p-5 ${tile.alert ? 'border-red-300 bg-red-50 text-red-900 dark:border-red-800 dark:bg-red-950/40 dark:text-red-100' : 'card'}`}>
            <div className="text-sm opacity-80">{tile.label}</div>
            <div className="mt-1 font-display text-3xl font-bold">{tile.value}</div>
          </div>
        ))}
      </div>

      <CompanyBoardsPanel onScanned={load} />

      <section className="card p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">{t.automation.runs}</h2>
          <a href={process.env.NEXT_PUBLIC_N8N_URL || 'http://localhost:5678'} target="_blank" rel="noopener noreferrer" className="text-sm font-semibold text-brand-700 hover:underline dark:text-brand-200">
            {t.automation.openN8n} ↗
          </a>
        </div>
        {data.runs.length === 0 ? (
          <p className="text-sm text-slate-600 dark:text-slate-400">{t.automation.empty}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-start text-sm">
              <thead className="text-xs uppercase text-slate-600 dark:text-slate-400">
                <tr>
                  <th scope="col" className="px-3 py-2 text-start">{t.automation.workflow}</th>
                  <th scope="col" className="px-3 py-2 text-start">{t.automation.status}</th>
                  <th scope="col" className="px-3 py-2 text-start">{t.automation.when}</th>
                  <th scope="col" className="px-3 py-2 text-start">{t.automation.message}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {data.runs.map((r) => (
                  <tr key={r.id}>
                    <td className="px-3 py-2.5 font-medium">{r.workflow}</td>
                    <td className="px-3 py-2.5">
                      <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${STATUS_TONE[r.status] ?? STATUS_TONE.PARTIAL}`}>{r.status}</span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-slate-600 dark:text-slate-400">{new Date(r.createdAt).toLocaleString(locale)}</td>
                    <td className="max-w-md truncate px-3 py-2.5 text-slate-600 dark:text-slate-400" title={r.message ?? ''}>{r.message ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {data.sources.length > 0 && (
        <section className="card p-5">
          <h2 className="mb-3 font-semibold">{t.automation.sources}</h2>
          <ul className="space-y-2 text-sm">
            {data.sources.map((s) => (
              <li key={s.source} className="flex justify-between"><span>{s.source}</span><strong>{s.offers}</strong></li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
