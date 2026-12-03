'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ApiError } from '@/lib/api-client';
import { useAuth } from '@/providers/auth-provider';
import { useI18n } from '@/providers/i18n-provider';

export default function RegisterPage() {
  const { register } = useAuth();
  const { t, locale } = useI18n();
  const router = useRouter();
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [accountType, setAccountType] = useState<'candidate' | 'employer' | 'university'>('candidate');
  const [organization, setOrganization] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await register({
        email,
        password,
        firstName,
        lastName,
        preferredLocale: locale,
        accountType,
        organization: accountType === 'candidate' ? undefined : organization.trim(),
      });
      router.push(accountType === 'employer' ? '/employer' : accountType === 'university' ? '/university' : '/onboarding');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur d'inscription");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="w-full">
        <h1 className="text-[38px] leading-tight">{t.nav.register}</h1>
        <nav aria-label="Account" className="mt-5 flex rounded-xl bg-[#EAE8E0] p-1 dark:bg-slate-800">
          <Link href="/login" className="flex min-h-[42px] flex-1 items-center justify-center rounded-[9px] font-semibold">{t.nav.login}</Link>
          <Link href="/register" aria-current="page" className="flex min-h-[42px] flex-1 items-center justify-center rounded-[9px] font-semibold bg-white shadow-[0_1px_3px_rgba(14,23,38,.15)] dark:bg-slate-700">{t.nav.register}</Link>
        </nav>

        {error && (
          <div className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-900/30 dark:text-red-300">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <fieldset>
            <legend className="label">{t.authx.accountType}</legend>
            <div className="grid grid-cols-3 gap-2">
              {(['candidate', 'employer', 'university'] as const).map((k) => (
                <label key={k} className={`flex min-h-[44px] cursor-pointer items-center justify-center rounded-xl border px-2 text-center text-sm font-semibold ${accountType === k ? 'border-brand-600 bg-brand-50 text-ink dark:bg-brand-900/40 dark:text-white' : 'border-slate-300 bg-white dark:border-slate-700 dark:bg-slate-900'}`}>
                  <input type="radio" name="accountType" value={k} checked={accountType === k} onChange={() => setAccountType(k)} className="sr-only" />
                  {t.authx.types[k]}
                </label>
              ))}
            </div>
          </fieldset>
          {accountType !== 'candidate' && (
            <div>
              <label htmlFor="org" className="label">{t.authx.organization}</label>
              <input id="org" required minLength={2} maxLength={120} value={organization} onChange={(e) => setOrganization(e.target.value)} className="field min-h-[46px] rounded-xl" />
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">{t.auth.firstName}</label>
              <input
                type="text"
                required
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                className="field min-h-[46px] rounded-xl"
              />
            </div>
            <div>
              <label className="label">{t.auth.lastName}</label>
              <input
                type="text"
                required
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                className="field min-h-[46px] rounded-xl"
              />
            </div>
          </div>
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
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="field min-h-[46px] rounded-xl"
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="min-h-[50px] w-full rounded-xl bg-ink text-base font-semibold text-white hover:bg-slate-800 disabled:opacity-50 dark:bg-brand-600 dark:hover:bg-brand-700"
          >
            {submitting ? t.common.loading : t.auth.signUp}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-600 dark:text-slate-400">
          {t.auth.haveAccount}{' '}
          <Link href="/login" className="font-semibold text-brand-600 hover:underline">
            {t.auth.signIn}
          </Link>
        </p>
    </div>
  );
}
