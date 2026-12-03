'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { FileWarning, Rocket, Wrench } from 'lucide-react';
import { apiFetch } from '@/lib/api-client';
import { JobMatch, JobPreferences } from '@/lib/jobs';
import { useI18n } from '@/providers/i18n-provider';
import { ScoreBadge } from './score-badge';

/** Dashboard block: top matches + what is missing for the best one, or the setup call-to-action. */
export function DashboardMatches() {
  const { t } = useI18n();
  const [prefs, setPrefs] = useState<JobPreferences | null | undefined>(undefined);
  const [matches, setMatches] = useState<JobMatch[]>([]);

  useEffect(() => {
    apiFetch<{ preferences: JobPreferences | null }>('/jobs/preferences')
      .then((r) => setPrefs(r.preferences))
      .catch(() => setPrefs(null));
    apiFetch<JobMatch[]>('/jobs/matches?status=NEW')
      .then((m) => setMatches(m.slice(0, 3)))
      .catch(() => {});
  }, []);

  if (prefs === undefined) return null;

  if (!prefs?.aiConsent) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-ink px-[22px] py-5 text-slate-100">
        <div className="flex items-start gap-4">
          <Rocket className="mt-1 h-7 w-7 shrink-0" aria-hidden />
          <div>
            <h2 className="text-lg font-bold">{t.jobs.setupTitle}</h2>
            <p className="mt-1 max-w-xl text-[#C9CFDA]">{t.jobs.setupText}</p>
          </div>
        </div>
        <Link href="/onboarding" className="inline-flex min-h-[44px] items-center rounded-[10px] bg-slate-100 px-4 font-semibold text-ink hover:bg-white">
          {t.jobs.setup} →
        </Link>
      </div>
    );
  }

  const best = matches[0];
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <section className="card flex flex-col gap-3 p-6">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[17px] font-semibold">{t.jobs.topThisWeek}</h2>
          <Link href="/jobs" className="text-sm font-semibold text-brand-700 hover:underline dark:text-brand-200">{t.jobs.seeAll} →</Link>
        </div>
        {matches.length === 0 && <p className="text-sm text-slate-600 dark:text-slate-400">{t.jobs.emptyNew}</p>}
        {matches.map((m) => (
          <Link key={m.id} href={`/jobs/${m.id}`} className="flex items-center gap-4 rounded-xl border border-slate-200 p-3 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/50">
            <ScoreBadge score={m.score} />
            <span className="min-w-0">
              <strong className="block truncate text-[15px]">{m.jobOffer.title}</strong>
              <span className="block truncate text-sm text-slate-600 dark:text-slate-400">
                {[m.jobOffer.company, m.jobOffer.city].filter(Boolean).join(' · ')}
              </span>
            </span>
          </Link>
        ))}
      </section>

      {best && (
        <section className="card flex flex-col gap-3 p-6">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[17px] font-semibold">{t.jobs.missingForBest}</h2>
            <span className="text-sm text-slate-600 dark:text-slate-400">{best.score}/100</span>
          </div>
          {best.missingDocuments.length + best.missingSkills.length === 0 && (
            <p className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-100">{t.jobs.noneMissing}</p>
          )}
          {best.missingDocuments.slice(0, 3).map((d) => (
            <p key={d} className="flex items-center gap-2.5 rounded-xl bg-red-50 p-3 text-sm text-red-900 dark:bg-red-950/40 dark:text-red-100">
              <FileWarning className="h-4 w-4 shrink-0" aria-hidden /> {d}
            </p>
          ))}
          {best.missingSkills.slice(0, 3).map((s) => (
            <p key={s} className="flex items-center gap-2.5 rounded-xl bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-900/40 dark:text-amber-100">
              <Wrench className="h-4 w-4 shrink-0" aria-hidden /> {s}
            </p>
          ))}
          <Link href={`/jobs/${best.id}`} className="btn-primary mt-auto self-start">{t.jobs.view} →</Link>
        </section>
      )}
    </div>
  );
}
