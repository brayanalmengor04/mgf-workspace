import type { SupabaseClient } from '@supabase/supabase-js';
import { getSupabaseAdmin } from './supabase-admin';
import { inviteEmailHtml, mailConfigured, sendBrevoMail } from './mail-brevo';
import { LEGACY_PASSWORD_PLACEHOLDER, randomPassword } from './require-staff';

export type UserInput = {
  name: string;
  email: string;
  role: string;
  is_active?: boolean;
  send_invite?: boolean;
  password?: string;
};

function normalizeRole(role: string): string {
  const r = role.trim().toLowerCase();
  if (r === 'super_admin' || r === 'super admin') return 'super_admin';
  if (r === 'admin') return 'admin';
  return 'provider';
}

function siteLoginUrl(): string {
  const base = process.env['PUBLIC_SITE_URL'] ?? import.meta.env.PUBLIC_SITE_URL ?? 'https://quotixpa.netlify.app';
  return `${base.replace(/\/$/, '')}/app/login`;
}

async function syncAuthUser(
  admin: SupabaseClient,
  row: { id: number; email: string; name: string; role: string },
  password: string,
): Promise<void> {
  const appRole = normalizeRole(row.role);
  const meta = { role: appRole, legacy_user_id: row.id };
  const { data: listed } = await admin.auth.admin.listUsers({ page: 1, perPage: 500 });
  const existing = listed.users.find((u) => u.email?.toLowerCase() === row.email.toLowerCase());

  if (existing) {
    const { error } = await admin.auth.admin.updateUserById(existing.id, {
      email: row.email,
      password,
      email_confirm: true,
      app_metadata: meta,
      user_metadata: { full_name: row.name },
    });
    if (error) throw new Error(error.message);
    return;
  }

  const { error } = await admin.auth.admin.createUser({
    email: row.email,
    password,
    email_confirm: true,
    app_metadata: meta,
    user_metadata: { full_name: row.name },
  });
  if (error) throw new Error(error.message);
}

export async function createCrmUser(input: UserInput): Promise<{ id: number; tempPassword?: string }> {
  const admin = getSupabaseAdmin();
  const email = input.email.trim().toLowerCase();
  const name = input.name.trim();
  const role = normalizeRole(input.role);
  const is_active = input.is_active !== false;

  const { data: dup } = await admin.from('users').select('id').eq('email', email).maybeSingle();
  if (dup) throw new Error('Ya existe un usuario con ese correo.');

  const tempPassword = input.password?.trim() || randomPassword();
  const { data: inserted, error } = await admin
    .from('users')
    .insert({
      name,
      email,
      role,
      is_active,
      password: LEGACY_PASSWORD_PLACEHOLDER,
    })
    .select('id, email, name, role')
    .single();

  if (error || !inserted) throw new Error(error?.message ?? 'No se pudo crear en public.users');

  await syncAuthUser(admin, inserted, tempPassword);

  if (input.send_invite !== false && mailConfigured()) {
    const brand = process.env['PUBLIC_APP_BRAND'] ?? import.meta.env.PUBLIC_APP_BRAND ?? 'QUOTIX';
    await sendBrevoMail({
      to: email,
      subject: `Acceso a ${brand}`,
      html: inviteEmailHtml({
        name,
        email,
        password: tempPassword,
        loginUrl: siteLoginUrl(),
        brand,
      }),
    });
  }

  return { id: inserted.id, tempPassword: input.send_invite === false ? tempPassword : undefined };
}

export async function updateCrmUser(
  id: number,
  patch: Partial<UserInput> & { reset_password?: boolean; send_invite?: boolean },
): Promise<void> {
  const admin = getSupabaseAdmin();
  const { data: row, error: fetchErr } = await admin.from('users').select('*').eq('id', id).maybeSingle();
  if (fetchErr || !row) throw new Error('Usuario no encontrado.');

  const next = {
    name: patch.name?.trim() ?? row.name,
    email: patch.email?.trim().toLowerCase() ?? row.email,
    role: patch.role ? normalizeRole(patch.role) : row.role,
    is_active: patch.is_active ?? row.is_active,
  };

  const { error } = await admin.from('users').update(next).eq('id', id);
  if (error) throw new Error(error.message);

  let password = patch.password?.trim();
  if (patch.reset_password && !password) password = randomPassword();

  if (password) {
    await syncAuthUser(admin, { id, ...next }, password);
    if (patch.send_invite !== false && mailConfigured()) {
      const brand = process.env['PUBLIC_APP_BRAND'] ?? import.meta.env.PUBLIC_APP_BRAND ?? 'QUOTIX';
      await sendBrevoMail({
        to: next.email,
        subject: `Nueva contraseña — ${brand}`,
        html: inviteEmailHtml({
          name: next.name,
          email: next.email,
          password,
          loginUrl: siteLoginUrl(),
          brand,
        }),
      });
    }
  } else if (next.email !== row.email || next.role !== row.role || next.name !== row.name) {
    const { data: listed } = await admin.auth.admin.listUsers({ page: 1, perPage: 500 });
    const authUser = listed.users.find((u) => u.email?.toLowerCase() === row.email.toLowerCase());
    if (authUser) {
      await admin.auth.admin.updateUserById(authUser.id, {
        email: next.email,
        app_metadata: { role: normalizeRole(next.role), legacy_user_id: id },
        user_metadata: { full_name: next.name },
      });
    }
  }
}