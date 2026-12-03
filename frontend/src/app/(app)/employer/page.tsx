'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { PageHeader } from '@/components/layout/page-header';
import { ApiError, apiFetch } from '@/lib/api-client';
import { OpportunityType, formatDate } from '@/lib/jobs';
import { useAuth } from '@/providers/auth-provider';
import { useI18n } from '@/providers/i18n-provider';

interface Posting {
  id: string;
  offer: { title: string; city: string | null; countryCode: string; type: OpportunityType; deadline: string | null; closedAt: string | null };
  strongMatches: number;
  invitations: number;
}

const EMPTY = { title: '', type: 'INTERNSHIP' as OpportunityType, countryCode: 'TN', city: '', remote: false, skills: '', description: '', deadline: '' };

export default function EmployerPage() {
  const { t, locale } = useI18n();
  const { user } = useAuth();
  const E = t.employer;
  const [postings, setPostings] = useState<Posting[]>([]);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = () => apiFetch<Posting[]>('/employer/postings').then(setPostings).catch((e) => setError(e.message));
  useEffect(() => {
    void load();
  }, []);

  const publish = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await apiFetch('/employer/postings', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          city: form.city.trim() || undefined,
          skills: form.skills.split(',').map((s) => s.trim()).filter(Boolean),
          deadline: form.deadline || undefined,
        }),
      });
      setForm(EMPTY);
      setFormOpen(false);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const close = async (id: string) => {
    await apiFetch(`/employer/postings/${id}`, { method: 'DELETE' }).catch((e) => setError(e.message));
    await load();
  };

  const set = (patch: Partial<typeof EMPTY>) => setForm((f) => ({ ...f, ...patch }));

  return (
    <div className="flex flex-col gap-[22px]">
      <PageHeader title={user?.profile?.organization ? `${user.profile.organization} · ${E.title}` : E.title} subtitle={E.subtitle}>
        <button type="button" className="btn-primary" aria-expanded={formOpen} onClick={() => setFormOpen((o) => !o)}>
          {formOpen ? E.closeForm : E.new}
        </button>
      </PageHeader>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}

      {formOpen && (
        <form onSubmit={publish} aria-label={E.new} className="card grid gap-4 p-5 sm:grid-cols-2">
          <label className="label sm:col-span-2">
            {E.fTitle}
            <input required minLength={3} maxLength={160} value={form.title} onChange={(e) => set({ title: e.target.value })} className="field mt-1.5" />
          </label>
          <label className="label">
            {E.type}
            <select value={form.type} onChange={(e) => set({ type: e.target.value as OpportunityType })} className="field mt-1.5">
              {(['INTERNSHIP', 'JOB', 'AUSBILDUNG'] as const).map((k) => <option key={k} value={k}>{t.onboarding.types[k].label}</option>)}
            </select>
          </label>
          <label className="label">
            {E.deadline}
            <input type="date" value={form.deadline} onChange={(e) => set({ deadline: e.target.value })} className="field mt-1.5" />
          </label>
          <label className="label">
            {E.country}
            <input required minLength={2} maxLength={2} value={form.countryCode} onChange={(e) => set({ countryCode: e.target.value.toUpperCase() })} className="field mt-1.5 font-mono uppercase" />
          </label>
          <label className="label">
            {E.city}
            <input maxLength={120} value={form.city} onChange={(e) => set({ city: e.target.value })} className="field mt-1.5" />
          </label>
          <label className="label sm:col-span-2">
            {E.skills}
            <input value={form.skills} placeholder={E.skillsHint} onChange={(e) => set({ skills: e.target.value })} className="field mt-1.5" />
          </label>
          <label className="label sm:col-span-2">
            {E.description}
            <textarea required minLength={20} maxLength={8000} rows={5} value={form.description} onChange={(e) => set({ description: e.target.value })} className="field mt-1.5 font-normal" />
          </label>
          <label className="flex min-h-[44px] items-center gap-3 text-sm">
            <input type="checkbox" className="h-5 w-5 accent-brand-600" checked={form.remote} onChange={(e) => set({ remote: e.target.checked })} />
            {E.remote}
          </label>
          <button type="submit" disabled={busy} className="btn-primary justify-self-start sm:col-span-2">{E.publish}</button>
        </form>
      )}

      <section aria-labelledby="lv" className="card overflow-hidden">
        <h2 id="lv" className="border-b border-slate-100 px-[18px] py-4 text-[17px] font-semibold dark:border-slate-800">{E.live.replace('{n}', String(postings.length))}</h2>
        {postings.length === 0 ? (
          <p className="p-[18px] text-sm text-slate-600 dark:text-slate-400">{E.none}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-start text-sm">
              <thead className="text-xs text-slate-500">
                <tr>
                  <th scope="col" className="px-[18px] py-2.5 text-start font-semibold">{E.colPosting}</th>
                  <th scope="col" className="px-3 py-2.5 text-start font-semibold">{E.colStrong}</th>
                  <th scope="col" className="px-3 py-2.5 text-start font-semibold">{E.colInvites}</th>
                  <th scope="col" className="px-3 py-2.5 text-start font-semibold">{E.colCloses}</th>
                  <th scope="col" className="px-3 py-2.5"><span className="sr-only">{E.shortlist}</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {postings.map((p) => (
                  <tr key={p.id}>
                    <td className="px-[18px] py-3">
                      <strong>{p.offer.title}</strong>
                      <br />
                      <span className="text-slate-500">{[t.onboarding.types[p.offer.type].label, p.offer.city, p.offer.countryCode].filter(Boolean).join(' · ')}</span>
                    </td>
                    <td className="px-3 py-3 font-mono">{p.strongMatches}</td>
                    <td className="px-3 py-3 font-mono">{p.invitations}</td>
                    <td className="px-3 py-3">{p.offer.closedAt ? E.closed : p.offer.deadline ? formatDate(p.offer.deadline, locale) : '—'}</td>
                    <td className="px-3 py-3">
                      <span className="flex justify-end gap-2">
                        <Link href={`/employer/${p.id}`} className="btn-secondary min-h-[36px] px-3">{E.shortlist}</Link>
                        {!p.offer.closedAt && <button type="button" onClick={() => close(p.id)} className="min-h-[36px] rounded-[10px] px-3 font-semibold text-red-700 hover:bg-red-50">{E.close}</button>}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
