'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { ScoreBadge } from '@/components/jobs/score-badge';
import { PageHeader } from '@/components/layout/page-header';
import { ApiError, apiFetch } from '@/lib/api-client';
import { useI18n } from '@/providers/i18n-provider';

interface Candidate {
  candidateId: string;
  score: number;
  headline: string;
  city: string;
  degree: string;
  skills: string[];
  invitation: 'PENDING' | 'ACCEPTED' | 'DECLINED' | null;
  name: string | null;
  email: string | null;
}

const LIMIT = 10;

export default function ShortlistPage() {
  const { id } = useParams<{ id: string }>();
  const { t } = useI18n();
  const E = t.employer;
  const [title, setTitle] = useState('');
  const [cands, setCands] = useState<Candidate[] | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(() => apiFetch<Candidate[]>(`/employer/postings/${id}/candidates`).then(setCands).catch((e) => setError(e.message)), [id]);
  useEffect(() => {
    apiFetch<Array<{ id: string; offer: { title: string } }>>('/employer/postings')
      .then((list) => setTitle(list.find((p) => p.id === id)?.offer.title ?? ''))
      .catch(() => {});
    void load();
  }, [id, load]);

  const invite = async (candidateId: string) => {
    setError('');
    try {
      await apiFetch(`/employer/postings/${id}/invite`, { method: 'POST', body: JSON.stringify({ candidateId }) });
      await load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : String(e));
    }
  };

  const used = cands?.filter((c) => c.invitation).length ?? 0;

  return (
    <div className="flex flex-col gap-[22px]">
      <Link href="/employer" className="inline-flex items-center gap-1.5 self-start text-sm font-semibold text-brand-700 hover:underline dark:text-brand-200">
        <ArrowLeft className="h-4 w-4 rtl:rotate-180" aria-hidden /> {E.back}
      </Link>
      <PageHeader title={E.shortlistTitle.replace('{title}', title)} subtitle={E.shortlistSub}>
        <span className="text-sm text-slate-600 dark:text-slate-400">{E.left.replace('{n}', String(Math.max(0, LIMIT - used)))}</span>
      </PageHeader>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      {cands && cands.length === 0 && <p className="card p-6 text-sm text-slate-600 dark:text-slate-400">{E.noCands}</p>}
      <div className="flex flex-col gap-3">
        {cands?.map((c) => (
          <article key={c.candidateId} className="card flex flex-wrap items-center gap-4 p-4">
            <ScoreBadge score={c.score} />
            <div className="flex min-w-0 flex-1 basis-64 flex-col gap-1.5">
              <strong>{c.name ?? `${E.anon}${c.headline ? ` · ${c.headline}` : ''}`}</strong>
              <span className="text-sm text-slate-600 dark:text-slate-400">{[c.degree, c.city, c.email].filter(Boolean).join(' · ')}</span>
              {c.skills.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {c.skills.map((s) => <span key={s} className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold dark:bg-slate-800">{s}</span>)}
                </div>
              )}
            </div>
            <div className="flex flex-col items-end gap-1">
              <button type="button" className="btn-primary" disabled={!!c.invitation || used >= LIMIT} onClick={() => invite(c.candidateId)}>
                {c.invitation ? E.invited : E.invite}
              </button>
              {c.invitation && <span className="text-xs text-slate-500">{t.invitations.status[c.invitation]}</span>}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
