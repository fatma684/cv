'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, Check, ExternalLink, FileWarning, Lightbulb, Wrench } from 'lucide-react';
import { ScoreBadge } from '@/components/jobs/score-badge';
import { ApiError, apiFetch } from '@/lib/api-client';
import { JobMatch, fill, formatDate } from '@/lib/jobs';
import { useI18n } from '@/providers/i18n-provider';

const LETTER_LANG: Record<string, string> = { DE: 'de', CH: 'de', AT: 'de', FR: 'fr', BE: 'fr' };

export default function JobDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { t, locale } = useI18n();
  const [match, setMatch] = useState<JobMatch | null>(null);
  const [busy, setBusy] = useState<'' | 'apply' | 'letter' | 'cv'>('');
  const [aiReady, setAiReady] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    apiFetch<JobMatch>(`/jobs/matches/${id}`)
      .then(setMatch)
      .catch((e) => setError((e as Error).message));
  }, [id]);

  if (error && !match) return <p role="alert" className="card p-6 text-red-700">{error}</p>;
  if (!match) return <div className="card h-64 animate-pulse" aria-busy />;

  const o = match.jobOffer;
  const run = async (kind: 'apply' | 'letter' | 'cv', fn: () => Promise<void>) => {
    setBusy(kind);
    setError('');
    try {
      await fn();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : String(e));
    } finally {
      setBusy('');
    }
  };

  const startApplication = () =>
    run('apply', async () => {
      const r = await apiFetch<{ folderId: string }>(`/jobs/matches/${match.id}/apply`, { method: 'POST' });
      router.push(`/applications/${r.folderId}`);
    });

  const writeLetter = () =>
    run('letter', async () => {
      const letter = await apiFetch<{ id: string }>('/cover-letters/generate', {
        method: 'POST',
        body: JSON.stringify({
          title: `${o.title}`.slice(0, 160),
          cvId: match.cvId ?? undefined,
          recipientCompany: o.company?.slice(0, 120),
          recipientRole: o.title.slice(0, 120),
          languageCode: LETTER_LANG[o.countryCode] ?? 'en',
        }),
      });
      router.push(`/cover-letters/${letter.id}`);
    });

  const improveCv = () =>
    run('cv', async () => {
      if (!match.cvId) throw new Error(t.onboarding.cvNone);
      await apiFetch('/ai/propose', {
        method: 'POST',
        body: JSON.stringify({
          targetType: 'CV',
          targetId: match.cvId,
          actionType: 'ATS_OPTIMIZATION',
          instructions: [
            `Tailor this CV for the offer "${o.title}"${o.company ? ` at ${o.company}` : ''}.`,
            match.missingSkills.length ? `Skills the offer asks for: ${match.missingSkills.join(', ')} (only add if supported by the CV).` : '',
            `Offer text: ${(o.description ?? '').slice(0, 3000)}`,
          ].join('\n').slice(0, 4000),
        }),
      });
      setAiReady(true);
    });

  const missingNothing = match.missingDocuments.length === 0 && match.missingSkills.length === 0;

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-5 pb-28">
      <Link href="/jobs" className="inline-flex items-center gap-1.5 self-start text-sm font-semibold text-brand-700 hover:underline dark:text-brand-200">
        <ArrowLeft className="h-4 w-4 rtl:rotate-180" aria-hidden /> {t.jobs.back}
      </Link>

      <header className="card flex flex-wrap items-center gap-6 p-6">
        <ScoreBadge score={match.score} label={t.jobs.match} size="lg" />
        <div className="min-w-0 flex-1 basis-80 space-y-2">
          <div className="flex flex-wrap gap-2 text-xs font-semibold">
            <span className="rounded-md bg-slate-100 px-2 py-1 text-slate-700 dark:bg-slate-800 dark:text-slate-300">{t.onboarding.types[o.type].label}</span>
            {o.deadline && <span className="rounded-md bg-amber-100 px-2 py-1 text-amber-900 dark:bg-amber-900/50 dark:text-amber-100">{t.jobs.deadline} {formatDate(o.deadline, locale)}</span>}
            {o.startDate && <span className="rounded-md bg-slate-100 px-2 py-1 text-slate-700 dark:bg-slate-800 dark:text-slate-300">{t.jobs.starts} {formatDate(o.startDate, locale)}</span>}
            {o.remote && <span className="rounded-md bg-brand-50 px-2 py-1 text-brand-800 dark:bg-brand-900/50 dark:text-brand-100">{t.jobs.remote}</span>}
            {o.closedAt && <span className="rounded-md bg-slate-200 px-2 py-1 text-slate-800 dark:bg-slate-700 dark:text-slate-100">{t.jobs.closed}</span>}
          </div>
          <h1 className="text-2xl sm:text-[32px]">{o.title}</h1>
          <p className="text-slate-600 dark:text-slate-400">{[o.company, o.city, o.countryCode !== 'ZZ' && o.countryCode].filter(Boolean).join(' · ')}</p>
          <p className="text-xs text-slate-500 dark:text-slate-400">{fill(t.jobs.via, o.source)}</p>
        </div>
        <a href={o.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700 hover:underline dark:text-brand-200">
          {t.jobs.openOffer} <ExternalLink className="h-4 w-4" aria-hidden />
        </a>
      </header>

      <div className="grid gap-5 md:grid-cols-2">
        <section className="card space-y-3 p-6">
          <h2 className="text-lg font-semibold">{t.jobs.whyFit}</h2>
          {match.reasons.length === 0 && <p className="text-sm text-slate-600 dark:text-slate-400">{t.jobs.noReasons}</p>}
          <ul className="space-y-2.5">
            {match.reasons.map((r) => (
              <li key={r} className="flex gap-2.5 text-[15px]">
                <Check className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700 dark:text-emerald-400" aria-hidden /> {r}
              </li>
            ))}
          </ul>
        </section>

        <section className="card space-y-3 p-6">
          <h2 className="text-lg font-semibold">{t.jobs.whatsMissing}</h2>
          {missingNothing && <p className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-100">{t.jobs.noneMissing}</p>}
          {match.missingDocuments.length > 0 && (
            <>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">{t.jobs.documents}</h3>
              <ul className="space-y-2">
                {match.missingDocuments.map((d) => (
                  <li key={d} className="flex items-center gap-2.5 rounded-xl bg-red-50 p-3 text-sm text-red-900 dark:bg-red-950/40 dark:text-red-100">
                    <FileWarning className="h-4 w-4 shrink-0" aria-hidden /> {d}
                  </li>
                ))}
              </ul>
            </>
          )}
          {match.missingSkills.length > 0 && (
            <>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">{t.jobs.skills}</h3>
              <ul className="space-y-2">
                {match.missingSkills.map((s) => (
                  <li key={s} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-900/40 dark:text-amber-100">
                    <span className="flex items-center gap-2.5"><Wrench className="h-4 w-4 shrink-0" aria-hidden /> {s}</span>
                    {match.cvId && <Link href={`/cvs/${match.cvId}`} className="font-semibold underline-offset-4 hover:underline">{t.jobs.addToCv}</Link>}
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      </div>

      {match.tips.length > 0 && (
        <section className="card space-y-3 p-6">
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <Lightbulb className="h-5 w-5 text-amber-600" aria-hidden /> {t.jobs.bestPractices}
          </h2>
          <ul className="grid gap-3 sm:grid-cols-2">
            {match.tips.map((tip) => (
              <li key={tip} className="rounded-xl bg-slate-100 p-4 text-sm leading-relaxed dark:bg-slate-800">{tip}</li>
            ))}
          </ul>
        </section>
      )}

      {o.description && (
        <details className="card p-6">
          <summary className="cursor-pointer text-sm font-semibold">{t.jobs.openOffer}</summary>
          <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-slate-700 dark:text-slate-300">{o.description}</p>
        </details>
      )}

      {aiReady && (
        <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-brand-200 bg-brand-50 p-4 text-sm text-brand-900 dark:border-brand-700 dark:bg-brand-900/40 dark:text-brand-100">
          <span>{t.jobs.aiPending}</span>
          <Link href="/assistant" className="font-semibold underline-offset-4 hover:underline">{t.jobs.review} →</Link>
        </div>
      )}
      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950/40 dark:text-red-200">{error}</p>}

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-slate-200 bg-white/95 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95 lg:start-64">
        <div className="mx-auto flex max-w-5xl flex-wrap justify-end gap-2 p-3">
          <button type="button" className="btn-secondary" onClick={improveCv} disabled={!!busy || !match.cvId}>
            {t.jobs.improveCv}
          </button>
          <button type="button" className="btn-secondary" onClick={writeLetter} disabled={!!busy}>
            {t.jobs.coverLetter}
          </button>
          <Link href={`/interview?match=${match.id}`} className="btn-secondary">{t.interview.start}</Link>
          {match.applicationFolderId ? (
            <Link href={`/applications/${match.applicationFolderId}`} className="btn-primary">{t.jobs.openFolder} →</Link>
          ) : (
            <button type="button" className="btn-primary" onClick={startApplication} disabled={!!busy}>
              {busy === 'apply' ? t.jobs.applying : `${t.jobs.startApplication} →`}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
