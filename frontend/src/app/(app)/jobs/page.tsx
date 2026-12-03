'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { InvitationsPanel } from '@/components/jobs/invitations-panel';
import { PageHeader } from '@/components/layout/page-header';
import { Bookmark, BookmarkCheck, MapPin, RefreshCw, Rocket, X } from 'lucide-react';
import { ScoreBadge } from '@/components/jobs/score-badge';
import { apiFetch } from '@/lib/api-client';
import {
  JobMatch,
  JobMatchStatus,
  JobPreferences,
  MATCH_STATUSES,
  MatchStats,
  OPPORTUNITY_TYPES,
  OpportunityType,
  fill,
  formatDate,
} from '@/lib/jobs';
import { useI18n } from '@/providers/i18n-provider';

export default function JobsPage() {
  const { t, locale } = useI18n();
  const [tab, setTab] = useState<JobMatchStatus>('NEW');
  const [matches, setMatches] = useState<JobMatch[] | null>(null);
  const [stats, setStats] = useState<MatchStats | null>(null);
  const [prefs, setPrefs] = useState<JobPreferences | null | undefined>(undefined);
  const [type, setType] = useState<OpportunityType | ''>('');
  const [minScore, setMinScore] = useState(0);
  const [scanning, setScanning] = useState(false);
  const [notice, setNotice] = useState('');

  const load = useCallback(() => {
    apiFetch<JobMatch[]>(`/jobs/matches?status=${tab}`).then(setMatches).catch(() => setMatches([]));
    apiFetch<MatchStats>('/jobs/stats').then(setStats).catch(() => {});
  }, [tab]);

  useEffect(() => {
    apiFetch<{ preferences: JobPreferences | null }>('/jobs/preferences')
      .then((r) => setPrefs(r.preferences))
      .catch(() => setPrefs(null));
  }, []);
  useEffect(load, [load]);

  const setStatus = async (id: string, status: JobMatchStatus) => {
    setMatches((m) => m?.filter((x) => x.id !== id) ?? null); // optimistic
    await apiFetch(`/jobs/matches/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) }).catch(load);
    apiFetch<MatchStats>('/jobs/stats').then(setStats).catch(() => {});
  };

  const scan = async () => {
    setScanning(true);
    setNotice('');
    try {
      const r = await apiFetch<{ created: number }>('/jobs/scan', { method: 'POST' });
      setNotice(fill(t.jobs.scanDone, r.created));
      load();
    } catch (e) {
      setNotice((e as Error).message);
    } finally {
      setScanning(false);
    }
  };

  const visible = useMemo(
    () => (matches ?? []).filter((m) => (!type || m.jobOffer.type === type) && m.score >= minScore),
    [matches, type, minScore],
  );

  if (prefs === null || (prefs && !prefs.aiConsent)) {
    return (
      <div className="card mx-auto flex max-w-2xl flex-col items-start gap-4 p-8">
        <Rocket className="h-8 w-8 text-brand-600" aria-hidden />
        <h1 className="text-2xl sm:text-[32px]">{t.jobs.setupTitle}</h1>
        <p className="text-slate-600 dark:text-slate-400">{t.jobs.setupText}</p>
        <Link href="/onboarding" className="btn-primary">{t.jobs.setup} →</Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-[22px]">
      <PageHeader title={t.jobs.title} subtitle={t.jobs.subtitle}>
        <button type="button" className="btn-secondary" onClick={scan} disabled={scanning}>
          <RefreshCw className={`h-4 w-4 ${scanning ? 'animate-spin' : ''}`} aria-hidden />
          {scanning ? t.jobs.scanning : t.jobs.scanNow}
        </button>
      </PageHeader>
      <InvitationsPanel />
      {notice && <p role="status" className="rounded-xl bg-brand-50 p-3 text-sm text-brand-900 dark:bg-brand-900/40 dark:text-brand-100">{notice}</p>}

      <div role="tablist" aria-label={t.jobs.title} className="flex flex-wrap gap-1 border-b border-slate-200 dark:border-slate-800">
        {MATCH_STATUSES.map((s) => (
          <button
            key={s}
            type="button"
            role="tab"
            aria-selected={tab === s}
            onClick={() => setTab(s)}
            className={`-mb-px min-h-[44px] border-b-[3px] px-4 text-sm font-semibold transition-colors ${
              tab === s ? 'border-brand-600 text-brand-700 dark:text-brand-200' : 'border-transparent text-slate-600 hover:text-slate-900 dark:text-slate-400'
            }`}
          >
            {t.jobs.tabs[s]} {stats ? `(${stats[s]})` : ''}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap gap-3">
        <label className="flex flex-col gap-1 text-xs font-semibold text-slate-700 dark:text-slate-300">
          {t.jobs.type}
          <select className="field min-w-[160px]" value={type} onChange={(e) => setType(e.target.value as OpportunityType | '')}>
            <option value="">{t.jobs.allTypes}</option>
            {OPPORTUNITY_TYPES.map((o) => (
              <option key={o} value={o}>{t.onboarding.types[o].label}</option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs font-semibold text-slate-700 dark:text-slate-300">
          {t.jobs.minScore}
          <select className="field min-w-[120px]" value={minScore} onChange={(e) => setMinScore(Number(e.target.value))}>
            {[0, 50, 65, 80].map((n) => (
              <option key={n} value={n}>{n === 0 ? '—' : `${n}+`}</option>
            ))}
          </select>
        </label>
      </div>

      {matches === null ? (
        <div className="space-y-3" aria-busy>
          {[0, 1, 2].map((i) => <div key={i} className="card h-28 animate-pulse" />)}
        </div>
      ) : visible.length === 0 ? (
        <div className="card border-dashed p-10 text-center text-slate-600 dark:text-slate-400">
          {tab === 'NEW' ? t.jobs.emptyNew : t.jobs.empty}
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {visible.map((m) => {
            const o = m.jobOffer;
            const todo = m.missingDocuments.length + m.missingSkills.length;
            return (
              <li key={m.id} className="card flex flex-wrap items-center gap-5 p-5">
                <ScoreBadge score={m.score} label={t.jobs.match} />
                <div className="min-w-0 flex-1 basis-72 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link href={`/jobs/${m.id}`} className="font-semibold text-ink hover:text-brand-700 dark:text-slate-100">
                      <h2 className="text-lg">{o.title}</h2>
                    </Link>
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                      {t.onboarding.types[o.type].label}
                    </span>
                    {o.remote && <span className="rounded-md bg-brand-50 px-2 py-0.5 text-xs font-semibold text-brand-800 dark:bg-brand-900/50 dark:text-brand-100">{t.jobs.remote}</span>}
                    {o.closedAt && <span className="rounded-md bg-slate-200 px-2 py-0.5 text-xs font-semibold text-slate-800 dark:bg-slate-700 dark:text-slate-100">{t.jobs.closed}</span>}
                  </div>
                  <p className="flex flex-wrap items-center gap-x-2 text-sm text-slate-600 dark:text-slate-400">
                    {o.company && <span>{o.company}</span>}
                    {o.city && (
                      <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" aria-hidden />{o.city}</span>
                    )}
                    {o.deadline && <span>· {t.jobs.deadline} {formatDate(o.deadline, locale)}</span>}
                  </p>
                  <div className="flex flex-wrap gap-2 text-xs font-medium">
                    {m.reasons[0] && <span className="rounded-md bg-emerald-50 px-2 py-1 text-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-100">✓ {m.reasons[0]}</span>}
                    <span className={`rounded-md px-2 py-1 ${todo ? 'bg-red-50 text-red-900 dark:bg-red-950/40 dark:text-red-100' : 'bg-emerald-50 text-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-100'}`}>
                      {todo ? fill(t.jobs.missingCount, todo) : t.jobs.allGood}
                    </span>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Link href={`/jobs/${m.id}`} className="btn-primary">{t.jobs.view}</Link>
                  {m.status === 'NEW' && (
                    <button type="button" className="btn-secondary" onClick={() => setStatus(m.id, 'SAVED')}>
                      <Bookmark className="h-4 w-4" aria-hidden /> {t.jobs.save}
                    </button>
                  )}
                  {m.status === 'SAVED' && (
                    <button type="button" className="btn-secondary" onClick={() => setStatus(m.id, 'NEW')}>
                      <BookmarkCheck className="h-4 w-4 text-brand-600" aria-hidden /> {t.jobs.saved}
                    </button>
                  )}
                  {(m.status === 'NEW' || m.status === 'SAVED') && (
                    <button type="button" className="btn-secondary" onClick={() => setStatus(m.id, 'DISMISSED')} aria-label={`${t.jobs.dismiss}: ${o.title}`}>
                      <X className="h-4 w-4" aria-hidden /> <span className="hidden sm:inline">{t.jobs.dismiss}</span>
                    </button>
                  )}
                  {m.status === 'DISMISSED' && (
                    <button type="button" className="btn-secondary" onClick={() => setStatus(m.id, 'NEW')}>{t.jobs.restore}</button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <p className="text-xs text-slate-500">{t.jobs.source}: Bundesagentur für Arbeit</p>
    </div>
  );
}
