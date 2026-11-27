import { createClient } from '@supabase/supabase-js';
import type { User } from '@supabase/supabase-js';

const STAFF = new Set(['super_admin', 'admin']);

export async function requireStaff(
  request: Request,
): Promise<{ user: User } | { response: Response }> {
  const auth = request.headers.get('Authorization');
  const token = auth?.replace(/^Bearer\s+/i, '');
  if (!token) {
    return { response: new Response(JSON.stringify({ error: 'No autenticado' }), { status: 401 }) };
  }

  const url = import.meta.env.PUBLIC_SUPABASE_URL;
  const anon = import.meta.env.PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) {
    return { response: new Response(JSON.stringify({ error: 'Supabase no configurado' }), { status: 500 }) };
  }

  const client = createClient(url, anon, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data, error } = await client.auth.getUser(token);
  if (error || !data.user) {
    return { response: new Response(JSON.stringify({ error: 'Sesión inválida' }), { status: 401 }) };
  }

  const role = (data.user.app_metadata as { role?: string } | undefined)?.role ?? '';
  if (!STAFF.has(role)) {
    return { response: new Response(JSON.stringify({ error: 'Solo administradores' }), { status: 403 }) };
  }

  return { user: data.user };
}

export function randomPassword(len = 14): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#';
  let out = '';
  const bytes = crypto.getRandomValues(new Uint8Array(len));
  for (let i = 0; i < len; i++) out += chars[bytes[i]! % chars.length];
  return out;
}

export const LEGACY_PASSWORD_PLACEHOLDER =
  '$2y$10$QUOTIX.SUPABASE.AUTH.ONLY.PLACEHOLDER.NOTFORLOGIN.XXXXXXXXXX';