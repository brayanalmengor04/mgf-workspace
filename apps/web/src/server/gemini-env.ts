import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

let cachedKey: string | undefined;
let cachedModel: string | undefined;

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

function repoRoot(): string {
  return fileURLToPath(new URL('../../../..', import.meta.url));
}

function webRoot(): string {
  return fileURLToPath(new URL('../../..', import.meta.url));
}

/** Misma clave que Laravel: apps/web/.env, luego raíz del monorepo, luego process.env. */
export function getGeminiApiKey(): string | undefined {
  if (cachedKey) return cachedKey;

  const fromMeta = (import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env?.GEMINI_API_KEY;
  const fromProcess = process.env.GEMINI_API_KEY;
  if (fromMeta?.trim()) {
    cachedKey = fromMeta.trim();
    return cachedKey;
  }
  if (fromProcess?.trim()) {
    cachedKey = fromProcess.trim();
    return cachedKey;
  }

  const webEnv = readEnvFile(join(webRoot(), '.env'));
  if (webEnv.GEMINI_API_KEY?.trim()) {
    cachedKey = webEnv.GEMINI_API_KEY.trim();
    return cachedKey;
  }

  const rootEnv = readEnvFile(join(repoRoot(), '.env'));
  if (rootEnv.GEMINI_API_KEY?.trim()) {
    cachedKey = rootEnv.GEMINI_API_KEY.trim();
    return cachedKey;
  }

  return undefined;
}

export function getGeminiModel(): string {
  if (cachedModel) return cachedModel;

  const metaEnv = (import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env;
  const candidates = [
    metaEnv?.GEMINI_MODEL,
    process.env.GEMINI_MODEL,
    readEnvFile(join(webRoot(), '.env')).GEMINI_MODEL,
    readEnvFile(join(repoRoot(), '.env')).GEMINI_MODEL,
  ];

  for (const c of candidates) {
    if (c?.trim()) {
      cachedModel = c.trim();
      return cachedModel;
    }
  }

  cachedModel = 'gemini-2.0-flash';
  return cachedModel;
}

export function getGeminiVisionModel(): string {
  const metaEnv = (import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env;
  const candidates = [
    metaEnv?.GEMINI_VISION_MODEL,
    process.env.GEMINI_VISION_MODEL,
    readEnvFile(join(repoRoot(), '.env')).GEMINI_VISION_MODEL,
    getGeminiModel(),
  ];
  for (const c of candidates) {
    if (c?.trim()) return c.trim();
  }
  return 'gemini-2.0-flash';
}