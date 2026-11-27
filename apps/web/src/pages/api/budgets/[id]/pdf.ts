import type { APIRoute } from 'astro';
import { createClient } from '@supabase/supabase-js';
import type { Database } from '../../../../../../types/supabase-database.types';
import { renderBudgetHtml } from '../../../../server/pdf/budget-document';
import { htmlToPdfBuffer, pdfResponse } from '../../../../server/pdf/html-to-pdf';

export const prerender = false;

export const GET: APIRoute = async ({ params, request, url }) => {
  const id = Number(params.id);
  if (!Number.isFinite(id)) return new Response('ID inválido', { status: 400 });

  const wantHtml = url.searchParams.get('format') === 'html';

  const authHeader = request.headers.get('Authorization');
  const anon = import.meta.env.PUBLIC_SUPABASE_ANON_KEY;
  const supabaseUrl = import.meta.env.PUBLIC_SUPABASE_URL;
  if (!authHeader?.startsWith('Bearer ') || !supabaseUrl || !anon) {
    return new Response('No autorizado', { status: 401 });
  }

  const userClient = createClient<Database>(supabaseUrl, anon, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: plan, error: e1 } = await userClient.from('budget_plans').select('*').eq('id', id).maybeSingle();
  if (e1 || !plan) return new Response('Presupuesto no encontrado', { status: 404 });

  const { data: items } = await userClient.from('budget_plan_items').select('*').eq('budget_plan_id', id).order('sort_order');

  const html = renderBudgetHtml(plan, items ?? []);

  if (wantHtml) {
    return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
  }

  try {
    const pdf = await htmlToPdfBuffer(html);
    const filename = `${plan.budget_number || `presupuesto-${id}`}.pdf`;
    return pdfResponse(pdf, filename);
  } catch (err) {
    console.error('[pdf] budget render failed', err);
    return new Response(html, {
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'X-Pdf-Fallback': '1',
      },
    });
  }
};