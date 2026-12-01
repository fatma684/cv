'use client';

import Link from 'next/link';
import { ArrowRight, CheckCircle2, FileText, Globe2, ShieldCheck, Sparkles } from 'lucide-react';
import { useI18n } from '@/providers/i18n-provider';
import { LOCALES } from '@/i18n/types';
import { useTheme } from 'next-themes';

export default function HomePage() {
  const { t, locale, setLocale } = useI18n();
  const { theme, setTheme } = useTheme();

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <header className="border-b border-slate-200 bg-white/80 backdrop-blur dark:border-slate-800 dark:bg-slate-900/80">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-2 font-bold text-lg text-brand-600 dark:text-brand-500">
            <Sparkles className="h-5 w-5" />
            <span>{t.appName}</span>
          </div>
          <div className="flex items-center gap-3">
            <select
              aria-label="Language"
              value={locale}
              onChange={(e) => setLocale(e.target.value as typeof locale)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800"
            >
              {LOCALES.map((loc) => (
                <option key={loc.code} value={loc.code}>
                  {loc.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
            >
              {theme === 'dark' ? '☀️' : '🌙'}
            </button>
            <Link
              href="/login"
              className="rounded-lg px-3 py-1.5 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {t.nav.login}
            </Link>
            <Link
              href="/register"
              className="rounded-lg bg-brand-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-brand-700"
            >
              {t.nav.register}
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-16">
        <div className="max-w-3xl">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700 dark:bg-brand-900/40 dark:text-brand-100">
            <Globe2 className="h-3.5 w-3.5" /> FR • DE • EN • AR
          </span>
          <h1 className="mt-4 text-4xl font-extrabold tracking-tight sm:text-5xl">
            {t.tagline}
          </h1>
          <p className="mt-4 text-lg text-slate-600 dark:text-slate-400">
            {t.dashboard.subtitle}
          </p>
          <div className="mt-8 flex flex-wrap gap-4">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-6 py-3 font-semibold text-white shadow-sm hover:bg-brand-700"
            >
              {t.nav.dashboard} <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/register"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3 font-semibold hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800"
            >
              {t.nav.register}
            </Link>
          </div>
        </div>

        <div className="mt-16 grid gap-6 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <FileText className="h-7 w-7 text-brand-600" />
            <h2 className="mt-4 text-lg font-semibold">CV & Score ATS</h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              Import PDF/DOCX, analyse structurelle, score qualité et export PDF professionnel.
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <CheckCircle2 className="h-7 w-7 text-emerald-600" />
            <h2 className="mt-4 text-lg font-semibold">Checklists Dynamiques</h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              Dossiers par pays et formation (ex: Allemagne → Ausbildung) avec pièces privées MinIO.
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <ShieldCheck className="h-7 w-7 text-indigo-600" />
            <h2 className="mt-4 text-lg font-semibold">Assistant IA Contrôlé</h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              Correction, traduction et lettres personnalisées avec confirmation avant modification.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
