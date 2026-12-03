'use client';

import { Logo } from '@/components/brand/logo';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Bell,
  BookOpen,
  Bot,
  CreditCard,
  GraduationCap,
  Inbox,
  Mic,
  Users,
  Zap,
  Briefcase,
  FileText,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  Moon,
  Shield,
  Sun,
  UserCircle,
  X,
} from 'lucide-react';
import { useTheme } from 'next-themes';
import { LOCALES } from '@/i18n/types';
import { apiFetch } from '@/lib/api-client';
import { useAuth } from '@/providers/auth-provider';
import { useI18n } from '@/providers/i18n-provider';

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, loading, logout } = useAuth();
  const { t, locale, setLocale } = useI18n();
  const { theme, setTheme } = useTheme();
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [newMatches, setNewMatches] = useState(0);
  const [usage, setUsage] = useState<{ monthlyAiQuota: number; monthlyAiUsed: number } | null>(null);
  const [notices, setNotices] = useState<Array<{ kind: string; count: number; href: string }>>([]);
  const [bellOpen, setBellOpen] = useState(false);

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/login');
    }
  }, [loading, user, router]);

  // Employer and university accounts have their own home.
  useEffect(() => {
    if (pathname !== '/dashboard') return;
    if (user?.role === 'EMPLOYER') router.replace('/employer');
    if (user?.role === 'UNIVERSITY') router.replace('/university');
  }, [user, pathname, router]);

  useEffect(() => {
    if (!user) return;
    setBellOpen(false);
    apiFetch<Array<{ kind: string; count: number; href: string }>>('/notifications')
      .then(setNotices)
      .catch(() => {});
    if (user.role === 'EMPLOYER' || user.role === 'UNIVERSITY') return;
    apiFetch<{ NEW: number }>('/jobs/stats')
      .then((s) => setNewMatches(s.NEW))
      .catch(() => {});
    apiFetch<{ monthlyAiQuota: number; monthlyAiUsed: number } | null>('/billing/usage')
      .then(setUsage)
      .catch(() => {});
  }, [user, pathname]);

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="text-sm font-medium text-slate-500">{t.common.loading}</div>
      </div>
    );
  }

  // Onboarding is a focused, full-screen flow.
  if (pathname === '/onboarding') {
    return <>{children}</>;
  }

  type NavItem = { href: string; label: string; icon: typeof Bot; badge?: number };
  // grouped like the CareerPilot design (Find / Apply / Grow / Account)
  const accountGroup = { name: t.nav.groupAccount, items: [{ href: '/profile', label: t.nav.profile, icon: UserCircle }] };
  const candidateGroups: Array<{ name: string; items: NavItem[] }> = [
    { name: t.nav.groupFind, items: [
      { href: '/dashboard', label: t.nav.dashboard, icon: LayoutDashboard },
      { href: '/jobs', label: t.nav.jobs, icon: Briefcase, badge: newMatches },
      { href: '/cvs', label: t.nav.cvs, icon: FileText },
    ] },
    { name: t.nav.groupApply, items: [
      { href: '/applications', label: t.nav.applications, icon: FolderKanban },
      { href: '/cover-letters', label: t.nav.coverLetters, icon: Mail },
      { href: '/autopilot', label: t.nav.autopilot, icon: Zap },
      { href: '/inbox', label: t.nav.inbox, icon: Inbox },
    ] },
    { name: t.nav.groupGrow, items: [
      { href: '/learning', label: t.nav.learning, icon: BookOpen },
      { href: '/interview', label: t.nav.interview, icon: Mic },
      { href: '/assistant', label: t.nav.assistant, icon: Bot },
    ] },
    { name: t.nav.groupAccount, items: [
      { href: '/billing', label: t.nav.billing, icon: CreditCard },
      { href: '/profile', label: t.nav.profile, icon: UserCircle },
    ] },
  ];
  // per role, like the design's side navigation
  const groups: Array<{ name: string; items: NavItem[] }> =
    user.role === 'EMPLOYER' ? [{ name: t.nav.groupHiring, items: [{ href: '/employer', label: t.nav.postings, icon: Users }] }, accountGroup]
    : user.role === 'UNIVERSITY' ? [{ name: t.nav.groupSchool, items: [{ href: '/university', label: t.nav.cohort, icon: GraduationCap }] }, accountGroup]
    : user.role === 'ADMIN' ? [{ name: t.nav.groupOps, items: [{ href: '/admin', label: t.nav.admin, icon: Shield }] }, ...candidateGroups]
    : candidateGroups;
  const isCandidate = user.role === 'USER' || user.role === 'ADMIN';
  const noticeCount = notices.reduce((n, x) => n + x.count, 0);
  const usagePct = usage && usage.monthlyAiQuota > 0 ? Math.min(100, Math.round((usage.monthlyAiUsed / usage.monthlyAiQuota) * 100)) : 0;

  const handleLogout = async () => {
    await logout();
    router.push('/login');
  };

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 start-0 z-40 flex w-64 flex-col border-e border-slate-200 bg-slate-50 transition-transform duration-200 dark:border-slate-800 dark:bg-slate-900 lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full rtl:translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5 dark:border-slate-800">
          <Link href="/dashboard" aria-label={t.appName} className="flex items-center">
            <Logo size={32} />
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close menu"
            className="rounded-lg p-1 hover:bg-slate-100 dark:hover:bg-slate-800 lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav aria-label="App" className="flex flex-1 flex-col gap-3.5 overflow-y-auto px-3 py-4">
          {groups.map((g) => (
            <div key={g.name} className="flex flex-col gap-0.5">
              <span className="px-3 pb-1.5 text-xs font-semibold text-slate-500">{g.name}</span>
              {g.items.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? 'page' : undefined}
                    onClick={() => setSidebarOpen(false)}
                    className={`flex min-h-[40px] items-center gap-2.5 rounded-[10px] px-3 text-[14.5px] transition-colors ${
                      active
                        ? 'bg-brand-50 font-semibold text-ink dark:bg-brand-900/40 dark:text-brand-100'
                        : 'font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={1.8} />
                    <span className="flex-1">{item.label}</span>
                    {!!item.badge && (
                      <span className="rounded-full bg-brand-600 px-[7px] py-px font-mono text-xs text-white">{item.badge}</span>
                    )}
                  </Link>
                );
              })}
            </div>
          ))}

          {isCandidate && <Link
            href="/billing"
            className="mt-auto flex flex-col gap-2 rounded-[14px] border border-slate-200 bg-white p-3.5 text-ink transition-shadow hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
          >
            <span className="flex justify-between">
              <strong className="text-sm">{t.nav.plan} {user.subscription?.plan || 'FREE'}</strong>
            </span>
            {usage && (
              <>
                <span className="text-[13px] text-slate-600 dark:text-slate-300">
                  {t.nav.aiUses} : <span className="font-mono">{usage.monthlyAiUsed} / {usage.monthlyAiQuota}</span>
                </span>
                <span className="block h-1.5 w-full rounded bg-slate-100 dark:bg-slate-800">
                  <span className="block h-1.5 rounded bg-brand-600" style={{ width: `${usagePct}%` }} />
                </span>
              </>
            )}
          </Link>}
        </nav>

        <div className="border-t border-slate-200 p-4 dark:border-slate-800">
          <div className="mb-3 rounded-xl bg-slate-100 p-3 text-xs dark:bg-slate-800">
            <div className="font-semibold">
              {user.profile?.firstName} {user.profile?.lastName}
            </div>
            <div className="truncate text-slate-500 dark:text-slate-400">
              {user.email}
            </div>
            <div className="mt-1 inline-block rounded bg-brand-100 px-1.5 py-0.5 text-[10px] font-bold text-brand-700 dark:bg-brand-900 dark:text-brand-100">
              {user.subscription?.plan || 'FREE'} • {user.role}
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
          >
            <LogOut className="h-4 w-4" />
            <span>{t.nav.logout}</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex flex-1 flex-col min-w-0">
        <header className="flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6 dark:border-slate-800 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open menu"
            className="rounded-lg p-2 hover:bg-slate-100 dark:hover:bg-slate-800 lg:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="hidden text-sm text-slate-500 dark:text-slate-400 lg:block">
            {t.tagline}
          </div>
          <div className="flex items-center gap-3">
            <div className="relative">
              <button
                type="button"
                onClick={() => setBellOpen((o) => !o)}
                aria-expanded={bellOpen}
                aria-label={`${t.nav.notifications}${noticeCount ? ` (${noticeCount})` : ''}`}
                className="relative rounded-lg border border-slate-200 p-2 hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
              >
                <Bell className="h-4 w-4" />
                {noticeCount > 0 && <span className="absolute -end-1.5 -top-1.5 rounded-full bg-brand-600 px-1.5 font-mono text-[11px] text-white">{noticeCount}</span>}
              </button>
              {bellOpen && (
                <div className="absolute end-0 z-30 mt-2 w-72 rounded-2xl border border-slate-200 bg-white p-2 shadow-lg dark:border-slate-800 dark:bg-slate-900">
                  {notices.length === 0 && <p className="p-3 text-sm text-slate-600 dark:text-slate-400">{t.nav.noNotifications}</p>}
                  {notices.map((n) => (
                    <Link key={n.kind} href={n.href} className="block rounded-xl p-3 text-sm hover:bg-slate-100 dark:hover:bg-slate-800">
                      {(t.notify[n.kind as keyof typeof t.notify] ?? n.kind).replace('{n}', String(n.count))}
                    </Link>
                  ))}
                </div>
              )}
            </div>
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
              aria-label="Toggle theme"
              className="rounded-lg border border-slate-200 p-2 hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4 text-amber-400" />
              ) : (
                <Moon className="h-4 w-4 text-slate-700" />
              )}
            </button>
          </div>
        </header>

        <main className="flex-1 bg-slate-100 p-4 sm:px-8 sm:py-7 dark:bg-slate-950">{children}</main>
      </div>
    </div>
  );
}
