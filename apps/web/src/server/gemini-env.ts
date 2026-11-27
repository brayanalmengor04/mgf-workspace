import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

let cachedKey: string | undefined;
let cachedModel: string | undefined;

/** Evita que Vite/Netlify inlined la clave en el artefacto del build (solo runtime). */
function runtimeEnv(name: string): string | undefined {
  const v = process.env[name];
  if (typeof v !== 'string') return undefined;
  const t = v.trim();
  return t || undefined;
}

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

function readGeminiFromLocalDotEnv(): { key?: string; model?: string; visionModel?: string } {
  if (!import.meta.env.DEV) return {};

  const webEnv = readEnvFile(join(webRoot(), '.env'));
  const rootEnv = readEnvFile(join(repoRoot(), '.env'));

  const key = webEnv.GEMINI_API_KEY?.trim() || rootEnv.GEMINI_API_KEY?.trim();
  const model = webEnv.GEMINI_MODEL?.trim() || rootEnv.GEMINI_MODEL?.trim();
  const visionModel = webEnv.GEMINI_VISION_MODEL?.trim() || rootEnv.GEMINI_VISION_MODEL?.trim();

  return { key, model, visionModel };
}

/** Clave Gemini: solo `process.env` en prod (Netlify runtime). En dev también lee `.env` local. */
export function getGeminiApiKey(): string | undefined {
  if (cachedKey) return cachedKey;

  const fromProcess = runtimeEnv('GEMINI_API_KEY');
  if (fromProcess) {
    cachedKey = fromProcess;
    return cachedKey;
  }

  const fromFile = readGeminiFromLocalDotEnv().key;
  if (fromFile) {
    cachedKey = fromFile;
    return cachedKey;
  }

  return undefined;
}

export function getGeminiModel(): string {
  if (cachedModel) return cachedModel;

  const candidates = [
    runtimeEnv('GEMINI_MODEL'),
    readGeminiFromLocalDotEnv().model,
  ];

  for (const c of candidates) {
    if (c) {
      cachedModel = c;
      return cachedModel;
    }
  }

  cachedModel = 'gemini-2.0-flash';
  return cachedModel;
}

export function getGeminiVisionModel(): string {
  const candidates = [
    runtimeEnv('GEMINI_VISION_MODEL'),
    readGeminiFromLocalDotEnv().visionModel,
    getGeminiModel(),
  ];
  for (const c of candidates) {
    if (c) return c;
  }
  return 'gemini-2.0-flash';
}