import { GoogleGenerativeAI } from '@google/generative-ai';
import { getGeminiApiKey, getGeminiModel } from './gemini-env';

const SYSTEM = `Eres el asistente financiero de QUOTIX (antes MGF). Ayudas con presupuestos quincenales, ahorros y cotizaciones en Panamá.
Responde en español, claro y accionable. Si no tienes datos concretos, pregunta o sugiere revisar el módulo correspondiente.`;

export async function chatWithGemini(userMessage: string, contextHint?: string): Promise<string> {
  const key = getGeminiApiKey();
  if (!key) {
    return 'No encontré GEMINI_API_KEY. Colócala en la raíz del repo (.env) o en apps/web/.env — la misma que usa Laravel. Reinicia `just astro-dev` después de guardar.';
  }

  const genAI = new GoogleGenerativeAI(key);
  const model = genAI.getGenerativeModel({
    model: getGeminiModel(),
    systemInstruction: contextHint ? `${SYSTEM}\n\nContexto:\n${contextHint}` : SYSTEM,
  });

  const result = await model.generateContent(userMessage);
  return result.response.text().trim();
}