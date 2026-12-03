'use client';

import { useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api-client';
import { useI18n } from '@/providers/i18n-provider';

interface Invitation {
  id: string;
  status: 'PENDING' | 'ACCEPTED' | 'DECLINED';
  company: string;
  offer: { title: string; city: string | null } | null;
}

/** Employer invitations for the candidate; hidden when there are none. */
export function InvitationsPanel() {
  const { t } = useI18n();
  const V = t.invitations;
  const [list, setList] = useState<Invitation[]>([]);
  const load = () => apiFetch<Invitation[]>('/invitations').then(setList).catch(() => {});
  useEffect(() => {
    void load();
  }, []);

  const answer = async (id: string, verb: 'accept' | 'decline') => {
    await apiFetch(`/invitations/${id}/${verb}`, { method: 'POST' }).catch(() => {});
    await load();
  };

  if (list.length === 0) return null;
  return (
    <section id="invitations" aria-labelledby="inv-title" className="card flex flex-col gap-2 p-[18px]">
      <h2 id="inv-title" className="text-[17px] font-semibold">{V.title}</h2>
      {list.map((i) => (
        <div key={i.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-2 dark:border-slate-800">
          <span className="flex min-w-0 flex-col">
            <strong className="text-sm">{V.from.replace('{company}', i.company)}</strong>
            <span className="text-sm text-slate-600 dark:text-slate-400">{[i.offer?.title, i.offer?.city].filter(Boolean).join(' · ')}</span>
          </span>
          {i.status === 'PENDING' ? (
            <span className="flex gap-2">
              <button type="button" className="btn-primary min-h-[40px]" onClick={() => answer(i.id, 'accept')}>{V.accept}</button>
              <button type="button" className="btn-secondary min-h-[40px]" onClick={() => answer(i.id, 'decline')}>{V.decline}</button>
            </span>
          ) : (
            <span className="text-sm text-slate-500">{V.status[i.status]}</span>
          )}
        </div>
      ))}
    </section>
  );
}
