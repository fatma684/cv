'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ApiError } from '@/lib/api-client';
import { useAuth } from '@/providers/auth-provider';
import { useI18n } from '@/providers/i18n-provider';

export default function LoginPage() {
  const { login } = useAuth();
  const { t } = useI18n();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(email, password);
      router.push('/dashboard');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Erreur de connexion');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="w-full">
        <h1 className="text-[38px] leading-tight">{t.nav.login}</h1>
        <nav aria-label="Account" className="mt-5 flex rounded-xl bg-[#EAE8E0] p-1 dark:bg-slate-800">
          <Link href="/login" aria-current="page" className="flex min-h-[42px] flex-1 items-center justify-center rounded-[9px] font-semibold bg-white shadow-[0_1px_3px_rgba(14,23,38,.15)] dark:bg-slate-700">{t.nav.login}</Link>
          <Link href="/register" className="flex min-h-[42px] flex-1 items-center justify-center rounded-[9px] font-semibold">{t.nav.register}</Link>
        </nav>

        {error && (
          <div className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-900/30 dark:text-red-300">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="label">{t.auth.email}</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="field min-h-[46px] rounded-xl"
            />
          </div>
          <div>
            <label className="label">{t.auth.password}</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="field min-h-[46px] rounded-xl"
            />
          </div>
          <div className="text-right">
            <Link
              href="/forgot-password"
              className="text-xs font-medium text-brand-600 hover:underline"
            >
              {t.auth.forgotPassword}
            </Link>
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="min-h-[50px] w-full rounded-xl bg-ink text-base font-semibold text-white hover:bg-slate-800 disabled:opacity-50 dark:bg-brand-600 dark:hover:bg-brand-700"
          >
            {submitting ? t.common.loading : t.auth.signIn}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-600 dark:text-slate-400">
          {t.auth.noAccount}{' '}
          <Link href="/register" className="font-semibold text-brand-600 hover:underline">
            {t.auth.signUp}
          </Link>
        </p>
    </div>
  );
}
