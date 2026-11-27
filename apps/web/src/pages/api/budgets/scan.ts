import type { APIRoute } from 'astro';
import { extractBudgetFromImage } from '../../../server/gemini-vision';

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  try {
    const body = (await request.json()) as { imageBase64?: string; mimeType?: string };
    if (!body.imageBase64 || !body.mimeType) {
      return new Response(JSON.stringify({ error: 'Falta imagen' }), { status: 400 });
    }
    const raw = await extractBudgetFromImage(body.imageBase64, body.mimeType);
    return new Response(JSON.stringify({ data: raw }), {
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Error de escaneo';
    return new Response(JSON.stringify({ error: msg }), { status: 500 });
  }
};