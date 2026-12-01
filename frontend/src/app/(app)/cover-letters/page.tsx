'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Download, MailPlus, Trash2 } from 'lucide-react';
import { API_BASE, ApiError, apiFetch, getStoredToken } from '@/lib/api-client';
import { useI18n } from '@/providers/i18n-provider';

interface CoverLetterRow {
  id: string;
  title: string;
  recipientCompany?: string | null;
  recipientRole?: string | null;
  languageCode: string;
  tone: string;
  updatedAt: string;
}

export default function CoverLettersPage() {
  const { t } = useI18n();
  const router = useRouter();
  const [letters, setLetters] = useState<CoverLetterRow[]>([]);
  const [title, setTitle] = useState('');
  const [recipientCompany, setRecipientCompany] = useState('');
  const [recipientRole, setRecipientRole] = useState('');
  const [languageCode, setLanguageCode] = useState('fr');
  const [tone, setTone] = useState('professional');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = () => {
    apiFetch<CoverLetterRow[]>('/cover-letters').then(setLetters).catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const created = await apiFetch<{ id: string }>('/cover-letters/generate', {
        method: 'POST',
        body: JSON.stringify({
          title,
          recipientCompany,
          recipientRole,
          languageCode,
          tone,
        }),
      });
      router.push(`/cover-letters/${created.id}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Erreur de génération');
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadPdf = async (letter: CoverLetterRow) => {
    const token = getStoredToken();
    const res = await fetch(`${API_BASE}/cover-letters/${letter.id}/export-pdf`, {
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

  const handleDelete = async (id: string) => {
    await apiFetch(`/cover-letters/${id}`, { method: 'DELETE' });
    load();
  };

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-bold">{t.nav.coverLetters}</h1>

      {error && <div className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</div>}

      <form
        onSubmit={handleGenerate}
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
      >
        <h2 className="flex items-center gap-2 text-base font-semibold">
          <MailPlus className="h-5 w-5 text-brand-600" />
          Générer une lettre de motivation personnalisée
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <input
            type="text"
            required
            placeholder="Titre (ex: Motivationsschreiben)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="rounded-xl border border-slate-300 bg-transparent px-3 py-2 text-sm dark:border-slate-700"
          />
          <input
            type="text"
            placeholder="Entreprise / Établissement"
            value={recipientCompany}
            onChange={(e) => setRecipientCompany(e.target.value)}
            className="rounded-xl border border-slate-300 bg-transparent px-3 py-2 text-sm dark:border-slate-700"
          />
          <input
            type="text"
            placeholder="Poste / Formation"
            value={recipientRole}
            onChange={(e) => setRecipientRole(e.target.value)}
            className="rounded-xl border border-slate-300 bg-transparent px-3 py-2 text-sm dark:border-slate-700"
          />
          <select
            value={languageCode}
            onChange={(e) => setLanguageCode(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
          >
            <option value="fr">Français</option>
            <option value="de">Deutsch</option>
            <option value="en">English</option>
            <option value="ar">العربية</option>
          </select>
          <select
            value={tone}
            onChange={(e) => setTone(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
          >
            <option value="professional">Professionnel</option>
            <option value="formal">Formel</option>
            <option value="enthusiastic">Enthousiaste</option>
          </select>
        </div>
        <button
          type="submit"
          disabled={busy}
          className="rounded-xl bg-brand-600 px-5 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
        >
          Générer et éditer
        </button>
      </form>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {letters.length === 0 ? (
          <div className="text-sm text-slate-500">Aucune lettre pour le moment.</div>
        ) : (
          letters.map((letter) => (
            <div
              key={letter.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <Link
                    href={`/cover-letters/${letter.id}`}
                    className="font-semibold hover:text-brand-600"
                  >
                    {letter.title}
                  </Link>
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-xs uppercase dark:bg-slate-800">
                    {letter.languageCode}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  {letter.recipientCompany || '—'} • {letter.recipientRole || '—'}
                </p>
              </div>
              <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3 dark:border-slate-800">
                <Link
                  href={`/cover-letters/${letter.id}`}
                  className="text-xs font-semibold text-brand-600 hover:underline"
                >
                  {t.common.edit}
                </Link>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => handleDownloadPdf(letter)}
                    className="rounded-lg p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <Download className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(letter.id)}
                    className="rounded-lg p-1.5 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
