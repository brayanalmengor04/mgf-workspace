import { createClient } from '@supabase/supabase-js';
import type { Database } from '../../../../types/supabase-database.types';

/** Contexto breve para el chatbot (paridad FinancialContextService). */
export async function buildFinancialContext(accessToken: string): Promise<string> {
  const url = import.meta.env.PUBLIC_SUPABASE_URL;
  const anon = import.meta.env.PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) return '';

  const client = createClient<Database>(url, anon, {
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
  });

  const { data: latest } = await client
    .from('budget_plans')
    .select('title, remaining_balance, net_income, currency, status')
    .eq('status', 'issued')
    .order('id', { ascending: false })
    .limit(1)
    .maybeSingle();

  const { count: quotes } = await client.from('quotes').select('id', { count: 'exact', head: true });
  const { data: savings } = await client.from('savings_accounts').select('name, current_balance, currency');

  const lines: string[] = [];
  if (latest) {
    lines.push(
      `Último presupuesto emitido: "${latest.title}", ingreso ${latest.net_income} ${latest.currency}, saldo ${latest.remaining_balance}.`,
    );
  }
  lines.push(`Cotizaciones en sistema: ${quotes ?? 0}.`);
  if (savings?.length) {
    lines.push(
      'Ahorros: ' +
        savings.map((s) => `${s.name} ${s.current_balance} ${s.currency}`).join('; '),
    );
  }
  return lines.join('\n');
}