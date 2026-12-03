'use client';

import { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { apiFetch } from '@/lib/api-client';
import { fill } from '@/lib/jobs';
import { useI18n } from '@/providers/i18n-provider';

/** CV editor side panel: skills employers ask for in the user's matches. Adding only edits the form; the user still saves. */
export function KeywordsPanel({ skills, onAdd }: { skills: string[]; onAdd: (skill: string) => void }) {
  const { t } = useI18n();
  const [keywords, setKeywords] = useState<Array<{ skill: string; count: number }>>([]);

  useEffect(() => {
    apiFetch<Array<{ skill: string; count: number }>>('/jobs/keywords').then(setKeywords).catch(() => {});
  }, []);

  const have = new Set(skills.map((s) => s.toLowerCase()));
  const open = keywords.filter((k) => !have.has(k.skill.toLowerCase()));
  if (open.length === 0) return null;

  return (
    <div className="card space-y-3 p-6">
      <div>
        <h2 className="font-semibold">{t.jobs.keywordsTitle}</h2>
        <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">{t.jobs.keywordsHint}</p>
      </div>
      <ul className="space-y-2">
        {open.map((k) => (
          <li key={k.skill} className="flex items-center justify-between gap-2 text-sm">
            <span>
              {k.skill} <span className="text-slate-500">· {fill(t.jobs.inOffers, k.count)}</span>
            </span>
            <button type="button" onClick={() => onAdd(k.skill)} className="btn-secondary min-h-[36px] px-3 text-xs" aria-label={`${t.jobs.add} ${k.skill}`}>
              <Plus className="h-3.5 w-3.5" aria-hidden /> {t.jobs.add}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
