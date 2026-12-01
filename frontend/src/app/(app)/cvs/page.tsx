'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Download,
  FilePlus2,
  FileUp,
  Gauge,
  Trash2,
} from 'lucide-react';
import { API_BASE, ApiError, apiFetch, getStoredToken } from '@/lib/api-client';
import { useI18n } from '@/providers/i18n-provider';

interface CvSummary {
  id: string;
  title: string;
  targetRole?: string | null;
  languageCode: string;
  qualityScore?: number | null;
  atsScore?: number | null;
  updatedAt: string;
  _count?: { versions: number };
}

export default function CvsPage() {
  const { t } = useI18n();
  const router = useRouter();
  const [cvs, setCvs] = useState<CvSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [title, setTitle] = useState('');
  const [targetRole, setTargetRole] = useState('');
  const [languageCode, setLanguageCode] = useState('fr');
  const [importFile, setImportFile] = useState<File | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = () => {
    apiFetch<CvSummary[]>('/cvs')
      .then(setCvs)
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const created = await apiFetch<{ id: string }>('/cvs', {
        method: 'POST',
        body: JSON.stringify({
          title,
          targetRole,
          languageCode,
          currentData: {
            personalInfo: { fullName: '', email: '', phone: '', location: '' },
            summary: '',
            experiences: [],
            education: [],
            skills: [],
            languages: [],
            certifications: [],
          },
        }),
      });
      router.push(`/cvs/${created.id}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Erreur lors de la création');
    } finally {
      setBusy(false);
    }
  };

  const handleImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!importFile) return;
    setError('');
    setBusy(true);
    try {
      const formData = new FormData();
      formData.append('file', importFile);
      formData.append('languageCode', languageCode);
      const res = await apiFetch<{ cv: { id: string } }>('/cvs/import', {
        method: 'POST',
        body: formData,
      });
      router.push(`/cvs/${res.cv.id}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur d'import PDF/DOCX");
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadPdf = async (cv: CvSummary) => {
    const token = getStoredToken();
    const res = await fetch(`${API_BASE}/cvs/${cv.id}/export-pdf`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      credentials: 'include',
    });
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${cv.title.replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDelete = async (id: string) => {
    await apiFetch(`/cvs/${id}`, { method: 'DELETE' });
    load();
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold">{t.nav.cvs}</h1>
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 p-3 text-sm text-red-700 dark:bg-red-900/30 dark:text-red-300">
          {error}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <form
          onSubmit={handleCreate}
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
        >
          <h2 className="flex items-center gap-2 text-base font-semibold">
            <FilePlus2 className="h-5 w-5 text-brand-600" />
            Créer un CV structuré
          </h2>
          <input
            type="text"
            required
            placeholder="Titre (ex: Lebenslauf — Ausbildung Pflege)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-transparent px-3.5 py-2 text-sm dark:border-slate-700"
          />
          <div className="grid grid-cols-2 gap-3">
            <input
              type="text"
              placeholder="Poste / Formation visée"
              value={targetRole}
              onChange={(e) => setTargetRole(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-transparent px-3.5 py-2 text-sm dark:border-slate-700"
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
          </div>
          <button
            type="submit"
            disabled={busy}
            className="rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
          >
            Créer et éditer
          </button>
        </form>

        <form
          onSubmit={handleImport}
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
        >
          <h2 className="flex items-center gap-2 text-base font-semibold">
            <FileUp className="h-5 w-5 text-emerald-600" />
            Importer un CV (PDF / DOCX)
          </h2>
          <p className="text-xs text-slate-500">
            Le fichier original est stocké de manière privée sur MinIO et son contenu est extrait automatiquement.
          </p>
          <input
            type="file"
            accept=".pdf,.docx"
            required
            onChange={(e) => setImportFile(e.target.files?.[0] || null)}
            className="block w-full text-sm file:mr-4 file:rounded-lg file:border-0 file:bg-brand-50 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-brand-700"
          />
          <button
            type="submit"
            disabled={busy || !importFile}
            className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            Importer et analyser
          </button>
        </form>
      </div>

      {/* CV List */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {loading ? (
          <div className="text-sm text-slate-500">{t.common.loading}</div>
        ) : cvs.length === 0 ? (
          <div className="text-sm text-slate-500">Aucun CV pour le moment.</div>
        ) : (
          cvs.map((cv) => (
            <div
              key={cv.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <Link
                    href={`/cvs/${cv.id}`}
                    className="font-semibold hover:text-brand-600"
                  >
                    {cv.title}
                  </Link>
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-xs uppercase dark:bg-slate-800">
                    {cv.languageCode}
                  </span>
                </div>
                {cv.targetRole && (
                  <p className="mt-1 text-xs text-slate-500">{cv.targetRole}</p>
                )}
                <div className="mt-4 flex items-center gap-3 text-xs">
                  <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2.5 py-1 font-medium text-brand-700 dark:bg-brand-900/40 dark:text-brand-100">
                    <Gauge className="h-3.5 w-3.5" /> Qualité: {cv.qualityScore ?? 0}%
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 font-medium text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-200">
                    ATS: {cv.atsScore ?? 0}%
                  </span>
                </div>
              </div>
              <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3 dark:border-slate-800">
                <Link
                  href={`/cvs/${cv.id}`}
                  className="text-xs font-semibold text-brand-600 hover:underline"
                >
                  {t.common.edit} (v{cv._count?.versions ?? 1})
                </Link>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleDownloadPdf(cv)}
                    title={t.common.exportPdf}
                    className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    <Download className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(cv.id)}
                    title={t.common.delete}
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
