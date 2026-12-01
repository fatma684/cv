'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { Bot, Download } from 'lucide-react';
import { API_BASE, ApiError, apiFetch, getStoredToken } from '@/lib/api-client';
import { useI18n } from '@/providers/i18n-provider';

interface CoverLetterDetail {
  id: string;
  title: string;
  recipientCompany?: string;
  recipientRole?: string;
  languageCode: string;
  tone: string;
  content: string;
}

export default function CoverLetterDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { t } = useI18n();
  const [letter, setLetter] = useState<CoverLetterDetail | null>(null);
  const [saved, setSaved] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(() => {
    apiFetch<CoverLetterDetail>(`/cover-letters/${id}`)
      .then(setLetter)
      .catch((err) => setError(err.message));
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!letter) return;
    setSaved('');
    setError('');
    try {
      await apiFetch(`/cover-letters/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          title: letter.title,
          recipientCompany: letter.recipientCompany,
          recipientRole: letter.recipientRole,
          languageCode: letter.languageCode,
          tone: letter.tone,
          content: letter.content,
        }),
      });
      setSaved('Lettre enregistrée.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Erreur');
    }
  };

  const handleExportPdf = async () => {
    if (!letter) return;
    const token = getStoredToken();
    const res = await fetch(`${API_BASE}/cover-letters/${id}/export-pdf`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      credentials: 'include',
    });
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${letter.title.replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!letter) return <div className="text-sm text-slate-500">{t.common.loading}</div>;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold">{letter.title}</h1>
        <div className="flex gap-2">
          <Link
            href={`/assistant?targetType=COVER_LETTER&targetId=${id}`}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
          >
            <Bot className="h-4 w-4" /> Corriger / Traduire avec IA
          </Link>
          <button
            type="button"
            onClick={handleExportPdf}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium hover:bg-slate-50 dark:border-slate-700"
          >
            <Download className="h-4 w-4" /> {t.common.exportPdf}
          </button>
        </div>
      </div>

      {saved && <div className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">{saved}</div>}
      {error && <div className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</div>}

      <form
        onSubmit={handleSave}
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <input
            type="text"
            value={letter.title}
            onChange={(e) => setLetter({ ...letter, title: e.target.value })}
            className="rounded-xl border border-slate-300 bg-transparent px-3 py-2 text-sm dark:border-slate-700"
          />
          <input
            type="text"
            placeholder="Entreprise"
            value={letter.recipientCompany || ''}
            onChange={(e) => setLetter({ ...letter, recipientCompany: e.target.value })}
            className="rounded-xl border border-slate-300 bg-transparent px-3 py-2 text-sm dark:border-slate-700"
          />
          <input
            type="text"
            placeholder="Poste"
            value={letter.recipientRole || ''}
            onChange={(e) => setLetter({ ...letter, recipientRole: e.target.value })}
            className="rounded-xl border border-slate-300 bg-transparent px-3 py-2 text-sm dark:border-slate-700"
          />
          <select
            value={letter.languageCode}
            onChange={(e) => setLetter({ ...letter, languageCode: e.target.value })}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
          >
            <option value="fr">Français</option>
            <option value="de">Deutsch</option>
            <option value="en">English</option>
            <option value="ar">العربية</option>
          </select>
        </div>
        <textarea
          rows={14}
          value={letter.content}
          onChange={(e) => setLetter({ ...letter, content: e.target.value })}
          className="w-full rounded-xl border border-slate-300 bg-transparent p-4 text-sm leading-relaxed dark:border-slate-700"
        />
        <button
          type="submit"
          className="rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-700"
        >
          {t.common.save}
        </button>
      </form>
    </div>
  );
}
