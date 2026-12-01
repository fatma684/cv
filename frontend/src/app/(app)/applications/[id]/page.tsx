'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { Bot, Download, FileUp, Plus } from 'lucide-react';
import { API_BASE, ApiError, apiFetch, getStoredToken } from '@/lib/api-client';
import { useI18n } from '@/providers/i18n-provider';

interface ChecklistItemRow {
  id: string;
  title: string;
  description?: string | null;
  category: string;
  isRequired: boolean;
  status: 'PENDING' | 'IN_PROGRESS' | 'UPLOADED' | 'VERIFIED' | 'REJECTED';
  comments?: string | null;
  document?: {
    id: string;
    originalFilename: string;
    sizeBytes: number;
  } | null;
}

interface FolderDetail {
  id: string;
  title: string;
  status: string;
  professionalField: string;
  institution?: string | null;
  company?: string | null;
  country: { code: string; nameFr: string };
  trainingType: { code: string; nameFr: string };
  language: { code: string; nativeName: string };
  checklist?: {
    id: string;
    title: string;
    progressPercent: number;
    items: ChecklistItemRow[];
  } | null;
}

export default function ApplicationFolderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { t } = useI18n();
  const [folder, setFolder] = useState<FolderDetail | null>(null);
  const [newItemTitle, setNewItemTitle] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(() => {
    apiFetch<FolderDetail>(`/applications/${id}`)
      .then(setFolder)
      .catch((err) => setError(err.message));
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const updateItem = async (
    itemId: string,
    payload: { status?: ChecklistItemRow['status']; comments?: string },
  ) => {
    await apiFetch(`/applications/${id}/checklist/items/${itemId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    load();
  };

  const uploadItemFile = async (itemId: string, file: File) => {
    setError('');
    try {
      const formData = new FormData();
      formData.append('file', file);
      await apiFetch(`/applications/${id}/checklist/items/${itemId}/upload`, {
        method: 'POST',
        body: formData,
      });
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur d'upload");
    }
  };

  const downloadPrivateDoc = async (docId: string, filename: string) => {
    const token = getStoredToken();
    const res = await fetch(`${API_BASE}/applications/documents/${docId}/download`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      credentials: 'include',
    });
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const addCustomItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newItemTitle.trim()) return;
    await apiFetch(`/applications/${id}/checklist/items`, {
      method: 'POST',
      body: JSON.stringify({ title: newItemTitle }),
    });
    setNewItemTitle('');
    load();
  };

  if (!folder) return <div className="text-sm text-slate-500">{t.common.loading}</div>;

  const progress = folder.checklist?.progressPercent ?? 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">{folder.title}</h1>
          <p className="mt-1 text-sm text-slate-500">
            {folder.country.nameFr} • {folder.trainingType.nameFr} • {folder.professionalField} •{' '}
            {folder.language.nativeName}
          </p>
        </div>
        <Link
          href={`/assistant?targetType=APPLICATION_FOLDER&targetId=${folder.id}`}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
        >
          <Bot className="h-4 w-4" /> Auditer le dossier avec IA
        </Link>
      </div>

      {error && <div className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</div>}

      <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between text-sm font-semibold">
          <span>{folder.checklist?.title}</span>
          <span className="text-brand-600">{progress}% complété</span>
        </div>
        <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
          <div className="h-full bg-brand-600 transition-all" style={{ width: `${progress}%` }} />
        </div>
      </div>

      <div className="space-y-3">
        {folder.checklist?.items.map((item) => (
          <div
            key={item.id}
            className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="max-w-xl">
                <div className="flex items-center gap-2 font-semibold">
                  <span>{item.title}</span>
                  {item.isRequired && (
                    <span className="rounded bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700 dark:bg-amber-900/40 dark:text-amber-300">
                      Requis
                    </span>
                  )}
                </div>
                {item.description && (
                  <p className="mt-1 text-xs text-slate-500">{item.description}</p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={item.status}
                  onChange={(e) =>
                    updateItem(item.id, {
                      status: e.target.value as ChecklistItemRow['status'],
                    })
                  }
                  className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium dark:border-slate-700 dark:bg-slate-800"
                >
                  <option value="PENDING">À faire</option>
                  <option value="IN_PROGRESS">En cours</option>
                  <option value="UPLOADED">Téléversé</option>
                  <option value="VERIFIED">Vérifié</option>
                  <option value="REJECTED">À refaire</option>
                </select>

                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800">
                  <FileUp className="h-3.5 w-3.5" />
                  <span>Joindre</span>
                  <input
                    type="file"
                    accept=".pdf,.docx,.png,.jpg,.jpeg"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void uploadItemFile(item.id, f);
                    }}
                  />
                </label>

                {item.document && (
                  <button
                    type="button"
                    onClick={() =>
                      downloadPrivateDoc(item.document!.id, item.document!.originalFilename)
                    }
                    className="inline-flex items-center gap-1 rounded-xl bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-200"
                  >
                    <Download className="h-3.5 w-3.5" /> {item.document.originalFilename}
                  </button>
                )}
              </div>
            </div>

            <div className="mt-3">
              <input
                type="text"
                placeholder="Commentaire ou note (ex: rendez-vous traduction le 15/01)..."
                defaultValue={item.comments || ''}
                onBlur={(e) => {
                  if (e.target.value !== (item.comments || '')) {
                    void updateItem(item.id, { comments: e.target.value });
                  }
                }}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs dark:border-slate-800 dark:bg-slate-950"
              />
            </div>
          </div>
        ))}
      </div>

      <form onSubmit={addCustomItem} className="flex gap-2">
        <input
          type="text"
          placeholder="Ajouter une pièce personnalisée à la checklist..."
          value={newItemTitle}
          onChange={(e) => setNewItemTitle(e.target.value)}
          className="flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
        />
        <button
          type="submit"
          className="inline-flex items-center gap-1 rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
        >
          <Plus className="h-4 w-4" /> Ajouter
        </button>
      </form>
    </div>
  );
}
