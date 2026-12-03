'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ApiError, apiFetch } from '@/lib/api-client';
import { useAuth } from '@/providers/auth-provider';
import { useI18n } from '@/providers/i18n-provider';

/** Profile: data export and account deletion. */
export function AccountSection() {
  const { t } = useI18n();
  const { logout } = useAuth();
  const router = useRouter();
  const A = t.account;

  const [exporting, setExporting] = useState(false);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');

  const exportData = async () => {
    setExporting(true);
    setError('');
    try {
      const data = await apiFetch<unknown>('/users/me/export');
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `careerpilot-data-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : String(e));
    } finally {
      setExporting(false);
    }
  };

  const deleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setDeleting(true);
    setError('');
    try {
      await apiFetch('/users/me', { method: 'DELETE', body: JSON.stringify({ password, confirm }) });
      await logout();
      router.replace('/');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : String(err));
      setDeleting(false);
    }
  };

  return (
    <>
      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950/40 dark:text-red-200">{error}</p>}

      <section className="card space-y-4 p-6" aria-labelledby="data-title">
        <h2 id="data-title" className="text-lg font-semibold">{A.dataTitle}</h2>
        <p className="text-sm text-slate-600 dark:text-slate-400">{A.dataText}</p>
        <button type="button" className="btn-secondary" onClick={exportData} disabled={exporting}>
          {exporting ? A.exporting : A.export}
        </button>

        <form onSubmit={deleteAccount} className="space-y-3 rounded-xl border border-red-200 p-4 dark:border-red-900">
          <h3 className="font-semibold text-red-800 dark:text-red-200">{A.deleteTitle}</h3>
          <p className="text-sm text-slate-700 dark:text-slate-300">{A.deleteText}</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="label">{A.password}</span>
              <input type="password" required autoComplete="current-password" className="field" value={password} onChange={(e) => setPassword(e.target.value)} />
            </label>
            <label className="block">
              <span className="label">{A.typeDelete}</span>
              <input type="text" required autoComplete="off" className="field" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
            </label>
          </div>
          <button type="submit" disabled={deleting || confirm !== 'DELETE' || !password} className="rounded-xl bg-red-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-50">
            {deleting ? A.deleting : A.deleteBtn}
          </button>
        </form>
      </section>
    </>
  );
}
