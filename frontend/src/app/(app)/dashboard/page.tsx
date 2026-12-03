'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Bot,
  FileText,
  FolderKanban,
  Gauge,
  Mail,
  Plus,
  Sparkles,
} from 'lucide-react';
import { DashboardMatches } from '@/components/jobs/dashboard-matches';
import { apiFetch } from '@/lib/api-client';
import { useAuth } from '@/providers/auth-provider';
import { useI18n } from '@/providers/i18n-provider';

interface DashboardSummary {
  stats: {
    totalCvs: number;
    totalCoverLetters: number;
    activeFolders: number;
    avgAtsScore: number;
  };
  folders: Array<{
    id: string;
    title: string;
    status: string;
    professionalField: string;
    progressPercent: number;
    country: { code: string; nameFr: string; nameEn: string; nameDe: string; nameAr: string };
    trainingType: { code: string; nameFr: string };
  }>;
  recentAnalyses: Array<{
    id: string;
    targetType: string;
    actionType: string;
    status: string;
    explanation: string;
    createdAt: string;
  }>;
  subscription: {
    plan: string;
    monthlyAiQuota: number;
    monthlyAiUsed: number;
  } | null;
}

export default function DashboardPage() {
  const { user } = useAuth();
  const { t } = useI18n();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<DashboardSummary>('/dashboard/summary')
      .then(setSummary)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const stats = summary?.stats ?? {
    totalCvs: 0,
    totalCoverLetters: 0,
    activeFolders: 0,
    avgAtsScore: 0,
  };

  const statCards = [
    { label: t.dashboard.totalCvs, value: stats.totalCvs, icon: FileText },
    { label: t.dashboard.totalLetters, value: stats.totalCoverLetters, icon: Mail },
    { label: t.dashboard.activeFolders, value: stats.activeFolders, icon: FolderKanban },
    { label: t.dashboard.avgScore, value: `${stats.avgAtsScore}%`, icon: Gauge },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1.5">
          <h1 className="text-[32px]">
            {t.dashboard.welcome}, {user?.profile?.firstName || user?.email}
          </h1>
          <p className="text-slate-600 dark:text-slate-400">
            {t.dashboard.subtitle}
          </p>
        </div>
        <Link href="/jobs" className="btn-primary">{t.jobs.seeAll}</Link>
      </div>

      <DashboardMatches />

      {/* Stat Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="card p-5"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-slate-500 dark:text-slate-400">
                  {card.label}
                </span>
                <Icon className="h-5 w-5 text-slate-500" aria-hidden />
              </div>
              <div className="mt-3 font-mono text-3xl font-semibold">
                {loading ? '—' : card.value}
              </div>
            </div>
          );
        })}
      </div>

      {/* Quick Actions */}
      <div className="card p-6">
        <h2 className="text-[17px] font-semibold">{t.dashboard.quickActions}</h2>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link href="/cvs" className="btn-primary">
            <Plus className="h-4 w-4" /> {t.dashboard.newCv}
          </Link>
          <Link
            href="/cover-letters"
            className="btn-secondary"
          >
            <Mail className="h-4 w-4" /> {t.dashboard.newLetter}
          </Link>
          <Link
            href="/applications"
            className="btn-secondary"
          >
            <FolderKanban className="h-4 w-4" /> {t.dashboard.newFolder}
          </Link>
          <Link
            href="/assistant"
            className="btn-primary"
          >
            <Bot className="h-4 w-4" /> {t.dashboard.openAssistant}
          </Link>
        </div>
      </div>

      {/* Folder Progress & Recent AI Analyses */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card p-6">
          <h2 className="text-[17px] font-semibold">{t.dashboard.folderProgress}</h2>
          <div className="mt-4 space-y-4">
            {!summary || summary.folders.length === 0 ? (
              <p className="text-sm text-slate-500">{t.dashboard.noFolders}</p>
            ) : (
              summary.folders.map((folder) => (
                <Link
                  key={folder.id}
                  href={`/applications/${folder.id}`}
                  className="block rounded-xl border border-slate-100 p-4 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/50"
                >
                  <div className="flex items-center justify-between text-sm font-medium">
                    <span>{folder.title}</span>
                    <span className="text-brand-600">{folder.progressPercent}%</span>
                  </div>
                  <div className="mt-1 text-xs text-slate-500">
                    {folder.country.nameFr} • {folder.trainingType.code} • {folder.professionalField}
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full bg-brand-600 transition-all"
                      style={{ width: `${folder.progressPercent}%` }}
                    />
                  </div>
                </Link>
              ))
            )}
          </div>
        </div>

        <div className="card p-6">
          <h2 className="flex items-center gap-2 text-[17px] font-semibold">
            <Sparkles className="h-4 w-4 text-brand-500" />
            {t.dashboard.recentAnalyses}
          </h2>
          <div className="mt-4 space-y-3">
            {!summary || summary.recentAnalyses.length === 0 ? (
              <p className="text-sm text-slate-500">
                Aucune analyse IA enregistrée pour le moment.
              </p>
            ) : (
              summary.recentAnalyses.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-slate-100 p-3 text-sm dark:border-slate-800"
                >
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span>
                      {item.targetType} • {item.actionType}
                    </span>
                    <span className="rounded bg-slate-100 px-2 py-0.5 dark:bg-slate-800">
                      {item.status}
                    </span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs text-slate-600 dark:text-slate-400">
                    {item.explanation}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
