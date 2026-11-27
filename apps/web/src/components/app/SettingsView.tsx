import { useEffect, useState } from 'react';
import { getUser, requestPasswordReset } from '../../lib/auth';
import { getAppRole, getLegacyUserId, roleLabel } from '../../lib/session';
import { isStaffRole, isSuperAdmin } from '../../lib/roles';
import { supabase } from '../../lib/supabase';
import AppShell from './AppShell';
import AuthGate from './AuthGate';
import PageHeader from '../ui/PageHeader';

export default function SettingsView() {
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('');
  const [legacyId, setLegacyId] = useState<number | null>(null);
  const [profileName, setProfileName] = useState<string | null>(null);
  const [staff, setStaff] = useState(false);
  const [superAdmin, setSuperAdmin] = useState(false);
  const [providerView, setProviderView] = useState(false);

  useEffect(() => {
    (async () => {
      const u = await getUser();
      setEmail(u?.email ?? '');
      const r = getAppRole(u);
      setRole(roleLabel(r));
      setStaff(isStaffRole(r));
      setSuperAdmin(isSuperAdmin(r));
      const lid = getLegacyUserId(u);
      setLegacyId(lid);
      if (lid) {
        const { data } = await supabase.from('users').select('name, email, role').eq('id', lid).maybeSingle();
        if (data) setProfileName(data.name);
      }
    })();
  }, []);

  const sendReset = async () => {
    if (!email) return;
    await requestPasswordReset(email);
    alert('Revisa tu correo para restablecer la contraseña.');
  };

  return (
    <AuthGate>
      <AppShell currentPath="/app/settings">
        <div className="animate-fade-in-up space-y-6">
          <PageHeader title="Configuración" subtitle="Perfil, administración y preferencias del panel QUOTIX." />

          <div className="grid gap-4 lg:grid-cols-2">
            <section className="crm-card p-6">
              <h2 className="text-sm font-bold uppercase tracking-wider text-[var(--crm-text-dim)]">Tu perfil</h2>
              <dl className="mt-4 space-y-3 text-sm">
                <div>
                  <dt className="text-[var(--crm-text-dim)]">Email</dt>
                  <dd className="font-medium text-[var(--crm-text)]">{email || '—'}</dd>
                </div>
                <div>
                  <dt className="text-[var(--crm-text-dim)]">Rol CRM</dt>
                  <dd className="font-medium text-[var(--color-mgf-primary)]">{role}</dd>
                </div>
                <div>
                  <dt className="text-[var(--crm-text-dim)]">Nombre (legacy)</dt>
                  <dd className="text-[var(--crm-text)]">{profileName ?? '—'}</dd>
                </div>
              </dl>
              <button type="button" onClick={sendReset} className="crm-btn-primary mt-5 px-4 py-2 text-xs">
                Enviar enlace de cambio de contraseña
              </button>
            </section>

            <section className="crm-card p-6">
              <h2 className="text-sm font-bold uppercase tracking-wider text-[var(--crm-text-dim)]">Usuario legacy</h2>
              <dl className="mt-4 space-y-3 text-sm">
                <div>
                  <dt className="text-[var(--crm-text-dim)]">ID public.users</dt>
                  <dd className="font-mono text-[var(--crm-text)]">{legacyId ?? '—'}</dd>
                </div>
              </dl>
              {staff ? (
                <a href="/app/users" className="mt-5 inline-flex text-sm font-semibold text-[var(--color-mgf-primary)] hover:underline">
                  Ir a administración de usuarios →
                </a>
              ) : (
                <p className="mt-5 text-xs text-[var(--crm-text-muted)]">Invitaciones y altas: solo administradores.</p>
              )}
            </section>
          </div>

          {superAdmin ? (
            <section className="crm-card border-dashed p-6">
              <h2 className="text-sm font-bold text-[var(--crm-text)]">Vista proveedor (Super Admin)</h2>
              <p className="mt-1 text-xs text-[var(--crm-text-muted)]">
                Simula el panel como proveedor para revisar datos aislados — persistencia en próxima iteración.
              </p>
              <label className="mt-4 flex cursor-pointer items-center gap-3 text-sm">
                <input
                  type="checkbox"
                  checked={providerView}
                  onChange={(e) => setProviderView(e.target.checked)}
                  className="h-4 w-4 rounded border-[var(--crm-border)]"
                />
                Ver como proveedor
              </label>
            </section>
          ) : null}

          <section className="crm-card p-6">
            <h2 className="text-sm font-bold text-[var(--crm-text)]">Preferencias PDF y plantillas</h2>
            <p className="mt-1 text-xs text-[var(--crm-text-muted)]">Layout por defecto, logo en cotizaciones y pie de página — en desarrollo.</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className="block text-xs font-semibold text-[var(--crm-text-dim)]">
                Layout PDF presupuesto
                <select disabled className="mgf-input mt-1 text-sm opacity-70">
                  <option>Classic (actual)</option>
                </select>
              </label>
              <label className="block text-xs font-semibold text-[var(--crm-text-dim)]">
                Layout PDF cotización
                <select disabled className="mgf-input mt-1 text-sm opacity-70">
                  <option>Classic (actual)</option>
                </select>
              </label>
            </div>
          </section>
        </div>
      </AppShell>
    </AuthGate>
  );
}