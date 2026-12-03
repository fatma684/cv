'use client';

import { useEffect, useState } from 'react';
import { PageHeader } from '@/components/layout/page-header';
import { apiFetch } from '@/lib/api-client';
import { useI18n } from '@/providers/i18n-provider';

interface Gap { skill: string; count: number; share: number }
interface Task { id: string; skill: string; title: string; detail: string; done: boolean }

export default function LearningPage() {
  const { t } = useI18n();
  const L = t.learning;
  const [data, setData] = useState<{ matches: number; gaps: Gap[] } | null>(null);
  const [skill, setSkill] = useState('');
  const [tasks, setTasks] = useState<Task[]>([]);

  useEffect(() => {
    apiFetch<{ matches: number; gaps: Gap[] }>('/learning/gaps').then(setData).catch(() => setData({ matches: 0, gaps: [] }));
  }, []);

  const pick = (s: string) => {
    setSkill(s);
    apiFetch<Task[]>(`/learning/tasks?skill=${encodeURIComponent(s)}`).then(setTasks).catch(() => setTasks([]));
  };

  const toggle = async (task: Task) => {
    setTasks((list) => list.map((x) => (x.id === task.id ? { ...x, done: !x.done } : x)));
    await apiFetch(`/learning/tasks/${task.id}`, { method: 'PATCH', body: JSON.stringify({ done: !task.done }) }).catch(() => {});
  };

  if (!data) return <p className="text-sm text-slate-500">{t.common.loading}</p>;

  return (
    <div className="flex flex-col gap-[22px]">
      <PageHeader title={L.title} subtitle={L.subtitle.replace('{n}', String(data.matches))} />

      <section aria-labelledby="g" className="card flex flex-col gap-3 p-[18px]">
        <h2 id="g" className="text-[17px] font-semibold">{L.gaps}</h2>
        {data.gaps.length === 0 && <p className="text-sm text-slate-600 dark:text-slate-400">{L.empty}</p>}
        {data.gaps.map((g) => (
          <div key={g.skill} className="grid grid-cols-[minmax(90px,160px)_1fr_auto] items-center gap-3">
            <strong className="truncate">{g.skill}</strong>
            <span className="block h-2 rounded bg-slate-200 dark:bg-slate-800">
              <span className="block h-2 rounded bg-brand-600" style={{ width: `${g.share}%` }} />
            </span>
            <span className="flex items-center gap-2 text-sm">
              <span className="font-mono">{L.share.replace('{n}', String(g.share))}</span>
              <button type="button" aria-pressed={skill === g.skill} onClick={() => pick(g.skill)} className="btn-secondary min-h-[36px] px-3">{L.pick}</button>
            </span>
          </div>
        ))}
      </section>

      {data.gaps.length > 0 && (
        <section aria-labelledby="w" className="card flex flex-col gap-3 p-[18px]">
          {!skill ? (
            <p className="text-sm text-slate-600 dark:text-slate-400">{L.noneSelected}</p>
          ) : (
            <>
              <div className="flex items-center justify-between gap-2">
                <h2 id="w" className="text-[17px] font-semibold">{L.week.replace('{skill}', skill)}</h2>
                <span className="font-mono text-sm">{tasks.filter((x) => x.done).length} / {tasks.length}</span>
              </div>
              {tasks.map((task) => (
                <label key={task.id} className="flex min-h-[44px] cursor-pointer items-start gap-3 rounded-xl p-2 hover:bg-slate-50 dark:hover:bg-slate-800/50">
                  <input type="checkbox" checked={task.done} onChange={() => toggle(task)} className="mt-1 h-5 w-5 accent-brand-600" />
                  <span>
                    <strong className={task.done ? 'text-slate-500 line-through' : ''}>{task.title}</strong>
                    <br />
                    <span className="text-sm text-slate-600 dark:text-slate-400">{task.detail}</span>
                  </span>
                </label>
              ))}
            </>
          )}
        </section>
      )}
    </div>
  );
}
