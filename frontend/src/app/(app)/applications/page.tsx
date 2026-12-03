'use client';

import { PageHeader } from '@/components/layout/page-header';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FolderPlus, Trash2 } from 'lucide-react';
import { ApiError, apiFetch } from '@/lib/api-client';
import { useI18n } from '@/providers/i18n-provider';

interface ReferencesResponse {
  countries: Array<{ id: string; code: string; nameFr: string; nameEn: string }>;
  trainingTypes: Array<{ id: string; code: string; nameFr: string }>;
  languages: Array<{ id: string; code: string; nativeName: string }>;
}

interface FolderRow {
  id: string;
  title: string;
  status: string;
  professionalField: string;
  institution?: string | null;
  company?: string | null;
  country: { code: string; nameFr: string };
  trainingType: { code: string; nameFr: string };
  language: { code: string; nativeName: string };
  checklist?: { progressPercent: number; _count?: { items: number } } | null;
}

export default function ApplicationsPage() {
  const { t } = useI18n();
  const router = useRouter();
  const [folders, setFolders] = useState<FolderRow[]>([]);
  const [refs, setRefs] = useState<ReferencesResponse>({
    countries: [],
    trainingTypes: [],
    languages: [],
  });
  const [form, setForm] = useState({
    title: '',
    countryId: '',
    trainingTypeId: '',
    languageId: '',
    professionalField: '',
    institution: '',
    company: '',
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = () => {
    apiFetch<FolderRow[]>('/applications').then(setFolders).catch(() => {});
  };

  useEffect(() => {
    load();
    apiFetch<ReferencesResponse>('/applications/references')
      .then((res) => {
        setRefs(res);
        setForm((prev) => ({
          ...prev,
          countryId: res.countries[0]?.id || '',
          trainingTypeId: res.trainingTypes[0]?.id || '',
          languageId: res.languages[0]?.id || '',
        }));
      })
      .catch(() => {});
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const created = await apiFetch<{ id: string }>('/applications', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      router.push(`/applications/${created.id}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Erreur de création');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (id: string) => {
    await apiFetch(`/applications/${id}`, { method: 'DELETE' });
    load();
  };

  return (
    <div className="flex flex-col gap-[22px]">
      <PageHeader title={t.nav.applications} />

      {error && <div className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</div>}

      <form
        onSubmit={handleCreate}
        className="space-y-4 card p-6"
      >
        <h2 className="flex items-center gap-2 text-base font-semibold">
          <FolderPlus className="h-5 w-5 text-brand-600" />
          Créer un dossier de candidature (Checklist générée automatiquement)
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <input
            type="text"
            required
            placeholder="Titre (ex: Ausbildung Pflege Berlin)"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            className="field"
          />
          <select
            required
            value={form.countryId}
            onChange={(e) => setForm({ ...form, countryId: e.target.value })}
            className="field"
          >
            {refs.countries.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nameFr} ({c.code})
              </option>
            ))}
          </select>
          <select
            required
            value={form.trainingTypeId}
            onChange={(e) => setForm({ ...form, trainingTypeId: e.target.value })}
            className="field"
          >
            {refs.trainingTypes.map((tt) => (
              <option key={tt.id} value={tt.id}>
                {tt.nameFr}
              </option>
            ))}
          </select>
          <select
            required
            value={form.languageId}
            onChange={(e) => setForm({ ...form, languageId: e.target.value })}
            className="field"
          >
            {refs.languages.map((l) => (
              <option key={l.id} value={l.id}>
                {l.nativeName}
              </option>
            ))}
          </select>
          <input
            type="text"
            required
            placeholder="Domaine professionnel"
            value={form.professionalField}
            onChange={(e) => setForm({ ...form, professionalField: e.target.value })}
            className="field"
          />
          <input
            type="text"
            placeholder="Établissement / Entreprise"
            value={form.company}
            onChange={(e) => setForm({ ...form, company: e.target.value })}
            className="field"
          />
        </div>
        <button
          type="submit"
          disabled={busy || !form.countryId}
          className="btn-primary"
        >
          Créer le dossier
        </button>
      </form>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {folders.length === 0 ? (
          <div className="text-sm text-slate-500">{t.dashboard.noFolders}</div>
        ) : (
          folders.map((folder) => {
            const pct = folder.checklist?.progressPercent ?? 0;
            return (
              <div
                key={folder.id}
                className="flex flex-col justify-between card p-5"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      href={`/applications/${folder.id}`}
                      className="font-semibold hover:text-brand-600"
                    >
                      {folder.title}
                    </Link>
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-xs dark:bg-slate-800">
                      {folder.country.code}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    {folder.trainingType.code} • {folder.professionalField}
                  </p>
                  <div className="mt-4">
                    <div className="flex justify-between text-xs font-medium">
                      <span>Checklist ({folder.checklist?._count?.items ?? 0})</span>
                      <span className="text-brand-600">{pct}%</span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div className="h-full bg-brand-600" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 dark:border-slate-800">
                  <Link
                    href={`/applications/${folder.id}`}
                    className="text-xs font-semibold text-brand-600 hover:underline"
                  >
                    Ouvrir la checklist
                  </Link>
                  <button
                    type="button"
                    onClick={() => handleDelete(folder.id)}
                    className="rounded-lg p-1.5 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
