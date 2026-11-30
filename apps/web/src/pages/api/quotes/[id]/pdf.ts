import type { APIRoute } from 'astro';
import { createClient } from '@supabase/supabase-js';
import type { Database } from '../../../../../../types/supabase-database.types';
import { renderQuotePdf } from '../../../../server/pdf/quote-pdf';
import { pdfError, pdfResponse } from '../../../../server/pdf/pdf-response';

export const prerender = false;

export const GET: APIRoute = async ({ params, request, url }) => {
  const id = Number(params.id);
  const disposition = url.searchParams.get('disposition') === 'inline' ? 'inline' : 'attachment';

  const authHeader = request.headers.get('Authorization');
  const supabaseUrl = import.meta.env.PUBLIC_SUPABASE_URL;
  const anon = import.meta.env.PUBLIC_SUPABASE_ANON_KEY;
  if (!authHeader?.startsWith('Bearer ') || !supabaseUrl || !anon) return new Response('No autorizado', { status: 401 });

  const client = createClient<Database>(supabaseUrl, anon, { global: { headers: { Authorization: authHeader } } });
  const { data: quote } = await client.from('quotes').select('*').eq('id', id).maybeSingle();
  if (!quote) return new Response('No encontrado', { status: 404 });
  const { data: items } = await client.from('quote_items').select('*').eq('quote_id', id).order('sort_order');

  let primaryColor: string | null = null;
  if (quote.quote_template_id) {
    const { data: tpl } = await client
      .from('quote_templates')
      .select('primary_color')
      .eq('id', quote.quote_template_id)
      .maybeSingle();
    primaryColor = tpl?.primary_color ?? null;
  }

  try {
    const pdf = await renderQuotePdf(quote, items ?? [], { primaryColor });
    const filename = `${quote.quote_number || `cotizacion-${id}`}.pdf`;
    return pdfResponse(pdf, filename, disposition);
  } catch (err) {
    console.error('[pdf] quote render failed', err);
    return pdfError('No se pudo generar el PDF de la cotización');
  }
};