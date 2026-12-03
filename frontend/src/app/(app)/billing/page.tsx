'use client';

import { PlanSection } from '@/components/account/plan-section';
import { PageHeader } from '@/components/layout/page-header';
import { useI18n } from '@/providers/i18n-provider';

export default function BillingPage() {
  const { t } = useI18n();
  return (
    <div className="flex flex-col gap-[22px]">
      <PageHeader title={t.billing.title} subtitle={t.billing.subtitle} />
      <PlanSection />
    </div>
  );
}
