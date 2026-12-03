'use client';

import React, { useEffect, useState } from 'react';
import { AdminAudit, AdminPayments } from '@/components/account/admin-payments';
import { PageHeader } from '@/components/layout/page-header';
import { AutomationPanel } from '@/components/jobs/automation-panel';
import { apiFetch } from '@/lib/api-client';
import { useI18n } from '@/providers/i18n-provider';
import { useAuth } from '@/providers/auth-provider';

interface AdminUserRow {
  id: string;
  email: string;
  role: 'USER' | 'ADMIN';
  isActive: boolean;
  createdAt: string;
  profile?: { firstName: string; lastName: string } | null;
}

export default function AdminPage() {
  const { user } = useAuth();
  const { t } = useI18n();
  const [tab, setTab] = useState<'users' | 'automation' | 'payments' | 'audit'>('automation');
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [error, setError] = useState('');

  const load = () => {
    apiFetch<{ items: AdminUserRow[] }>('/users')
      .then((res) => setUsers(res.items))
      .catch((err) => setError(err.message));
  };

  useEffect(() => {
    if (user?.role === 'ADMIN') load();
  }, [user]);

  if (user?.role !== 'ADMIN') {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
        Accès réservé aux administrateurs.
      </div>
    );
  }

  const toggleRole = async (row: AdminUserRow) => {
    const nextRole = row.role === 'ADMIN' ? 'USER' : 'ADMIN';
    await apiFetch(`/users/${row.id}/role`, {
      method: 'PATCH',
      body: JSON.stringify({ role: nextRole }),
    });
    load();
  };

  const toggleStatus = async (row: AdminUserRow) => {
    await apiFetch(`/users/${row.id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive: !row.isActive }),
    });
    load();
  };

  return (
    <div className="space-y-6">
      <PageHeader title={t.nav.admin} />
      <div role="tablist" className="flex gap-1 border-b border-slate-200 dark:border-slate-800">
        {(['automation', 'payments', 'users', 'audit'] as const).map((k) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={tab === k}
            onClick={() => setTab(k)}
            className={`-mb-px min-h-[44px] border-b-[3px] px-4 text-sm font-semibold ${tab === k ? 'border-brand-600 text-ink dark:text-white' : 'border-transparent text-slate-600 dark:text-slate-400'}`}
          >
            {{ automation: t.automation.title, payments: t.adminx.payments, users: t.automation.users, audit: t.adminx.audit }[k]}
          </button>
        ))}
      </div>
      {tab === 'automation' && <AutomationPanel />}
      {tab === 'payments' && <AdminPayments />}
      {tab === 'audit' && <AdminAudit />}
      {error && <div className="text-sm text-red-600">{error}</div>}
      {tab === 'users' && <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 text-xs uppercase text-slate-500 dark:border-slate-800">
            <tr>
              <th className="px-4 py-3">Utilisateur</th>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">Rôle</th>
              <th className="px-4 py-3">Statut</th>
              <th className="px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {users.map((u) => (
              <tr key={u.id}>
                <td className="px-4 py-3 font-medium">
                  {u.profile?.firstName} {u.profile?.lastName}
                </td>
                <td className="px-4 py-3">{u.email}</td>
                <td className="px-4 py-3">{u.role}</td>
                <td className="px-4 py-3">
                  {u.isActive ? 'Actif' : 'Désactivé'}
                </td>
                <td className="px-4 py-3 space-x-2">
                  <button
                    type="button"
                    onClick={() => toggleRole(u)}
                    className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                  >
                    Basculer Rôle
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleStatus(u)}
                    className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                  >
                    {u.isActive ? 'Désactiver' : 'Activer'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>}
    </div>
  );
}
