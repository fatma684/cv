'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Check, X } from 'lucide-react';
import { ScoreBadge } from '@/components/jobs/score-badge';
import { PageHeader } from '@/components/layout/page-header';
import { ApiError, apiFetch } from '@/lib/api-client';
import { JobMatch } from '@/lib/jobs';
import { useI18n } from '@/providers/i18n-provider';

const TYPES = ['technical', 'behavioural', 'hr', 'language'] as const;
type IType = (typeof TYPES)[number];
type CheckKey = 'situation' | 'action' | 'result' | 'numbers' | 'length' | 'ownership';
interface Feedback { words: number; seconds: number; checks: Array<{ key: CheckKey; ok: boolean }> }

export default function InterviewPage() {
  const { t } = useI18n();
  const V = t.interview;
  const [matchId, setMatchId] = useState<string | null | undefined>(undefined);
  const [options, setOptions] = useState<JobMatch[]>([]);
  const [type, setType] = useState<IType>('technical');
  const [data, setData] = useState<{ offer: { title: string; company: string | null }; questions: Array<{ q: string; why: string }> } | null>(null);
  const [n, setN] = useState(0);
  const [answer, setAnswer] = useState('');
  const [fb, setFb] = useState<Feedback | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get('match');
    setMatchId(id);
    if (!id) {
      Promise.all((['APPLIED', 'SAVED', 'NEW'] as const).map((s) => apiFetch<JobMatch[]>(`/jobs/matches?status=${s}`).catch(() => [])))
        .then((lists) => setOptions(lists.flat().slice(0, 20)));
    }
  }, []);

  useEffect(() => {
    if (!matchId) return;
    setData(null);
    setN(0);
    setAnswer('');
    setFb(null);
    apiFetch<typeof data>(`/interview/${matchId}?type=${type}`)
      .then(setData)
      .catch((e) => setError(e instanceof ApiError ? e.message : String(e)));
  }, [matchId, type]);

  const getFeedback = async () => {
    setFb(await apiFetch<Feedback>('/interview/feedback', { method: 'POST', body: JSON.stringify({ answer }) }));
  };

  if (matchId === undefined) return null;

  if (!matchId) {
    return (
      <div className="flex flex-col gap-[22px]">
        <PageHeader title={V.title} subtitle={V.subtitle} />
        <section className="card flex flex-col gap-2 p-[18px]">
          <h2 className="text-[17px] font-semibold">{V.pick}</h2>
          {options.length === 0 && <p className="text-sm text-slate-600 dark:text-slate-400">{V.noMatch}</p>}
          {options.map((m) => (
            <Link key={m.id} href={`/interview?match=${m.id}`} onClick={() => setMatchId(m.id)} className="flex items-center gap-3.5 rounded-xl p-2 hover:bg-slate-50 dark:hover:bg-slate-800/50">
              <ScoreBadge score={m.score} />
              <span className="min-w-0">
                <strong className="block truncate">{m.jobOffer.title}</strong>
                <span className="block truncate text-sm text-slate-600 dark:text-slate-400">{[m.jobOffer.company, m.jobOffer.city].filter(Boolean).join(' · ')}</span>
              </span>
            </Link>
          ))}
        </section>
      </div>
    );
  }

  const q = data?.questions[n];
  return (
    <div className="flex flex-col gap-[22px]">
      <PageHeader title={data ? `${V.title} · ${data.offer.company ?? data.offer.title}` : V.title} subtitle={data?.offer.title ?? V.subtitle}>
        <div role="tablist" aria-label={V.title} className="flex rounded-xl bg-[#EAE8E0] p-1 dark:bg-slate-800">
          {TYPES.map((k) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={type === k}
              onClick={() => setType(k)}
              className={`min-h-[40px] rounded-[9px] px-3 text-sm font-semibold ${type === k ? 'bg-white shadow-[0_1px_3px_rgba(14,23,38,.15)] dark:bg-slate-700' : ''}`}
            >
              {V.types[k]}
            </button>
          ))}
        </div>
      </PageHeader>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}

      {q && data && (
        <div className="flex flex-wrap items-start gap-5">
          <section aria-label={V.answer} className="card flex min-w-0 flex-[3_1_420px] flex-col gap-4 p-5">
            <span className="font-mono text-sm text-slate-500">{V.question.replace('{n}', String(n + 1)).replace('{m}', String(data.questions.length))}</span>
            <p className="font-display text-2xl font-bold leading-snug">{q.q}</p>
            <span className="text-sm text-slate-600 dark:text-slate-400"><strong>{V.why}</strong> {q.why}</span>
            <label className="label">
              {V.answer}
              <textarea rows={5} value={answer} onChange={(e) => setAnswer(e.target.value)} className="field mt-1.5 font-normal" />
            </label>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn-primary" disabled={!answer.trim()} onClick={getFeedback}>{V.feedback}</button>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => {
                  setN((x) => (x + 1) % data.questions.length);
                  setAnswer('');
                  setFb(null);
                }}
              >
                {V.next}
              </button>
            </div>
          </section>

          <aside aria-label={V.fbTitle} className="card flex min-w-0 flex-[2_1_280px] flex-col gap-3 p-5">
            <h2 className="text-[17px] font-semibold">{V.fbTitle}</h2>
            {!fb ? (
              <p className="text-sm text-slate-600 dark:text-slate-400">{V.fbEmpty}</p>
            ) : (
              <>
                <span className="font-mono text-sm">{V.length.replace('{w}', String(fb.words)).replace('{s}', String(fb.seconds))}</span>
                {fb.checks.map((c) => (
                  <div key={c.key} className={`flex items-center gap-2.5 rounded-xl p-2.5 text-sm ${c.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-800'}`}>
                    {c.ok ? <Check className="h-4 w-4 shrink-0" aria-hidden /> : <X className="h-4 w-4 shrink-0" aria-hidden />}
                    {V.checks[c.key]}
                  </div>
                ))}
              </>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
