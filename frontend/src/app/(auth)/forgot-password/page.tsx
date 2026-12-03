'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ApiError, apiFetch } from '@/lib/api-client';
import { useI18n } from '@/providers/i18n-provider';

export default function ForgotPasswordPage() {
  const { t } = useI18n();
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [devToken, setDevToken] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');
    try {
      const res = await apiFetch<{ message: string; devResetToken?: string }>(
        '/auth/forgot-password',
        { method: 'POST', body: JSON.stringify({ email }) },
      );
      setMessage(res.message);
      if (res.devResetToken) setDevToken(res.devResetToken);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Erreur');
    }
  };

  return (
    <div className="w-full">
        <h1 className="text-[38px] leading-tight">{t.auth.resetPassword}</h1>

        {error && (
          <div className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</div>
        )}
        {message && (
          <div className="mt-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300">
            {message}
            {devToken && (
              <div className="mt-2 break-all text-xs">
                Dev token : <code>{devToken}</code> —{' '}
                <Link href={`/reset-password?token=${devToken}`} className="underline font-semibold">
                  Réinitialiser ici
                </Link>
              </div>
            )}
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
          <button
            type="submit"
            className="min-h-[50px] w-full rounded-xl bg-ink text-base font-semibold text-white hover:bg-slate-800 dark:bg-brand-600 dark:hover:bg-brand-700"
          >
            {t.auth.resetPassword}
          </button>
        </form>
    </div>
  );
}
