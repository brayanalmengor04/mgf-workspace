import { useEffect, useState } from 'react';
import { getUser } from '../../lib/auth';
import { getAppRole, getLegacyUserId, roleLabel } from '../../lib/session';
import { supabase } from '../../lib/supabase';
import AppShell from './AppShell';
import AuthGate from './AuthGate';
import PageHeader from '../ui/PageHeader';

export default function SettingsView() {
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('');
  const [legacyId, setLegacyId] = useState<number | null>(null);
  const [profileName, setProfileName] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const u = await getUser();
      setEmail(u?.email ?? '');
      const r = getAppRole(u);
      setRole(roleLabel(r));
      const lid = getLegacyUserId(u);
      setLegacyId(lid);
      if (lid) {
        const { data } = await supabase.from('users').select('name, email, role').eq('id', lid).maybeSingle();
        if (data) setProfileName(data.name);
      }
    })();
  }, []);

  return (
    <AuthGate>
      <AppShell currentPath="/app/settings">
        <div className="animate-fade-in-up space-y-6">
          <PageHeader title="Configuración" subtitle="Perfil vinculado a tu usuario legacy en public.users." />

          <div className="grid gap-4 md:grid-cols-2">
            <section className="rounded-2xl border border-white/5 bg-[#0b1220]/80 p-6">
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">Sesión Supabase Auth</h2>
              <dl className="mt-4 space-y-3 text-sm">
                <div>
                  <dt className="text-slate-500">Email</dt>
                  <dd className="font-medium text-white">{email || '—'}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Rol CRM</dt>
                  <dd className="font-medium text-[#a5b4fc]">{role}</dd>
                </div>
              </dl>
            </section>

            <section className="rounded-2xl border border-white/5 bg-[#0b1220]/80 p-6">
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">Usuario legacy</h2>
              <dl className="mt-4 space-y-3 text-sm">
                <div>
                  <dt className="text-slate-500">ID public.users</dt>
                  <dd className="font-mono text-white">{legacyId ?? '—'}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Nombre</dt>
                  <dd className="text-white">{profileName ?? '—'}</dd>
                </div>
              </dl>
            </section>
          </div>

          <div className="rounded-2xl border border-dashed border-white/10 p-6 text-sm text-slate-400">
            <p className="font-medium text-slate-300">Próximos ajustes (spec)</p>
            <ul className="mt-2 list-inside list-disc space-y-1">
              <li>Invitación de usuarios y cambio de contraseña</li>
              <li>Vista proveedor para Super Admin</li>
              <li>Preferencias PDF y plantillas</li>
            </ul>
          </div>
        </div>
      </AppShell>
    </AuthGate>
  );
}