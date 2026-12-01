'use client';

import React, { useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api-client';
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
      <h1 className="text-2xl font-bold">Administration des utilisateurs</h1>
      {error && <div className="text-sm text-red-600">{error}</div>}
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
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
      </div>
    </div>
  );
}
