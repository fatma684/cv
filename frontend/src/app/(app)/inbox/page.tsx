'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { PageHeader } from '@/components/layout/page-header';
import { ApiError, apiFetch } from '@/lib/api-client';
import { formatDate } from '@/lib/jobs';
import { useI18n } from '@/providers/i18n-provider';

type Kind = 'INTERVIEW' | 'DOCUMENTS' | 'RECEIVED' | 'REJECTION' | 'OTHER';
interface Email {
  id: string;
  fromAddr: string;
  subject: string;
  body: string;
  kind: Kind;
  folderId: string | null;
  folderTitle: string | null;
  handled: boolean;
  receivedAt: string;
  reply: string | null;
}

const KIND_TONE: Record<Kind, string> = {
  INTERVIEW: 'bg-brand-100 text-brand-700',
  DOCUMENTS: 'bg-amber-100 text-amber-800',
  RECEIVED: 'bg-emerald-100 text-emerald-800',
  REJECTION: 'bg-red-100 text-red-800',
  OTHER: 'bg-slate-100 text-slate-600',
};

export default function InboxPage() {
  const { t, locale } = useI18n();
  const I = t.inbox;
  const [address, setAddress] = useState('');
  const [emails, setEmails] = useState<Email[]>([]);
  const [selId, setSelId] = useState('');
  const [copied, setCopied] = useState('');
  const [error, setError] = useState('');

  const load = () =>
    apiFetch<Email[]>('/inbox')
      .then((list) => {
        setEmails(list);
        setSelId((id) => id || list[0]?.id || '');
      })
      .catch((e) => setError(e.message));

  useEffect(() => {
    apiFetch<{ address: string }>('/inbox/address').then((r) => setAddress(r.address)).catch(() => {});
    void load();
  }, []);

  const copy = async (text: string, key: string) => {
    await navigator.clipboard.writeText(text);
    setCopied(key);
  };

  const act = async (id: string) => {
    try {
      await apiFetch(`/inbox/${id}/apply`, { method: 'POST' });
      await load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : String(e));
    }
  };

  const sel = emails.find((e) => e.id === selId);

  return (
    <div className="flex flex-col gap-[22px]">
      <PageHeader title={I.title} subtitle={<>{I.subtitle} <span className="font-mono text-ink dark:text-white">{address}</span></>}>
        <button type="button" className="btn-secondary" disabled={!address} onClick={() => copy(address, 'address')}>
          {copied === 'address' ? I.copied : I.copy}
        </button>
      </PageHeader>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}

      {emails.length === 0 ? (
        <p className="card p-6 text-sm text-slate-600 dark:text-slate-400">{I.empty}</p>
      ) : (
        <div className="flex flex-wrap items-start gap-5">
          <ul aria-label={I.title} className="card flex-[2_1_300px] divide-y divide-slate-100 overflow-hidden dark:divide-slate-800">
            {emails.map((m) => (
              <li key={m.id}>
                <button
                  type="button"
                  onClick={() => setSelId(m.id)}
                  aria-current={m.id === selId ? 'true' : undefined}
                  className={`flex w-full flex-col gap-1 px-4 py-3 text-start ${m.id === selId ? 'bg-brand-50 dark:bg-brand-900/30' : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'}`}
                >
                  <span className="flex justify-between gap-2 text-sm">
                    <strong className={`truncate ${m.handled ? 'font-medium' : ''}`}>{m.fromAddr}</strong>
                    <span className="shrink-0 text-xs text-slate-500">{formatDate(m.receivedAt, locale)}</span>
                  </span>
                  <span className="truncate text-sm text-slate-700 dark:text-slate-300">{m.subject}</span>
                  <span className={`self-start rounded-full px-2 py-0.5 text-xs font-semibold ${KIND_TONE[m.kind]}`}>{I.kinds[m.kind]}</span>
                </button>
              </li>
            ))}
          </ul>

          <section aria-label={sel?.subject ?? I.select} className="card flex min-w-0 flex-[3_1_420px] flex-col gap-4 p-5">
            {!sel ? (
              <p className="text-sm text-slate-600">{I.select}</p>
            ) : (
              <>
                <div className="flex flex-col gap-1">
                  <strong className="text-lg">{sel.subject}</strong>
                  <span className="text-sm text-slate-600 dark:text-slate-400">
                    {sel.fromAddr} · {sel.folderTitle ? I.linked.replace('{title}', sel.folderTitle) : I.notLinked}
                  </span>
                </div>
                <p className="whitespace-pre-line text-[15px] leading-relaxed">{sel.body}</p>
                <div className="flex flex-col gap-3 rounded-xl bg-slate-50 p-4 dark:bg-slate-800/50">
                  <span className="text-sm"><strong>{I.understood}</strong> {I.meaning[sel.kind]}</span>
                  {sel.folderId && (
                    <div className="flex flex-wrap gap-2">
                      <button type="button" className="btn-primary" disabled={sel.handled || sel.kind === 'OTHER'} onClick={() => act(sel.id)}>
                        {sel.handled ? I.applied : I.apply}
                      </button>
                      <Link href={`/applications/${sel.folderId}`} className="btn-secondary">{t.jobs.openFolder}</Link>
                    </div>
                  )}
                </div>
                {sel.reply && (
                  <div className="flex flex-col gap-2 rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                    <span className="text-sm font-semibold text-slate-600 dark:text-slate-400">{I.reply}</span>
                    <p className="whitespace-pre-line text-[15px]">{sel.reply}</p>
                    <button type="button" className="btn-secondary self-start" onClick={() => copy(sel.reply!, sel.id)}>
                      {copied === sel.id ? I.copied : I.copyReply}
                    </button>
                  </div>
                )}
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
