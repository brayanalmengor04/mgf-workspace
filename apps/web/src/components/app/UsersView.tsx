import { useEffect, useState } from 'react';
import { getUser } from '../../lib/auth';
import { getAppRole, roleLabel } from '../../lib/session';
import { isStaffRole } from '../../lib/roles';
import { supabase } from '../../lib/supabase';
import AppShell from './AppShell';
import AuthGate from './AuthGate';
import PageHeader from '../ui/PageHeader';
import type { Database } from '../../../../../types/supabase-database.types';

type UserRow = Database['public']['Tables']['users']['Row'];

export default function UsersView() {
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [rows, setRows] = useState<UserRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');

  useEffect(() => {
    (async () => {
      const u = await getUser();
      const role = getAppRole(u);
      setAllowed(isStaffRole(role));
      if (!isStaffRole(role)) return;

      const { data, error: err } = await supabase.from('users').select('id, name, email, role, is_active, created_at').order('name');
      if (err) setError(err.message);
      else setRows(data ?? []);
    })();
  }, []);

  return (
    <AuthGate>
      <AppShell currentPath="/app/users">
        <div className="animate-fade-in-up space-y-6">
          <PageHeader
            title="Usuarios"
            subtitle="Gestión interna — el alta en Supabase Auth la hace un administrador (sin registro público)."
          />

          {allowed === false ? (
            <div className="crm-card p-6 text-sm text-[var(--crm-text-muted)]">
              Solo administradores pueden ver esta sección. Si necesitas acceso, contacta a un Super Admin.
            </div>
          ) : null}

          {allowed ? (
            <>
              <div className="crm-card grid gap-4 p-6 md:grid-cols-2">
                <div>
                  <h2 className="text-sm font-bold text-[var(--crm-text)]">Invitar usuario</h2>
                  <p className="mt-1 text-xs text-[var(--crm-text-muted)]">
                    Próximo paso: invitación por correo (Supabase Admin / función edge). Por ahora crea el usuario en el dashboard
                    de Supabase y vincula <code className="text-[10px]">legacy_user_id</code> en metadatos.
                  </p>
                </div>
                <form
                  className="flex flex-col gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    alert(
                      `Copia para administración:\nEmail: ${inviteEmail}\nNombre: ${inviteName}\n\nCrear en Supabase → Authentication → Users → Add user. Desactiva "Confirm email" si es interno.`,
                    );
                  }}
                >
                  <input className="mgf-input text-sm" type="email" placeholder="correo@empresa.com" value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} required />
                  <input className="mgf-input text-sm" placeholder="Nombre completo" value={inviteName} onChange={(e) => setInviteName(e.target.value)} required />
                  <button type="submit" className="crm-btn-primary self-start px-5 py-2 text-sm">
                    Preparar invitación
                  </button>
                </form>
              </div>

              {error ? (
                <p className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-700 dark:text-red-200">{error}</p>
              ) : null}

              <div className="crm-card overflow-hidden">
                <div className="mgf-table overflow-x-auto">
                  <table className="w-full min-w-[640px] text-left text-sm">
                    <thead>
                      <tr>
                        <th>Nombre</th>
                        <th>Email</th>
                        <th>Rol (legacy)</th>
                        <th>Estado</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((u) => (
                        <tr key={u.id}>
                          <td className="font-medium text-[var(--crm-text)]">{u.name}</td>
                          <td className="text-[var(--crm-text-muted)]">{u.email}</td>
                          <td>{roleLabel(u.role as 'provider')}</td>
                          <td>
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                                u.is_active ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' : 'bg-slate-500/15 text-slate-600'
                              }`}
                            >
                              {u.is_active ? 'Activo' : 'Inactivo'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          ) : allowed === null ? (
            <p className="text-[var(--crm-text-muted)]">Verificando permisos…</p>
          ) : null}
        </div>
      </AppShell>
    </AuthGate>
  );
}