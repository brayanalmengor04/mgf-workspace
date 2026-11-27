import type { APIRoute } from 'astro';
import { chatWithGemini } from '../../../server/gemini';
import { buildFinancialContext } from '../../../server/financial-context';

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  try {
    const body = (await request.json()) as { message?: string; context?: string };
    const message = body.message?.trim();
    if (!message) {
      return new Response(JSON.stringify({ error: 'Mensaje vacío' }), { status: 400 });
    }
    const auth = request.headers.get('Authorization');
    const token = auth?.replace(/^Bearer\s+/i, '');
    const ctx = token ? await buildFinancialContext(token) : body.context;
    const reply = await chatWithGemini(message, ctx);
    return new Response(JSON.stringify({ reply }), {
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Error del asistente';
    return new Response(JSON.stringify({ error: msg }), { status: 500 });
  }
};