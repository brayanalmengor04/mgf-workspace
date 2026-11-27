import type { User } from '@supabase/supabase-js';

export type AppRole = 'super_admin' | 'admin' | 'provider' | string;

export function getAppRole(user: User | null | undefined): AppRole {
  return (user?.app_metadata as { role?: string } | undefined)?.role ?? 'provider';
}

export function getLegacyUserId(user: User | null | undefined): number | null {
  const raw = (user?.app_metadata as { legacy_user_id?: number | string } | undefined)?.legacy_user_id;
  if (raw === undefined || raw === null) return null;
  const n = typeof raw === 'number' ? raw : parseInt(String(raw), 10);
  return Number.isFinite(n) ? n : null;
}

export function roleLabel(role: AppRole): string {
  if (role === 'super_admin') return 'Super Admin';
  if (role === 'admin') return 'Admin';
  if (role === 'provider') return 'Proveedor';
  return role;
}