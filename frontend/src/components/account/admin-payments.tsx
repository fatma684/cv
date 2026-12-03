'use client';

import { useEffect, useState } from 'react';
import { ApiError, apiFetch } from '@/lib/api-client';
import { formatDate } from '@/lib/jobs';
import { useI18n } from '@/providers/i18n-provider';

interface Row { id: string; plan: string; amount: number; currency: string; status: 'PENDING' | 'COMPLETED' | 'FAILED'; createdAt: string; user: { email: string } }
interface AuditRow { id: string; action: string; actorId: string | null; target: string | null; createdAt: string }

/** Admin: payments that need attention (pending > 1 h, failed) and the audit log. */
export function AdminPayments() {
  const { t, locale } = useI18n();
  const X = t.adminx;
  const [data, setData] = useState<{ items: Row[]; paidLast30Days: { count: number; amount: number } } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const load = () => apiFetch<typeof data>('/billing/admin/attention').then(setData).catch((e) => setError(e.message));
  useEffect(() => {
    apiFetch<typeof data>('/billing/admin/attention').then(setData).catch((e) => setError(e.message));
  }, []);

  const recheck = async () => {
    setBusy(true);
    try {
      await apiFetch('/billing/admin/recheck', { method: 'POST' });
      await load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card flex flex-col gap-4 p-[18px]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[17px] font-semibold">{X.attention}</h2>
          {data && <p className="text-sm text-slate-600 dark:text-slate-400">{X.paid30.replace('{n}', String(data.paidLast30Days.count)).replace('{amount}', (data.paidLast30Days.amount / 1000).toFixed(3))}</p>}
        </div>
        <button type="button" className="btn-secondary" disabled={busy} onClick={recheck}>{busy ? X.rechecking : X.recheck}</button>
      </div>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      {data && data.items.length === 0 && <p className="text-sm text-slate-600">{X.none}</p>}
      {data && data.items.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-xs text-slate-500">
              <tr>
                {[X.when, X.user, t.nav.plan, X.amount, X.status].map((h) => <th key={h} scope="col" className="px-3 py-2 text-start font-semibold">{h}</th>)}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.items.map((r) => (
                <tr key={r.id}>
                  <td className="px-3 py-2.5">{formatDate(r.createdAt, locale)}</td>
                  <td className="px-3 py-2.5">{r.user.email}</td>
                  <td className="px-3 py-2.5">{r.plan}</td>
                  <td className="px-3 py-2.5 font-mono">{(r.amount / 1000).toFixed(3)} {r.currency}</td>
                  <td className="px-3 py-2.5">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${r.status === 'FAILED' ? 'bg-red-100 text-red-800' : 'bg-amber-100 text-amber-800'}`}>{t.account.paymentStatus[r.status]}</span>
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

export function AdminAudit() {
  const { t, locale } = useI18n();
  const X = t.adminx;
  const [rows, setRows] = useState<AuditRow[]>([]);
  useEffect(() => {
    apiFetch<AuditRow[]>('/admin/audit').then(setRows).catch(() => {});
  }, []);
  return (
    <section className="card overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="text-xs text-slate-500">
          <tr>{[X.when, X.action, X.user, X.target].map((h) => <th key={h} scope="col" className="px-4 py-2.5 text-start font-semibold">{h}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
          {rows.map((r) => (
            <tr key={r.id}>
              <td className="px-4 py-2.5">{formatDate(r.createdAt, locale)}</td>
              <td className="px-4 py-2.5 font-mono text-xs">{r.action}</td>
              <td className="px-4 py-2.5 font-mono text-xs">{r.actorId ?? '—'}</td>
              <td className="px-4 py-2.5 font-mono text-xs">{r.target ?? '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
