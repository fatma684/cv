'use client';

import { useEffect, useState } from 'react';
import { ApiError, apiFetch } from '@/lib/api-client';
import { JobPreferences } from '@/lib/jobs';
import { useAuth } from '@/providers/auth-provider';
import { useI18n } from '@/providers/i18n-provider';
import { draftFrom, toPayload } from '@/components/jobs/preferences-fields';

/** Candidate privacy: visible to employers (job preferences) and sharing with the school (profile). */
export function SharingSection() {
  const { t } = useI18n();
  const { user, refreshUser } = useAuth();
  const S = t.sharing;
  const [prefs, setPrefs] = useState<(JobPreferences & { visibleToEmployers?: boolean }) | null>(null);
  const [code, setCode] = useState(user?.profile?.universityCode ?? '');
  const [share, setShare] = useState(!!user?.profile?.shareWithSchool);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    apiFetch<{ preferences: (JobPreferences & { visibleToEmployers?: boolean }) | null }>('/jobs/preferences')
      .then((r) => setPrefs(r.preferences))
      .catch(() => {});
  }, []);

  const run = async (fn: () => Promise<unknown>) => {
    setMsg('');
    try {
      await fn();
      setMsg(S.saved);
    } catch (e) {
      setMsg(e instanceof ApiError ? e.message : String(e));
    }
  };

  const toggleVisible = () =>
    prefs &&
    run(async () => {
      const visibleToEmployers = !prefs.visibleToEmployers;
      // the preferences endpoint takes the whole set; keep everything else as it is
      await apiFetch('/jobs/preferences', { method: 'PUT', body: JSON.stringify({ ...toPayload(draftFrom(prefs)), visibleToEmployers }) });
      setPrefs({ ...prefs, visibleToEmployers });
    });

  const saveSchool = () =>
    run(async () => {
      await apiFetch('/users/profile', { method: 'PATCH', body: JSON.stringify({ universityCode: code.trim(), shareWithSchool: share }) });
      await refreshUser();
    });

  return (
    <section className="card flex flex-col gap-4 p-6" aria-labelledby="sharing-title">
      <h2 id="sharing-title" className="text-lg font-semibold">{S.title}</h2>
      {prefs && (
        <label className="flex min-h-[44px] items-center gap-3 text-[15px]">
          <input type="checkbox" className="h-5 w-5 shrink-0 accent-brand-600" checked={!!prefs.visibleToEmployers} onChange={toggleVisible} />
          {S.visible}
        </label>
      )}
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          void saveSchool();
        }}
      >
        <label className="flex min-h-[44px] basis-full items-center gap-3 text-[15px]">
          <input type="checkbox" className="h-5 w-5 shrink-0 accent-brand-600" checked={share} onChange={(e) => setShare(e.target.checked)} />
          {S.school}
        </label>
        <label className="label flex-1 basis-56">
          {S.schoolCode}
          <input value={code} onChange={(e) => setCode(e.target.value)} maxLength={40} className="field mt-1.5 font-mono uppercase" />
        </label>
        <button type="submit" className="btn-secondary">{t.common.save}</button>
      </form>
      {msg && <p role="status" className="text-sm text-slate-600 dark:text-slate-400">{msg}</p>}
    </section>
  );
}
