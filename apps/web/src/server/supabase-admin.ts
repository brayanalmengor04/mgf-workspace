import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { serverEnv } from './runtime-env';

let cached: SupabaseClient | null = null;

export function getSupabaseAdmin(): SupabaseClient {
  if (cached) return cached;
  const url = serverEnv('PUBLIC_SUPABASE_URL') ?? import.meta.env.PUBLIC_SUPABASE_URL;
  const key = serverEnv('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !key) {
    throw new Error('Falta SUPABASE_SERVICE_ROLE_KEY o PUBLIC_SUPABASE_URL (solo servidor).');
  }
  cached = createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  return cached;
}