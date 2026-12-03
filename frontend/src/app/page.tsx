'use client';

import { Logo } from '@/components/brand/logo';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { apiFetch } from '@/lib/api-client';
import { AlertTriangle, BellRing, Check, ClipboardCheck, Moon, ShieldCheck, Sparkles, Sun } from 'lucide-react';
import { useTheme } from 'next-themes';
import { LOCALES } from '@/i18n/types';
import { useI18n } from '@/providers/i18n-provider';

type PlanCode = 'FREE' | 'STUDENT' | 'PRO' | 'AUTOPILOT';
interface Plan { code: PlanCode | 'ENTERPRISE'; monthlyAiQuota: number; priceTnd: { monthly: number; yearly: number } | null }

const FEATURE_ICONS = [BellRing, ClipboardCheck, ShieldCheck];

export default function HomePage() {
  const { t, locale, setLocale } = useI18n();
  const { theme, setTheme } = useTheme();
  const L = t.landing;
  const P = t.pricing;
  const [plans, setPlans] = useState<Plan[]>([]);
  const [yearly, setYearly] = useState(false);

  useEffect(() => {
    apiFetch<Plan[]>('/billing/plans')
      .then((list) => setPlans(list.filter((p) => p.code !== 'ENTERPRISE' && p.priceTnd)))
      .catch(() => {});
  }, []);

  return (
    <div className="min-h-screen bg-slate-100 text-ink dark:bg-slate-950 dark:text-slate-100">
      {/* Hero: ink with a blue glow and a dot grid, like the design */}
      <section className="flex min-h-[90vh] flex-col bg-ink text-slate-100 [background-image:radial-gradient(ellipse_60%_50%_at_75%_40%,rgba(46,98,240,.28),transparent_70%),radial-gradient(rgba(245,244,239,.08)_1px,transparent_1px)] [background-size:100%_100%,22px_22px]">
        <header className="mx-auto flex w-full max-w-[1200px] flex-wrap items-center justify-between gap-3 px-6 py-[18px]">
          <Link href="/" aria-label={t.appName} className="flex items-center">
            <Logo size={38} onDark />
          </Link>
          <nav aria-label="Site" className="flex flex-wrap items-center gap-1 text-[15px]">
            <a href="#how" className="hidden p-3 text-[#D9DDE5] hover:text-white sm:inline">{L.howTitle}</a>
            <a href="#pricing" className="hidden p-3 text-[#D9DDE5] hover:text-white sm:inline">{P.navLabel}</a>
            <div role="group" aria-label="Language" className="mx-1.5 flex rounded-[10px] border border-[#2B3850] p-0.5 text-[13px] font-semibold">
              {LOCALES.map((l) => (
                <button
                  key={l.code}
                  type="button"
                  lang={l.code}
                  aria-pressed={locale === l.code}
                  onClick={() => setLocale(l.code)}
                  className={`min-h-[32px] rounded-lg px-2 uppercase ${locale === l.code ? 'bg-[#22304A] text-white' : 'text-slate-400 hover:text-white'}`}
                >
                  {l.code}
                </button>
              ))}
            </div>
            <button
              type="button"
              aria-label="Toggle theme"
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[10px] text-[#D9DDE5] hover:bg-white/10"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <Link href="/login" className="flex min-h-[44px] items-center rounded-[10px] px-3.5 font-semibold hover:bg-white/10">{t.nav.login}</Link>
            <Link href="/register" className="flex min-h-[44px] items-center rounded-[10px] bg-slate-100 px-4 font-semibold text-ink hover:bg-white">{t.nav.register}</Link>
          </nav>
        </header>

        <div className="mx-auto flex w-full max-w-[1200px] flex-1 flex-wrap items-center gap-14 px-6 pb-16 pt-10">
          <div className="flex min-w-0 flex-[1_1_460px] flex-col gap-6">
            <span className="self-start rounded-full border border-[#34425C] px-3 py-1.5 text-xs font-semibold text-[#D9DDE5]">{L.badge}</span>
            <h1 className="text-[clamp(40px,5.2vw,68px)] leading-[1.02]">{L.title}</h1>
            <p className="max-w-[560px] text-[19px] leading-relaxed text-[#C9CFDA]">{L.subtitle}</p>
            <div className="flex flex-wrap gap-3">
              <Link href="/register" className="flex min-h-[54px] items-center rounded-xl bg-[#2E62F0] px-[22px] text-[17px] font-semibold text-white hover:bg-brand-600">{L.ctaPrimary}</Link>
              <a href="#how" className="flex min-h-[54px] items-center rounded-xl border border-[#34425C] px-[22px] text-[17px] font-semibold hover:bg-white/5">{L.ctaSecondary}</a>
            </div>
            <p className="text-sm text-slate-400">{L.note}</p>
          </div>

          {/* Product preview: a match in a browser frame */}
          <div className="min-w-0 flex-[1_1_440px] overflow-hidden rounded-[18px] bg-white text-ink shadow-[0_40px_80px_-40px_rgba(0,0,0,.7)]" aria-hidden>
            <div className="flex items-center gap-1.5 border-b border-slate-200 bg-[#F0EEE7] px-3.5 py-2.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#D8D4C8]" />
              <span className="h-2.5 w-2.5 rounded-full bg-[#D8D4C8]" />
              <span className="h-2.5 w-2.5 rounded-full bg-[#D8D4C8]" />
              <span className="ms-2.5 text-xs text-slate-500">{L.bestMatch} · {L.updated}</span>
            </div>
            <div className="flex flex-col gap-4 p-[22px]">
              <div className="flex items-center gap-4">
                <span className="flex h-[70px] w-[70px] shrink-0 items-center justify-center rounded-full border-[7px] border-emerald-500 font-mono text-[22px] font-semibold">92</span>
                <span>
                  <strong className="block text-lg">{L.demoTitle}</strong>
                  <span className="text-sm text-slate-500">{L.demoMeta}</span>
                </span>
              </div>
              <ul className="flex flex-col gap-2 text-sm">
                <li className="flex items-center gap-2"><Check className="h-4 w-4 text-emerald-700" /> {L.demoFit1}</li>
                <li className="flex items-center gap-2"><Check className="h-4 w-4 text-emerald-700" /> {L.demoFit2}</li>
              </ul>
              <div className="flex flex-wrap gap-2 text-[13px]">
                <span className="flex items-center gap-1.5 rounded-lg bg-amber-100 px-2.5 py-1.5 text-amber-800"><AlertTriangle className="h-3.5 w-3.5" /> {L.demoMiss1}</span>
                <span className="flex items-center gap-1.5 rounded-lg bg-amber-100 px-2.5 py-1.5 text-amber-800"><AlertTriangle className="h-3.5 w-3.5" /> {L.demoMiss2}</span>
              </div>
              <div className="rounded-xl bg-ink p-[13px] text-center font-semibold text-white">{L.fixApply}</div>
            </div>
          </div>
        </div>
      </section>

      <main>
        <section id="how" className="mx-auto max-w-[1200px] px-6 py-20">
          <h2 className="font-display text-[clamp(32px,3.6vw,48px)] font-bold leading-[1.05] tracking-tight">{L.howTitle}</h2>
          <ol className="mt-11 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {L.steps.map((s, i) => (
              <li key={s.title} className="flex flex-col gap-3.5">
                <span className="block h-0.5 bg-slate-200 dark:bg-slate-800"><span className="block h-0.5 w-8 bg-brand-600" /></span>
                <span className="font-mono text-sm font-semibold text-brand-600 dark:text-brand-200">{L.stepLabel} {i + 1}</span>
                <strong className="text-[17px]">{s.title}</strong>
                <p className="text-[15px] leading-relaxed text-slate-600 dark:text-slate-400">{s.text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="border-y border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="mx-auto grid max-w-[1200px] gap-6 px-6 py-20 md:grid-cols-3">
            {L.features.map((f, i) => {
              const Icon = FEATURE_ICONS[i] ?? Sparkles;
              return (
                <div key={f.title} className="flex flex-col gap-3 rounded-[18px] border border-slate-200 bg-slate-50 p-6 transition-transform hover:-translate-y-0.5 dark:border-slate-800 dark:bg-slate-950">
                  <Icon className="h-6 w-6 text-brand-600" aria-hidden />
                  <h3 className="text-[19px] font-semibold">{f.title}</h3>
                  <p className="leading-relaxed text-slate-600 dark:text-slate-400">{f.text}</p>
                </div>
              );
            })}
          </div>
        </section>

        {plans.length > 0 && (
          <section id="pricing" className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="mx-auto flex max-w-[1200px] flex-col gap-8 px-6 py-20">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <h2 className="max-w-3xl font-display text-[clamp(32px,3.6vw,48px)] font-bold leading-[1.05] tracking-tight">{P.title}</h2>
                <div role="group" aria-label={P.monthly} className="flex rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
                  {[false, true].map((y) => (
                    <button key={String(y)} type="button" aria-pressed={yearly === y} onClick={() => setYearly(y)} className={`min-h-[40px] rounded-[9px] px-3.5 font-semibold ${yearly === y ? 'bg-ink text-white dark:bg-brand-600' : 'text-slate-600 dark:text-slate-300'}`}>
                      {y ? P.yearly : P.monthly}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {plans.map((p) => {
                  const code = p.code as PlanCode;
                  const featured = code === 'STUDENT';
                  const price = yearly ? p.priceTnd!.yearly : p.priceTnd!.monthly;
                  const name = t.account.planNames[code];
                  return (
                    <div key={code} className={`flex flex-col gap-3 rounded-[18px] bg-white p-[22px] dark:bg-slate-900 ${featured ? 'border-2 border-brand-600' : 'border border-slate-200 dark:border-slate-800'}`}>
                      <strong className="text-lg">{name}</strong>
                      <span className="min-h-[40px] text-sm text-slate-500 dark:text-slate-400">{P.for[code]}</span>
                      <span>
                        <span className="font-display text-[40px] font-extrabold">{price}</span>{' '}
                        <span className="text-slate-500">{price === 0 ? 'TND' : yearly ? P.perYear : P.perMonth}</span>
                      </span>
                      <p className="flex-1 text-sm text-slate-600 dark:text-slate-400">{P.ai.replace('{n}', String(p.monthlyAiQuota))}</p>
                      <Link href="/register" className={`flex min-h-[46px] items-center justify-center rounded-xl border font-semibold ${featured ? 'border-brand-600 bg-brand-600 text-white hover:bg-brand-700' : 'border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800'}`}>
                        {price === 0 ? P.start : P.choose.replace('{name}', name)}
                      </Link>
                    </div>
                  );
                })}
              </div>
              <p className="text-sm text-slate-500 dark:text-slate-400">{P.note}</p>
            </div>
          </section>
        )}

        <section className="mx-auto flex max-w-[1200px] flex-wrap gap-3 px-6 py-20">
          <Link href="/register" className="flex min-h-[54px] items-center rounded-xl bg-brand-600 px-6 text-[17px] font-semibold text-white hover:bg-brand-700">{L.ctaPrimary}</Link>
          <Link href="/login" className="flex min-h-[54px] items-center rounded-xl border border-slate-300 bg-white px-6 text-[17px] font-semibold hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900">{t.nav.login}</Link>
        </section>
      </main>

      <footer className="border-t border-slate-200 dark:border-slate-800">
        <div className="mx-auto flex max-w-[1200px] flex-wrap justify-between gap-3 px-6 py-[22px] text-sm text-slate-500 dark:text-slate-400">
          <span className="inline-flex items-center gap-2"><Logo size={28} /> ©</span>
          <span>{L.privacy}</span>
        </div>
      </footer>
    </div>
  );
}
