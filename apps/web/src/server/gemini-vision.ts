import { GoogleGenerativeAI } from '@google/generative-ai';

const PROMPT = `Extrae un presupuesto desde esta imagen. Responde SOLO JSON válido:
{
  "net_income": number,
  "period": "string",
  "title": "string",
  "items": [{"concept": "string", "amount": number, "category_type": "fixed_expense|savings|other"}],
  "warnings": ["string"]
}
Montos en números. category_type: fixed_expense para gastos fijos, savings para ahorro.`;

export async function extractBudgetFromImage(base64: string, mimeType: string) {
  const { getGeminiApiKey, getGeminiVisionModel } = await import('./gemini-env');
  const key = getGeminiApiKey();
  if (!key) throw new Error('GEMINI_API_KEY no configurada (raíz .env o apps/web/.env)');

  const genAI = new GoogleGenerativeAI(key);
  const model = genAI.getGenerativeModel({
    model: getGeminiVisionModel(),
  });

  const result = await model.generateContent([
    { text: PROMPT },
    { inlineData: { mimeType, data: base64 } },
  ]);
  const text = result.response.text().trim();
  const jsonMatch = text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error('La IA no devolvió JSON');
  return JSON.parse(jsonMatch[0]) as {
    net_income?: number;
    period?: string;
    title?: string;
    items?: { concept: string; amount: number; category_type: string }[];
    warnings?: string[];
  };
}