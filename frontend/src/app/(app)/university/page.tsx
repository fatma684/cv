'use client';

import { useEffect, useState } from 'react';
import { PageHeader } from '@/components/layout/page-header';
import { ApiError, apiFetch } from '@/lib/api-client';
import { useI18n } from '@/providers/i18n-provider';

interface Cohort {
  code: string;
  programs: string[];
  students: number;
  applied: number;
  interviews: number;
  offers: number;
  gaps: Array<{ skill: string; share: number }>;
  needHelp: Array<{ id: string; name: string; program: string }>;
}

export default function UniversityPage() {
  const { t } = useI18n();
  const U = t.university;
  const [program, setProgram] = useState('');
  const [data, setData] = useState<Cohort | null>(null);
  const [offered, setOffered] = useState<string[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    apiFetch<Cohort>(`/university/cohort${program ? `?program=${encodeURIComponent(program)}` : ''}`)
      .then(setData)
      .catch((e) => setError(e instanceof ApiError ? e.message : String(e)));
  }, [program]);

  const advise = async (studentId: string) => {
    await apiFetch('/university/advising', { method: 'POST', body: JSON.stringify({ studentId }) });
    setOffered((o) => [...o, studentId]);
  };

  if (!data) return <p className={`text-sm ${error ? 'text-red-700' : 'text-slate-500'}`}>{error || t.common.loading}</p>;

  const figs = [
    { label: U.applied, v: data.applied },
    { label: U.interviews, v: data.interviews },
    { label: U.offers, v: data.offers },
  ];

  return (
    <div className="flex flex-col gap-[22px]">
      <PageHeader title={U.title.replace('{code}', data.code)} subtitle={U.subtitle.replace('{n}', String(data.students))} />

      {data.programs.length > 0 && (
        <div role="tablist" aria-label={U.all} className="flex flex-wrap gap-1 border-b border-slate-200 dark:border-slate-800">
          {['', ...data.programs].map((p) => (
            <button
              key={p || 'all'}
              type="button"
              role="tab"
              aria-selected={program === p}
              onClick={() => setProgram(p)}
              className={`-mb-px min-h-[44px] border-b-[3px] px-4 text-sm font-semibold ${program === p ? 'border-brand-600 text-ink dark:text-white' : 'border-transparent text-slate-600 dark:text-slate-400'}`}
            >
              {p || U.all}
            </button>
          ))}
        </div>
      )}

      {data.students === 0 ? (
        <p className="card p-6 text-sm text-slate-600 dark:text-slate-400">{U.none.replace('{code}', data.code)}</p>
      ) : (
        <>
          <section className="grid gap-4 sm:grid-cols-3">
            {figs.map((f) => (
              <div key={f.label} className="card flex flex-col gap-2 p-[18px]">
                <span className="text-sm text-slate-600 dark:text-slate-400">{f.label}</span>
                <strong className="font-mono text-3xl font-semibold">{f.v}%</strong>
                <span className="block h-1.5 rounded bg-slate-200 dark:bg-slate-800"><span className="block h-1.5 rounded bg-amber-600" style={{ width: `${f.v}%` }} /></span>
              </div>
            ))}
          </section>

          <div className="flex flex-wrap items-start gap-5">
            <section aria-labelledby="gp" className="card flex min-w-0 flex-[3_1_380px] flex-col gap-3 p-[18px]">
              <h2 id="gp" className="text-[17px] font-semibold">{U.gaps}</h2>
              {data.gaps.length === 0 && <p className="text-sm text-slate-600">{U.noGaps}</p>}
              {data.gaps.map((g) => (
                <div key={g.skill} className="grid grid-cols-[minmax(90px,150px)_1fr_auto] items-center gap-3 text-sm">
                  <span>{g.skill}</span>
                  <span className="block h-2 rounded bg-slate-200 dark:bg-slate-800"><span className="block h-2 rounded bg-amber-600" style={{ width: `${g.share}%` }} /></span>
                  <span className="font-mono">{U.gapShare.replace('{n}', String(g.share))}</span>
                </div>
              ))}
            </section>
            <section aria-labelledby="hp" className="card flex min-w-0 flex-[2_1_300px] flex-col gap-2 p-[18px]">
              <h2 id="hp" className="text-[17px] font-semibold">{U.needHelp}</h2>
              {data.needHelp.length === 0 && <p className="text-sm text-slate-600">{U.noGaps}</p>}
              {data.needHelp.map((s) => (
                <div key={s.id} className="flex items-center justify-between gap-3 py-1.5">
                  <span className="flex flex-col"><strong className="text-sm">{s.name}</strong><span className="text-xs text-slate-500">{s.program}</span></span>
                  <button type="button" className="btn-secondary min-h-[36px] px-3" disabled={offered.includes(s.id)} onClick={() => advise(s.id)}>
                    {offered.includes(s.id) ? U.offered : U.offer}
                  </button>
                </div>
              ))}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
