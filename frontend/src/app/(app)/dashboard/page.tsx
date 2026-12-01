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
    { label: t.dashboard.totalCvs, value: stats.totalCvs, icon: FileText, color: 'text-brand-600' },
    { label: t.dashboard.totalLetters, value: stats.totalCoverLetters, icon: Mail, color: 'text-indigo-600' },
    { label: t.dashboard.activeFolders, value: stats.activeFolders, icon: FolderKanban, color: 'text-emerald-600' },
    { label: t.dashboard.avgScore, value: `${stats.avgAtsScore}%`, icon: Gauge, color: 'text-amber-600' },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">
            {t.dashboard.welcome}, {user?.profile?.firstName || user?.email}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {t.dashboard.subtitle}
          </p>
        </div>
        {summary?.subscription && (
          <div className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs dark:border-slate-800 dark:bg-slate-900">
            <span className="font-semibold">Quota IA :</span>{' '}
            {summary.subscription.monthlyAiUsed} / {summary.subscription.monthlyAiQuota} ({summary.subscription.plan})
          </div>
        )}
      </div>

      {/* Stat Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-slate-500 dark:text-slate-400">
                  {card.label}
                </span>
                <Icon className={`h-5 w-5 ${card.color}`} />
              </div>
              <div className="mt-3 text-3xl font-bold">
                {loading ? '—' : card.value}
              </div>
            </div>
          );
        })}
      </div>

      {/* Quick Actions */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-base font-semibold">{t.dashboard.quickActions}</h2>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link
            href="/cvs"
            className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-700"
          >
            <Plus className="h-4 w-4" /> {t.dashboard.newCv}
          </Link>
          <Link
            href="/cover-letters"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            <Mail className="h-4 w-4" /> {t.dashboard.newLetter}
          </Link>
          <Link
            href="/applications"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            <FolderKanban className="h-4 w-4" /> {t.dashboard.newFolder}
          </Link>
          <Link
            href="/assistant"
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-indigo-700"
          >
            <Bot className="h-4 w-4" /> {t.dashboard.openAssistant}
          </Link>
        </div>
      </div>

      {/* Folder Progress & Recent AI Analyses */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-base font-semibold">{t.dashboard.folderProgress}</h2>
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

        <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="flex items-center gap-2 text-base font-semibold">
            <Sparkles className="h-4 w-4 text-indigo-500" />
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
