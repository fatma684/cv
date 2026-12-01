'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import {
  Bot,
  Download,
  History,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { API_BASE, ApiError, apiFetch, getStoredToken } from '@/lib/api-client';
import { useI18n } from '@/providers/i18n-provider';

interface CvData {
  personalInfo: {
    fullName: string;
    email: string;
    phone?: string;
    location?: string;
    linkedin?: string;
  };
  summary: string;
  experiences: Array<{
    title: string;
    company: string;
    startDate: string;
    endDate?: string;
    description: string;
  }>;
  education: Array<{
    degree: string;
    institution: string;
    startDate: string;
    endDate?: string;
  }>;
  skills: string[];
  languages: Array<{ name: string; level: string }>;
  certifications: string[];
}

interface CvRecord {
  id: string;
  title: string;
  targetRole?: string;
  languageCode: string;
  qualityScore?: number;
  atsScore?: number;
  currentData: CvData;
  versions: Array<{
    id: string;
    versionNumber: number;
    summaryNote?: string;
    qualityScore?: number;
    atsScore?: number;
    createdAt: string;
  }>;
}

interface AnalysisReport {
  qualityScore: number;
  atsScore: number;
  strengths: string[];
  issues: string[];
  recommendations: string[];
  missingKeywords: string[];
}

export default function CvDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { t } = useI18n();
  const [cv, setCv] = useState<CvRecord | null>(null);
  const [data, setData] = useState<CvData | null>(null);
  const [title, setTitle] = useState('');
  const [targetRole, setTargetRole] = useState('');
  const [languageCode, setLanguageCode] = useState('fr');
  const [jobDesc, setJobDesc] = useState('');
  const [report, setReport] = useState<AnalysisReport | null>(null);
  const [statusMsg, setStatusMsg] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(() => {
    apiFetch<CvRecord>(`/cvs/${id}`)
      .then((res) => {
        setCv(res);
        setTitle(res.title);
        setTargetRole(res.targetRole || '');
        setLanguageCode(res.languageCode);
        setData({
          personalInfo: res.currentData?.personalInfo || { fullName: '', email: '' },
          summary: res.currentData?.summary || '',
          experiences: res.currentData?.experiences || [],
          education: res.currentData?.education || [],
          skills: res.currentData?.skills || [],
          languages: res.currentData?.languages || [],
          certifications: res.currentData?.certifications || [],
        });
      })
      .catch((err) => setError(err.message));
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data) return;
    setError('');
    setStatusMsg('');
    try {
      await apiFetch(`/cvs/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          title,
          targetRole,
          languageCode,
          currentData: data,
          createVersion: true,
          summaryNote: 'Édition manuelle',
        }),
      });
      setStatusMsg('CV enregistré et nouvelle version archivée.');
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Erreur de sauvegarde');
    }
  };

  const handleAnalyze = async () => {
    const res = await apiFetch<AnalysisReport>(`/cvs/${id}/analyze`, {
      method: 'POST',
      body: JSON.stringify({ jobDescription: jobDesc }),
    });
    setReport(res);
    load();
  };

  const handleRestore = async (versionId: string) => {
    await apiFetch(`/cvs/${id}/restore/${versionId}`, { method: 'POST' });
    setStatusMsg('Version restaurée.');
    load();
  };

  const handleExportPdf = async () => {
    const token = getStoredToken();
    const res = await fetch(`${API_BASE}/cvs/${id}/export-pdf`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      credentials: 'include',
    });
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${title.replace(/[^a-zA-Z0-9_-]/g, '_') || 'cv'}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!cv || !data) {
    return <div className="text-sm text-slate-500">{t.common.loading}</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">{cv.title}</h1>
          <p className="text-xs text-slate-500">
            Qualité : {cv.qualityScore ?? 0}% • ATS : {cv.atsScore ?? 0}%
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href={`/assistant?targetType=CV&targetId=${id}`}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
          >
            <Bot className="h-4 w-4" /> Corriger / Traduire avec IA
          </Link>
          <button
            type="button"
            onClick={handleExportPdf}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            <Download className="h-4 w-4" /> {t.common.exportPdf}
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300">
          {statusMsg}
        </div>
      )}
      {error && <div className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</div>}

      <div className="grid gap-6 lg:grid-cols-3">
        <form onSubmit={handleSave} className="space-y-6 lg:col-span-2">
          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="font-semibold">Métadonnées & Coordonnées</h2>
            <div className="grid gap-3 sm:grid-cols-3">
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Titre du CV"
                className="rounded-xl border border-slate-300 bg-transparent px-3 py-2 text-sm dark:border-slate-700"
              />
              <input
                type="text"
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value)}
                placeholder="Poste ciblé"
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
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                type="text"
                placeholder="Nom complet"
                value={data.personalInfo.fullName}
                onChange={(e) =>
                  setData({
                    ...data,
                    personalInfo: { ...data.personalInfo, fullName: e.target.value },
                  })
                }
                className="rounded-xl border border-slate-300 bg-transparent px-3 py-2 text-sm dark:border-slate-700"
              />
              <input
                type="email"
                placeholder="Email"
                value={data.personalInfo.email}
                onChange={(e) =>
                  setData({
                    ...data,
                    personalInfo: { ...data.personalInfo, email: e.target.value },
                  })
                }
                className="rounded-xl border border-slate-300 bg-transparent px-3 py-2 text-sm dark:border-slate-700"
              />
              <input
                type="text"
                placeholder="Téléphone"
                value={data.personalInfo.phone || ''}
                onChange={(e) =>
                  setData({
                    ...data,
                    personalInfo: { ...data.personalInfo, phone: e.target.value },
                  })
                }
                className="rounded-xl border border-slate-300 bg-transparent px-3 py-2 text-sm dark:border-slate-700"
              />
              <input
                type="text"
                placeholder="Ville / Pays"
                value={data.personalInfo.location || ''}
                onChange={(e) =>
                  setData({
                    ...data,
                    personalInfo: { ...data.personalInfo, location: e.target.value },
                  })
                }
                className="rounded-xl border border-slate-300 bg-transparent px-3 py-2 text-sm dark:border-slate-700"
              />
            </div>
            <textarea
              rows={3}
              placeholder="Résumé professionnel"
              value={data.summary}
              onChange={(e) => setData({ ...data, summary: e.target.value })}
              className="w-full rounded-xl border border-slate-300 bg-transparent px-3 py-2 text-sm dark:border-slate-700"
            />
          </div>

          {/* Experiences */}
          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold">Expériences</h2>
              <button
                type="button"
                onClick={() =>
                  setData({
                    ...data,
                    experiences: [
                      ...data.experiences,
                      { title: '', company: '', startDate: '', endDate: '', description: '' },
                    ],
                  })
                }
                className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-medium dark:bg-slate-800"
              >
                <Plus className="h-3.5 w-3.5" /> Ajouter
              </button>
            </div>
            {data.experiences.map((exp, idx) => (
              <div key={idx} className="space-y-2 rounded-xl border border-slate-100 p-4 dark:border-slate-800">
                <div className="flex items-center justify-between gap-2">
                  <input
                    type="text"
                    placeholder="Intitulé du poste"
                    value={exp.title}
                    onChange={(e) => {
                      const next = [...data.experiences];
                      next[idx] = { ...exp, title: e.target.value };
                      setData({ ...data, experiences: next });
                    }}
                    className="flex-1 rounded-lg border border-slate-300 bg-transparent px-3 py-1.5 text-sm dark:border-slate-700"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setData({
                        ...data,
                        experiences: data.experiences.filter((_, i) => i !== idx),
                      })
                    }
                    className="text-red-500"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="text"
                    placeholder="Entreprise"
                    value={exp.company}
                    onChange={(e) => {
                      const next = [...data.experiences];
                      next[idx] = { ...exp, company: e.target.value };
                      setData({ ...data, experiences: next });
                    }}
                    className="rounded-lg border border-slate-300 bg-transparent px-3 py-1.5 text-sm dark:border-slate-700"
                  />
                  <input
                    type="text"
                    placeholder="Début (2023-01)"
                    value={exp.startDate}
                    onChange={(e) => {
                      const next = [...data.experiences];
                      next[idx] = { ...exp, startDate: e.target.value };
                      setData({ ...data, experiences: next });
                    }}
                    className="rounded-lg border border-slate-300 bg-transparent px-3 py-1.5 text-sm dark:border-slate-700"
                  />
                  <input
                    type="text"
                    placeholder="Fin"
                    value={exp.endDate || ''}
                    onChange={(e) => {
                      const next = [...data.experiences];
                      next[idx] = { ...exp, endDate: e.target.value };
                      setData({ ...data, experiences: next });
                    }}
                    className="rounded-lg border border-slate-300 bg-transparent px-3 py-1.5 text-sm dark:border-slate-700"
                  />
                </div>
                <textarea
                  rows={2}
                  placeholder="Réalisations et impact chiffré"
                  value={exp.description}
                  onChange={(e) => {
                    const next = [...data.experiences];
                    next[idx] = { ...exp, description: e.target.value };
                    setData({ ...data, experiences: next });
                  }}
                  className="w-full rounded-lg border border-slate-300 bg-transparent px-3 py-1.5 text-sm dark:border-slate-700"
                />
              </div>
            ))}
          </div>

          {/* Skills & Languages */}
          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="font-semibold">Compétences & Langues</h2>
            <input
              type="text"
              placeholder="Compétences séparées par des virgules (Docker, Python, Soins infirmiers...)"
              value={data.skills.join(', ')}
              onChange={(e) =>
                setData({
                  ...data,
                  skills: e.target.value
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean),
                })
              }
              className="w-full rounded-xl border border-slate-300 bg-transparent px-3 py-2 text-sm dark:border-slate-700"
            />
            <input
              type="text"
              placeholder="Langues (ex: Français:C2, Allemand:B2, Anglais:C1)"
              value={data.languages.map((l) => `${l.name}:${l.level}`).join(', ')}
              onChange={(e) =>
                setData({
                  ...data,
                  languages: e.target.value
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean)
                    .map((pair) => {
                      const [name, level] = pair.split(':');
                      return { name: (name || '').trim(), level: (level || 'B1').trim() };
                    }),
                })
              }
              className="w-full rounded-xl border border-slate-300 bg-transparent px-3 py-2 text-sm dark:border-slate-700"
            />
            <button
              type="submit"
              className="rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-700"
            >
              {t.common.save}
            </button>
          </div>
        </form>

        {/* Right Panel: ATS Analyzer & Versions */}
        <div className="space-y-6">
          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="flex items-center gap-2 font-semibold">
              <Sparkles className="h-4 w-4 text-brand-600" /> Analyse Structure & ATS
            </h2>
            <textarea
              rows={4}
              placeholder="Collez une offre d'emploi cible pour analyser la correspondance ATS..."
              value={jobDesc}
              onChange={(e) => setJobDesc(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-transparent px-3 py-2 text-xs dark:border-slate-700"
            />
            <button
              type="button"
              onClick={handleAnalyze}
              className="w-full rounded-xl bg-slate-900 py-2 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-brand-600"
            >
              Lancer l&apos;analyse ATS
            </button>
            {report && (
              <div className="space-y-3 text-xs">
                <div className="flex justify-between font-semibold">
                  <span>Qualité : {report.qualityScore}%</span>
                  <span>ATS : {report.atsScore}%</span>
                </div>
                {report.issues.length > 0 && (
                  <div>
                    <div className="font-semibold text-red-600">Points à corriger :</div>
                    <ul className="list-disc ps-4 text-slate-600 dark:text-slate-400">
                      {report.issues.map((i, idx) => (
                        <li key={idx}>{i}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {report.recommendations.length > 0 && (
                  <div>
                    <div className="font-semibold text-amber-600">Recommandations :</div>
                    <ul className="list-disc ps-4 text-slate-600 dark:text-slate-400">
                      {report.recommendations.map((r, idx) => (
                        <li key={idx}>{r}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {report.missingKeywords.length > 0 && (
                  <div>
                    <div className="font-semibold text-indigo-600">Mots-clés manquants :</div>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {report.missingKeywords.map((kw) => (
                        <span key={kw} className="rounded bg-indigo-50 px-2 py-0.5 text-indigo-700">
                          {kw}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="flex items-center gap-2 font-semibold">
              <History className="h-4 w-4 text-slate-500" /> Versions ({cv.versions.length})
            </h2>
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {cv.versions.map((v) => (
                <div
                  key={v.id}
                  className="flex items-center justify-between rounded-xl border border-slate-100 p-2.5 text-xs dark:border-slate-800"
                >
                  <div>
                    <div className="font-semibold">v{v.versionNumber} — {v.summaryNote || 'Snapshot'}</div>
                    <div className="text-slate-500">ATS {v.atsScore ?? 0}%</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRestore(v.id)}
                    className="rounded-lg border border-slate-300 px-2 py-1 hover:bg-slate-100 dark:border-slate-700"
                  >
                    Restaurer
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
