import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

function parseDotEnv(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const line of text.split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith('#')) continue;
    const eq = t.indexOf('=');
    if (eq <= 0) continue;
    const key = t.slice(0, eq).trim();
    let val = t.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    out[key] = val;
  }
  return out;
}

function readEnvFile(path: string): Record<string, string> {
  if (!existsSync(path)) return {};
  try {
    return parseDotEnv(readFileSync(path, 'utf8'));
  } catch {
    return {};
  }
}

const webRoot = fileURLToPath(new URL('../../..', import.meta.url));
const repoRoot = fileURLToPath(new URL('../../../..', import.meta.url));

/** Solo runtime / dev local — nunca import.meta.env para secretos. */
export function serverEnv(name: string): string | undefined {
  const fromProcess = process.env[name];
  if (typeof fromProcess === 'string' && fromProcess.trim()) return fromProcess.trim();
  if (!import.meta.env.DEV) return undefined;
  const web = readEnvFile(join(webRoot, '.env'));
  const root = readEnvFile(join(repoRoot, '.env'));
  const rootSupabase = readEnvFile(join(repoRoot, '.env.supabase'));
  return web[name]?.trim() || root[name]?.trim() || rootSupabase[name]?.trim() || undefined;
}