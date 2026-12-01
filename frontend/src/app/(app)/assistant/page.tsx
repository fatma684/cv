'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Bot, CheckCircle2, Sparkles, XCircle } from 'lucide-react';
import { ApiError, apiFetch } from '@/lib/api-client';
import { useI18n } from '@/providers/i18n-provider';

interface SimpleItem {
  id: string;
  title: string;
}

interface AiAnalysisRow {
  id: string;
  targetType: 'CV' | 'COVER_LETTER' | 'APPLICATION_FOLDER';
  targetId: string;
  actionType: string;
  explanation: string;
  proposedChanges: Record<string, unknown>;
  status: 'PENDING_CONFIRMATION' | 'APPLIED' | 'REJECTED' | 'EXPIRED';
  createdAt: string;
}

function AssistantContent() {
  const searchParams = useSearchParams();
  const { t } = useI18n();

  const [targetType, setTargetType] = useState<'CV' | 'COVER_LETTER' | 'APPLICATION_FOLDER'>(
    (searchParams.get('targetType') as 'CV' | 'COVER_LETTER' | 'APPLICATION_FOLDER') || 'CV',
  );
  const [targetId, setTargetId] = useState(searchParams.get('targetId') || '');
  const [actionType, setActionType] = useState('GRAMMAR_FIX');
  const [targetLanguage, setTargetLanguage] = useState('fr');
  const [instructions, setInstructions] = useState('');

  const [cvs, setCvs] = useState<SimpleItem[]>([]);
  const [letters, setLetters] = useState<SimpleItem[]>([]);
  const [folders, setFolders] = useState<SimpleItem[]>([]);
  const [analyses, setAnalyses] = useState<AiAnalysisRow[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const loadData = useCallback(() => {
    apiFetch<SimpleItem[]>('/cvs').then(setCvs).catch(() => {});
    apiFetch<SimpleItem[]>('/cover-letters').then(setLetters).catch(() => {});
    apiFetch<SimpleItem[]>('/applications').then(setFolders).catch(() => {});
    apiFetch<AiAnalysisRow[]>('/ai/analyses').then(setAnalyses).catch(() => {});
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const currentTargets =
    targetType === 'CV' ? cvs : targetType === 'COVER_LETTER' ? letters : folders;

  useEffect(() => {
    if (!targetId && currentTargets.length > 0) {
      setTargetId(currentTargets[0].id);
    }
  }, [targetType, currentTargets, targetId]);

  const handlePropose = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetId) return;
    setError('');
    setBusy(true);
    try {
      await apiFetch('/ai/propose', {
        method: 'POST',
        body: JSON.stringify({
          targetType,
          targetId,
          actionType,
          targetLanguage,
          instructions: instructions || undefined,
        }),
      });
      loadData();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Erreur IA');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirm = async (id: string) => {
    setError('');
    try {
      await apiFetch(`/ai/analyses/${id}/confirm`, { method: 'POST' });
      loadData();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Erreur lors de la confirmation');
    }
  };

  const handleReject = async (id: string) => {
    await apiFetch(`/ai/analyses/${id}/reject`, { method: 'POST' });
    loadData();
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold">
          <Bot className="h-6 w-6 text-indigo-600" />
          {t.nav.assistant}
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          L’IA prépare une proposition détaillée et attend votre confirmation explicite avant toute modification définitive.
        </p>
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 p-3 text-sm text-red-700 dark:bg-red-900/30 dark:text-red-300">
          {error}
        </div>
      )}

      <form
        onSubmit={handlePropose}
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <select
            value={targetType}
            onChange={(e) => {
              const next = e.target.value as typeof targetType;
              setTargetType(next);
              setTargetId('');
              if (next === 'APPLICATION_FOLDER') setActionType('FOLDER_AUDIT');
            }}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
          >
            <option value="CV">CV</option>
            <option value="COVER_LETTER">Lettre de motivation</option>
            <option value="APPLICATION_FOLDER">Dossier de candidature</option>
          </select>

          <select
            value={targetId}
            onChange={(e) => setTargetId(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
          >
            {currentTargets.length === 0 ? (
              <option value="">Aucun élément disponible</option>
            ) : (
              currentTargets.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.title}
                </option>
              ))
            )}
          </select>

          <select
            value={actionType}
            onChange={(e) => setActionType(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
          >
            <option value="GRAMMAR_FIX">Correction grammaticale</option>
            <option value="EXPERIENCE_ENHANCE">Améliorer les expériences</option>
            <option value="STRUCTURE_ANALYSIS">Analyse de structure</option>
            <option value="ATS_OPTIMIZATION">Optimisation ATS</option>
            <option value="TRANSLATION">Traduction multilingue</option>
            <option value="LETTER_GENERATE">Rédaction de lettre</option>
            <option value="FOLDER_AUDIT">Audit du dossier & pièces manquantes</option>
          </select>

          <select
            value={targetLanguage}
            onChange={(e) => setTargetLanguage(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
          >
            <option value="fr">Français</option>
            <option value="de">Deutsch</option>
            <option value="en">English</option>
            <option value="ar">العربية</option>
          </select>
        </div>

        <textarea
          rows={3}
          placeholder="Instructions supplémentaires ou description de poste cible..."
          value={instructions}
          onChange={(e) => setInstructions(e.target.value)}
          className="w-full rounded-xl border border-slate-300 bg-transparent px-3.5 py-2.5 text-sm dark:border-slate-700"
        />

        <button
          type="submit"
          disabled={busy || !targetId}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
        >
          <Sparkles className="h-4 w-4" />
          {busy ? t.common.loading : 'Générer une proposition IA'}
        </button>
      </form>

      {/* Proposals list */}
      <div className="space-y-4">
        <h2 className="text-lg font-semibold">Propositions & Historique IA</h2>
        {analyses.length === 0 ? (
          <p className="text-sm text-slate-500">Aucune proposition pour le moment.</p>
        ) : (
          analyses.map((a) => (
            <div
              key={a.id}
              className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-sm font-semibold">
                  {a.targetType} • {a.actionType}
                </div>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-semibold ${
                    a.status === 'PENDING_CONFIRMATION'
                      ? 'bg-amber-50 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300'
                      : a.status === 'APPLIED'
                        ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300'
                        : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {a.status}
                </span>
              </div>

              <p className="text-sm text-slate-700 dark:text-slate-300">{a.explanation}</p>

              <pre className="max-h-56 overflow-auto rounded-xl bg-slate-950 p-3 text-xs text-slate-200">
                {JSON.stringify(a.proposedChanges, null, 2)}
              </pre>

              {a.status === 'PENDING_CONFIRMATION' && (
                <div className="flex flex-wrap gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => handleConfirm(a.id)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    <CheckCircle2 className="h-4 w-4" /> {t.common.confirmApply}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleReject(a.id)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-red-300 px-4 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 dark:border-red-900 dark:hover:bg-red-950/40"
                  >
                    <XCircle className="h-4 w-4" /> {t.common.reject}
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export default function AssistantPage() {
  return (
    <Suspense fallback={<div className="text-sm text-slate-500">Loading...</div>}>
      <AssistantContent />
    </Suspense>
  );
}
