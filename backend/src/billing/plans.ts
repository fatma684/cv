import { BillingPeriod, SubscriptionPlan } from '@prisma/client';

export interface PlanDefinition {
  code: SubscriptionPlan;
  /** Shown on the pricing page; ENTERPRISE is sold by contract (universities, employers). */
  public: boolean;
  /** Monthly AI generations (CV improvements, cover letters, analyses). */
  monthlyAiQuota: number;
  /**
   * Price hypotheses in TND, not validated with the market yet (see docs/ROADMAP.md).
   * null = not sold online.
   */
  priceTnd: { monthly: number; yearly: number } | null;
}

/** Single source of truth for plan limits. Never hardcode a limit elsewhere: read it from here. */
export const PLANS: Record<SubscriptionPlan, PlanDefinition> = {
  FREE: { code: 'FREE', public: true, monthlyAiQuota: 30, priceTnd: { monthly: 0, yearly: 0 } },
  STUDENT: { code: 'STUDENT', public: true, monthlyAiQuota: 120, priceTnd: { monthly: 7.9, yearly: 79 } },
  PRO: { code: 'PRO', public: true, monthlyAiQuota: 400, priceTnd: { monthly: 19.9, yearly: 199 } },
  AUTOPILOT: { code: 'AUTOPILOT', public: true, monthlyAiQuota: 1000, priceTnd: { monthly: 34.9, yearly: 349 } },
  ENTERPRISE: { code: 'ENTERPRISE', public: false, monthlyAiQuota: 5000, priceTnd: null },
};

/** End of the usage window that starts at `from` (one calendar month later). */
export function nextQuotaReset(from: Date): Date {
  const d = new Date(from);
  d.setUTCMonth(d.getUTCMonth() + 1);
  return d;
}

export function addBillingPeriod(from: Date, period: BillingPeriod): Date {
  const d = new Date(from);
  if (period === 'YEARLY') d.setUTCFullYear(d.getUTCFullYear() + 1);
  else d.setUTCMonth(d.getUTCMonth() + 1);
  return d;
}

/** Price in millimes (1 TND = 1000), or null when the plan is not sold online. */
export function priceMillimes(plan: SubscriptionPlan, period: BillingPeriod): number | null {
  const p = PLANS[plan];
  if (!p.public || !p.priceTnd) return null;
  const tnd = period === 'YEARLY' ? p.priceTnd.yearly : p.priceTnd.monthly;
  return tnd > 0 ? Math.round(tnd * 1000) : null;
}
