import type { Database } from '../../../../../types/supabase-database.types';
import { calculateBudget } from './budget-calculator';
import { currencySymbol } from './currency';

type Plan = Database['public']['Tables']['budget_plans']['Row'];
type Item = Database['public']['Tables']['budget_plan_items']['Row'];

const PERIOD_LABELS: Record<string, string> = {
  weekly: 'Semanal',
  biweekly: 'Quincenal',
  monthly: 'Mensual',
  custom: 'Personalizado',
};

const SECTION_META: Record<string, { letter: string; label: string }> = {
  fixed_expense: { letter: 'A', label: 'Gastos fijos' },
  savings: { letter: 'B', label: 'Ahorros (fijos y temporales)' },
  other: { letter: 'C', label: 'Otros conceptos' },
};

const CATEGORY_ORDER = ['fixed_expense', 'savings', 'other'] as const;

export type BudgetPdfPayload = {
  budget_number: string;
  issued_at: string;
  title: string;
  subtitle: string | null;
  period: string;
  period_label: string;
  currency: string;
  currency_symbol: string;
  net_income: number;
  income_notes: string | null;
  sections: {
    letter: string;
    label: string;
    category: string;
    items: {
      concept: string;
      notes: string | null;
      amount: number;
      percentage: number;
      is_paid: boolean;
      paid_at: string | null;
    }[];
    subtotal: number;
    percentage: number;
  }[];
  totals: {
    total_allocated: number;
    remaining_balance: number;
    allocation_rate: number;
  };
  is_paid: boolean;
  footer_notes: string | null;
};

export function buildBudgetPdfPayload(plan: Plan, items: Item[]): BudgetPdfPayload {
  const netIncome = Number(plan.net_income);
  const calculated = calculateBudget(
    netIncome,
    items.map((it) => ({
      category_type: it.category_type,
      concept: it.concept,
      notes: it.notes,
      amount: it.amount,
      is_paid: it.is_paid,
      paid_at: it.paid_at,
    })),
  );

  const sections = CATEGORY_ORDER.map((category) => {
    const meta = SECTION_META[category];
    const categoryItems = calculated.items.filter((i) => i.category_type === category);
    return {
      letter: meta.letter,
      label: meta.label,
      category,
      items: categoryItems,
      subtotal: calculated.by_category[category].total,
      percentage: calculated.by_category[category].percentage,
    };
  }).filter((s) => s.items.length > 0);

  const issued = plan.issued_at ?? plan.created_at ?? new Date().toISOString();

  return {
    budget_number: plan.budget_number,
    issued_at: issued,
    title: plan.title,
    subtitle: plan.subtitle,
    period: plan.period,
    period_label: PERIOD_LABELS[plan.period] ?? plan.period,
    currency: plan.currency,
    currency_symbol: currencySymbol(plan.currency),
    net_income: netIncome,
    income_notes: plan.income_notes,
    sections,
    totals: {
      total_allocated: calculated.total_allocated,
      remaining_balance: calculated.remaining_balance,
      allocation_rate: calculated.allocation_rate,
    },
    is_paid: plan.is_paid,
    footer_notes: plan.footer_notes,
  };
}