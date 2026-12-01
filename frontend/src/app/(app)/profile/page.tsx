'use client';

import React, { useEffect, useState } from 'react';
import { ApiError, apiFetch } from '@/lib/api-client';
import { useAuth } from '@/providers/auth-provider';
import { useI18n } from '@/providers/i18n-provider';

export default function ProfilePage() {
  const { user, refreshUser } = useAuth();
  const { t, setLocale } = useI18n();
  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    phone: '',
    nationality: '',
    currentCountry: '',
    targetCountry: '',
    targetField: '',
    bio: '',
    preferredLocale: 'fr',
  });
  const [saved, setSaved] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (user?.profile) {
      setForm({
        firstName: user.profile.firstName || '',
        lastName: user.profile.lastName || '',
        phone: user.profile.phone || '',
        nationality: user.profile.nationality || '',
        currentCountry: user.profile.currentCountry || '',
        targetCountry: user.profile.targetCountry || '',
        targetField: user.profile.targetField || '',
        bio: user.profile.bio || '',
        preferredLocale: user.profile.preferredLocale || 'fr',
      });
    }
  }, [user]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaved('');
    setError('');
    try {
      await apiFetch('/users/profile', {
        method: 'PATCH',
        body: JSON.stringify(form),
      });
      setLocale(form.preferredLocale as 'fr' | 'de' | 'en' | 'ar');
      await refreshUser();
      setSaved('Profil mis à jour avec succès.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Erreur de mise à jour');
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <h1 className="text-2xl font-bold">{t.nav.profile}</h1>

      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
      >
        {saved && (
          <div className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300">
            {saved}
          </div>
        )}
        {error && (
          <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-sm font-medium">{t.auth.firstName}</label>
            <input
              type="text"
              required
              value={form.firstName}
              onChange={(e) => setForm({ ...form, firstName: e.target.value })}
              className="w-full rounded-xl border border-slate-300 bg-transparent px-3 py-2 text-sm dark:border-slate-700"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium">{t.auth.lastName}</label>
            <input
              type="text"
              required
              value={form.lastName}
              onChange={(e) => setForm({ ...form, lastName: e.target.value })}
              className="w-full rounded-xl border border-slate-300 bg-transparent px-3 py-2 text-sm dark:border-slate-700"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium">Téléphone</label>
            <input
              type="text"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="w-full rounded-xl border border-slate-300 bg-transparent px-3 py-2 text-sm dark:border-slate-700"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium">Nationalité</label>
            <input
              type="text"
              value={form.nationality}
              onChange={(e) => setForm({ ...form, nationality: e.target.value })}
              className="w-full rounded-xl border border-slate-300 bg-transparent px-3 py-2 text-sm dark:border-slate-700"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium">Pays actuel</label>
            <input
              type="text"
              value={form.currentCountry}
              onChange={(e) => setForm({ ...form, currentCountry: e.target.value })}
              className="w-full rounded-xl border border-slate-300 bg-transparent px-3 py-2 text-sm dark:border-slate-700"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium">Pays ciblé</label>
            <input
              type="text"
              value={form.targetCountry}
              onChange={(e) => setForm({ ...form, targetCountry: e.target.value })}
              className="w-full rounded-xl border border-slate-300 bg-transparent px-3 py-2 text-sm dark:border-slate-700"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium">Domaine ciblé</label>
            <input
              type="text"
              value={form.targetField}
              onChange={(e) => setForm({ ...form, targetField: e.target.value })}
              className="w-full rounded-xl border border-slate-300 bg-transparent px-3 py-2 text-sm dark:border-slate-700"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium">Langue préférée</label>
            <select
              value={form.preferredLocale}
              onChange={(e) => setForm({ ...form, preferredLocale: e.target.value })}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="fr">Français</option>
              <option value="de">Deutsch</option>
              <option value="en">English</option>
              <option value="ar">العربية</option>
            </select>
          </div>
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium">Bio / Objectif professionnel</label>
          <textarea
            rows={4}
            value={form.bio}
            onChange={(e) => setForm({ ...form, bio: e.target.value })}
            className="w-full rounded-xl border border-slate-300 bg-transparent px-3 py-2 text-sm dark:border-slate-700"
          />
        </div>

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
