'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { Bot, Download } from 'lucide-react';
import { ApiError, apiFetch, downloadFile } from '@/lib/api-client';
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

  const handleExport = (ext: 'pdf' | 'docx') => {
    if (!letter) return;
    downloadFile(`/cover-letters/${id}/export-${ext}`, letter.title || 'cover-letter', ext).catch((e) =>
      setError(e instanceof ApiError ? e.message : String(e)),
    );
  };

  if (!letter) return <div className="text-sm text-slate-500">{t.common.loading}</div>;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl sm:text-[32px]">{letter.title}</h1>
        <div className="flex gap-2">
          <Link
            href={`/assistant?targetType=COVER_LETTER&targetId=${id}`}
            className="btn-primary"
          >
            <Bot className="h-4 w-4" /> Corriger / Traduire avec IA
          </Link>
          <button type="button" onClick={() => handleExport('pdf')} className="btn-secondary">
            <Download className="h-4 w-4" aria-hidden /> {t.common.exportPdf}
          </button>
          <button type="button" onClick={() => handleExport('docx')} className="btn-secondary">
            <Download className="h-4 w-4" aria-hidden /> {t.common.exportWord}
          </button>
        </div>
      </div>

      {saved && <div className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">{saved}</div>}
      {error && <div className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</div>}

      <form
        onSubmit={handleSave}
        className="space-y-4 card p-6"
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <input
            type="text"
            value={letter.title}
            onChange={(e) => setLetter({ ...letter, title: e.target.value })}
            className="field"
          />
          <input
            type="text"
            placeholder="Entreprise"
            value={letter.recipientCompany || ''}
            onChange={(e) => setLetter({ ...letter, recipientCompany: e.target.value })}
            className="field"
          />
          <input
            type="text"
            placeholder="Poste"
            value={letter.recipientRole || ''}
            onChange={(e) => setLetter({ ...letter, recipientRole: e.target.value })}
            className="field"
          />
          <select
            value={letter.languageCode}
            onChange={(e) => setLetter({ ...letter, languageCode: e.target.value })}
            className="field"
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
          className="field leading-relaxed"
        />
        <button
          type="submit"
          className="btn-primary"
        >
          {t.common.save}
        </button>
      </form>
    </div>
  );
}
