'use client';

import { useEffect, useState } from 'react';
import { ApiError, apiFetch } from '@/lib/api-client';
import { fill, formatDate } from '@/lib/jobs';
import { useI18n } from '@/providers/i18n-provider';

type PlanCode = 'FREE' | 'STUDENT' | 'PRO' | 'AUTOPILOT' | 'ENTERPRISE';
type Period = 'MONTHLY' | 'YEARLY';

interface Plan {
  code: PlanCode;
  monthlyAiQuota: number;
  priceTnd: { monthly: number; yearly: number } | null;
  purchasable: boolean;
}

interface Usage {
  plan: PlanCode;
  monthlyAiQuota: number;
  monthlyAiUsed: number;
  quotaResetAt: string | null;
  renewsAt: string | null;
}

interface Payment {
  id: string;
  plan: PlanCode;
  period: Period;
  amount: number;
  currency: string;
  status: 'PENDING' | 'COMPLETED' | 'FAILED';
  createdAt: string;
}

const RESULT_TONE: Record<string, string> = {
  completed: 'bg-emerald-50 text-emerald-900 dark:bg-emerald-900/30 dark:text-emerald-100',
  pending: 'bg-amber-50 text-amber-900 dark:bg-amber-900/30 dark:text-amber-100',
};

/** Profile: current plan, AI usage, buying a plan (Konnect) and payment history. */
export function PlanSection() {
  const { t, locale } = useI18n();
  const A = t.account;
  const [plans, setPlans] = useState<Plan[]>([]);
  const [usage, setUsage] = useState<Usage | null>(null);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [paying, setPaying] = useState('');
  const [error, setError] = useState('');
  const [result, setResult] = useState('');

  useEffect(() => {
    setResult(new URLSearchParams(window.location.search).get('payment') ?? '');
    apiFetch<Plan[]>('/billing/plans').then(setPlans).catch((e) => setError(e.message));
    apiFetch<Usage | null>('/billing/usage').then(setUsage).catch((e) => setError(e.message));
    apiFetch<Payment[]>('/billing/payments').then(setPayments).catch((e) => setError(e.message));
  }, []);

  const buy = async (plan: PlanCode, period: Period) => {
    setPaying(`${plan}-${period}`);
    setError('');
    try {
      const { payUrl } = await apiFetch<{ payUrl: string }>('/billing/checkout', {
        method: 'POST',
        body: JSON.stringify({ plan, period }),
      });
      window.location.assign(payUrl);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : String(e));
      setPaying('');
    }
  };

  const usedPct = usage ? Math.min(100, Math.round((usage.monthlyAiUsed / Math.max(usage.monthlyAiQuota, 1)) * 100)) : 0;
  const purchasable = plans.some((p) => p.purchasable);
  const resultText = (A.paymentResult as Record<string, string>)[result];

  return (
    <section className="card space-y-5 p-6" aria-labelledby="plan-title">
      <h2 id="plan-title" className="text-lg font-semibold">{A.planTitle}</h2>

      {resultText && (
        <p role="status" className={`rounded-xl p-3 text-sm ${RESULT_TONE[result] ?? 'bg-red-50 text-red-800 dark:bg-red-950/40 dark:text-red-200'}`}>{resultText}</p>
      )}
      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950/40 dark:text-red-200">{error}</p>}

      {usage && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
            <span>{A.plan}: <strong>{A.planNames[usage.plan]}</strong>
              {usage.renewsAt && <span className="text-slate-600 dark:text-slate-400"> · {A.paidUntil.replace('{date}', formatDate(usage.renewsAt, locale) ?? '')}</span>}
            </span>
            {usage.quotaResetAt && <span className="text-slate-600 dark:text-slate-400">{A.resetsOn.replace('{date}', formatDate(usage.quotaResetAt, locale) ?? '')}</span>}
          </div>
          <div className="text-sm text-slate-600 dark:text-slate-400" id="ai-usage-label">
            {A.aiUsage}: <strong className="text-ink dark:text-slate-100">{usage.monthlyAiUsed} / {usage.monthlyAiQuota}</strong>
          </div>
          <div role="progressbar" aria-labelledby="ai-usage-label" aria-valuemin={0} aria-valuemax={100} aria-valuenow={usedPct} className="h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
            <div className={`h-full rounded-full ${usedPct >= 90 ? 'bg-amber-600' : 'bg-brand-600'}`} style={{ width: `${usedPct}%` }} />
          </div>
        </div>
      )}

      {plans.length > 0 && (
        <>
          <p className="text-sm text-slate-600 dark:text-slate-400">{purchasable ? A.payWithKonnect : A.plansSoon}</p>
          <ul className="grid gap-3 sm:grid-cols-2">
            {plans.map((p) => (
              <li key={p.code} className={`flex flex-col gap-1 rounded-xl border p-4 ${usage?.plan === p.code ? 'border-brand-600 bg-brand-50/60 dark:bg-brand-900/30' : 'border-slate-200 dark:border-slate-700'}`}>
                <div className="font-semibold">{A.planNames[p.code]}</div>
                {p.priceTnd && <div className="font-display text-2xl font-bold">{p.priceTnd.monthly} <span className="text-sm font-medium text-slate-600 dark:text-slate-400">{A.perMonth}</span></div>}
                <div className="text-sm text-slate-600 dark:text-slate-400">{fill(A.aiPerMonth, p.monthlyAiQuota)}</div>
                {p.purchasable && p.priceTnd && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button type="button" className="btn-primary px-3 py-1.5 text-sm" disabled={!!paying} onClick={() => buy(p.code, 'MONTHLY')}>
                      {paying === `${p.code}-MONTHLY` ? A.redirecting : fill(A.buyMonth, p.priceTnd.monthly)}
                    </button>
                    <button type="button" className="btn-secondary px-3 py-1.5 text-sm" disabled={!!paying} onClick={() => buy(p.code, 'YEARLY')}>
                      {paying === `${p.code}-YEARLY` ? A.redirecting : fill(A.buyYear, p.priceTnd.yearly)}
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </>
      )}

      {payments.length > 0 && (
        <div>
          <h3 className="mb-2 font-semibold">{A.paymentsTitle}</h3>
          <ul className="divide-y divide-slate-100 text-sm dark:divide-slate-800">
            {payments.map((p) => (
              <li key={p.id} className="flex flex-wrap justify-between gap-2 py-2">
                <span>{formatDate(p.createdAt, locale)} · {A.planNames[p.plan]} ({A.periods[p.period]})</span>
                <span>{(p.amount / 1000).toFixed(3)} {p.currency} · <strong>{A.paymentStatus[p.status]}</strong></span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
