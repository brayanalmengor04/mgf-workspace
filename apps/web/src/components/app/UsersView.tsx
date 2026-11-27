import { useCallback, useEffect, useState } from 'react';
import { getSession, getUser } from '../../lib/auth';
import { getAppRole, roleLabel } from '../../lib/session';
import { isStaffRole } from '../../lib/roles';
import { supabase } from '../../lib/supabase';
import AppShell from './AppShell';
import AuthGate from './AuthGate';
import PageHeader from '../ui/PageHeader';
import Pagination, { LIST_PAGE_SIZE } from '../ui/Pagination';
import type { Database } from '../../../../../types/supabase-database.types';

type UserRow = Pick<Database['public']['Tables']['users']['Row'], 'id' | 'name' | 'email' | 'role' | 'is_active' | 'created_at'>;

type Draft = {
  id?: number;
  name: string;
  email: string;
  role: string;
  is_active: boolean;
  send_invite: boolean;
  reset_password: boolean;
};

const ROLE_OPTIONS = [
  { value: 'super_admin', label: 'Super Admin' },
  { value: 'admin', label: 'Admin' },
  { value: 'provider', label: 'Proveedor' },
];

const emptyDraft = (): Draft => ({
  name: '',
  email: '',
  role: 'provider',
  is_active: true,
  send_invite: true,
  reset_password: false,
});

export default function UsersView() {
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [rows, setRows] = useState<UserRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [mailOk, setMailOk] = useState<boolean | null>(null);
  const [page, setPage] = useState(0);

  const load = useCallback(async () => {
    const { data, error: err } = await supabase
      .from('users')
      .select('id, name, email, role, is_active, created_at')
      .order('name');
    if (err) setError(err.message);
    else setRows(data ?? []);
  }, []);

  useEffect(() => {
    (async () => {
      const u = await getUser();
      const role = getAppRole(u);
      setAllowed(isStaffRole(role));
      if (!isStaffRole(role)) return;
      await load();
    })();
  }, [load]);

  async function apiCall(method: string, path: string, body?: unknown) {
    const session = await getSession();
    if (!session?.access_token) throw new Error('Sin sesión');
    const res = await fetch(path, {
      method,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.access_token}`,
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = (await res.json()) as { error?: string; mail_sent?: boolean; temp_password?: string };
    if (!res.ok) throw new Error(data.error ?? 'Error de API');
    return data;
  }

  async function saveDraft() {
    if (!draft) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      if (draft.id) {
        await apiCall('PATCH', `/api/admin/users/${draft.id}`, {
          name: draft.name,
          email: draft.email,
          role: draft.role,
          is_active: draft.is_active,
          reset_password: draft.reset_password,
          send_invite: draft.send_invite,
        });
        setMessage(draft.reset_password ? 'Usuario actualizado. Si Brevo está activo, se envió el correo.' : 'Usuario actualizado.');
      } else {
        const r = await apiCall('POST', '/api/admin/users', {
          name: draft.name,
          email: draft.email,
          role: draft.role,
          is_active: draft.is_active,
          send_invite: draft.send_invite,
        });
        setMailOk(r.mail_sent ?? null);
        setMessage(
          r.mail_sent
            ? 'Usuario creado y correo enviado.'
            : `Usuario creado.${r.temp_password ? ` Contraseña temporal (solo dev): ${r.temp_password}` : ' Configura Brevo en Netlify para enviar correo.'}`,
        );
      }
      setDraft(null);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthGate>
      <AppShell currentPath="/app/users">
        <div className="animate-fade-in-up space-y-6">
          <PageHeader
            title="Usuarios"
            subtitle="CRUD + alta en Supabase Auth. Invitaciones por Brevo (misma config que Laravel/Railway)."
          />

          {allowed === false ? (
            <div className="crm-card p-6 text-sm text-[var(--crm-text-muted)]">
              Solo administradores pueden ver esta sección.
            </div>
          ) : null}

          {allowed ? (
            <>
              <div className="flex flex-wrap gap-2">
                <button type="button" className="crm-btn-primary px-4 py-2 text-sm" onClick={() => setDraft(emptyDraft())}>
                  + Nuevo usuario
                </button>
                <button type="button" className="rounded-xl border border-[var(--crm-border)] px-4 py-2 text-sm" onClick={() => load()}>
                  Actualizar lista
                </button>
              </div>

              {error ? (
                <p className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-700 dark:text-red-200">{error}</p>
              ) : null}
              {message ? (
                <p className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-800 dark:text-emerald-200">{message}</p>
              ) : null}

              {draft ? (
                <form
                  className="crm-card grid gap-4 p-6 md:grid-cols-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void saveDraft();
                  }}
                >
                  <h2 className="md:col-span-2 text-sm font-bold text-[var(--crm-text)]">
                    {draft.id ? `Editar #${draft.id}` : 'Nuevo usuario'}
                  </h2>
                  <label className="text-xs font-semibold text-[var(--crm-text-dim)]">
                    Nombre
                    <input className="mgf-input mt-1 text-sm" required value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
                  </label>
                  <label className="text-xs font-semibold text-[var(--crm-text-dim)]">
                    Correo
                    <input className="mgf-input mt-1 text-sm" type="email" required value={draft.email} onChange={(e) => setDraft({ ...draft, email: e.target.value })} />
                  </label>
                  <label className="text-xs font-semibold text-[var(--crm-text-dim)]">
                    Rol
                    <select className="mgf-input mt-1 text-sm" value={draft.role} onChange={(e) => setDraft({ ...draft, role: e.target.value })}>
                      {ROLE_OPTIONS.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex items-center gap-2 text-sm text-[var(--crm-text)]">
                    <input type="checkbox" checked={draft.is_active} onChange={(e) => setDraft({ ...draft, is_active: e.target.checked })} />
                    Activo
                  </label>
                  <label className="flex items-center gap-2 text-sm text-[var(--crm-text)]">
                    <input type="checkbox" checked={draft.send_invite} onChange={(e) => setDraft({ ...draft, send_invite: e.target.checked })} />
                    Enviar correo (Brevo)
                  </label>
                  {draft.id ? (
                    <label className="md:col-span-2 flex items-center gap-2 text-sm text-[var(--crm-text)]">
                      <input type="checkbox" checked={draft.reset_password} onChange={(e) => setDraft({ ...draft, reset_password: e.target.checked })} />
                      Generar nueva contraseña y notificar
                    </label>
                  ) : null}
                  <div className="md:col-span-2 flex gap-2">
                    <button type="submit" disabled={busy} className="crm-btn-primary px-5 py-2 text-sm">
                      {busy ? 'Guardando…' : 'Guardar'}
                    </button>
                    <button type="button" className="rounded-xl px-4 py-2 text-sm text-[var(--crm-text-muted)]" onClick={() => setDraft(null)}>
                      Cancelar
                    </button>
                  </div>
                </form>
              ) : null}

              <div className="crm-card overflow-hidden">
                <div className="mgf-table overflow-x-auto">
                  <table className="w-full min-w-[720px] text-left text-sm">
                    <thead>
                      <tr>
                        <th>Nombre</th>
                        <th>Email</th>
                        <th>Rol</th>
                        <th>Estado</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {rows.slice(page * LIST_PAGE_SIZE, (page + 1) * LIST_PAGE_SIZE).map((u) => (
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
                          <td className="text-right">
                            <button
                              type="button"
                              className="crm-link text-xs font-semibold"
                              onClick={() =>
                                setDraft({
                                  id: u.id,
                                  name: u.name,
                                  email: u.email,
                                  role: u.role,
                                  is_active: u.is_active,
                                  send_invite: true,
                                  reset_password: false,
                                })
                              }
                            >
                              Editar
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <Pagination page={page} pageSize={LIST_PAGE_SIZE} total={rows.length} onPageChange={setPage} />
              </div>

              {mailOk === false ? (
                <p className="text-xs text-amber-700 dark:text-amber-300">
                  Brevo no configurado en servidor. Añade BREVO_API_KEY y MAIL_FROM_ADDRESS en Netlify (ver docs/railway-mail-env.txt).
                </p>
              ) : null}
            </>
          ) : allowed === null ? (
            <p className="text-[var(--crm-text-muted)]">Verificando permisos…</p>
          ) : null}
        </div>
      </AppShell>
    </AuthGate>
  );
}