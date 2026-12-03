'use client';

import Link from 'next/link';
import { ChevronLeft } from 'lucide-react';
import { Logo } from '@/components/brand/logo';
import { useI18n } from '@/providers/i18n-provider';

/** Design "Log in / sign up": form column on paper, dark brand panel beside it. */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  const { t } = useI18n();
  return (
    <div className="flex min-h-screen flex-wrap bg-slate-100 text-ink dark:bg-slate-950 dark:text-slate-100">
      <main className="flex flex-[1_1_520px] flex-col gap-6 px-6 py-8">
        <Link href="/" className="inline-flex min-h-[44px] items-center gap-2 self-start rounded-[10px] px-3 font-semibold hover:bg-slate-200 dark:hover:bg-slate-800">
          <ChevronLeft className="h-[18px] w-[18px] rtl:rotate-180" aria-hidden />
          {t.appName}
        </Link>
        <div className="flex flex-1 items-center justify-center">
          <div className="flex w-full max-w-[420px] flex-col gap-5">
            <Logo size={52} />
            {children}
          </div>
        </div>
      </main>
      <aside className="flex flex-[1_1_420px] flex-col justify-center gap-7 bg-ink bg-[radial-gradient(ellipse_70%_50%_at_70%_30%,rgba(46,98,240,.3),transparent_70%)] px-12 py-14 text-slate-100">
        <p className="max-w-[460px] font-display text-[32px] font-bold leading-[1.15]">{t.landing.title}</p>
        <ul className="flex flex-col gap-3 text-[15px] text-[#D9DDE5]">
          {t.landing.features.map((f) => (
            <li key={f.title}>{f.title}</li>
          ))}
        </ul>
      </aside>
    </div>
  );
}
