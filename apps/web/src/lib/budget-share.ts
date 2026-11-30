import { formatMoney, formatDate } from './format';
import { budgetPeriodLabel } from './budget-labels';
import type { Database } from '../../../../types/supabase-database.types';

type Plan = Database['public']['Tables']['budget_plans']['Row'];

const brand = import.meta.env.PUBLIC_APP_BRAND ?? 'QUOTIX';

export function buildBudgetWhatsAppMessage(plan: Plan): string {
  const date = formatDate(plan.issued_at ?? plan.created_at);
  const period = budgetPeriodLabel(plan.period);
  return (
    `Presupuesto "${plan.title}" (${plan.budget_number}) · ${period} · fecha ${date}. ` +
    `Generado en ${brand}. Total asignado: ${formatMoney(Number(plan.total_allocated), plan.currency)}. ` +
    `Saldo disponible: ${formatMoney(Number(plan.remaining_balance), plan.currency)}.`
  );
}

export function buildQuoteWhatsAppMessage(
  quote: Database['public']['Tables']['quotes']['Row'],
): string {
  return (
    `Cotización ${quote.quote_number} para ${quote.recipient_name}. ` +
    `Total: ${formatMoney(Number(quote.total), quote.currency)}. — ${brand}`
  );
}