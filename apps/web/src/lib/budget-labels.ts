export const BUDGET_PERIOD_LABELS: Record<string, string> = {
  weekly: 'Semanal',
  biweekly: 'Quincenal',
  monthly: 'Mensual',
  custom: 'Personalizado',
};

export const BUDGET_CATEGORY_LABELS: Record<string, string> = {
  fixed_expense: 'Gastos fijos',
  savings: 'Ahorros',
  other: 'Otros',
};

export function budgetPeriodLabel(period: string | null | undefined): string {
  if (!period?.trim()) return 'Sin periodo';
  return BUDGET_PERIOD_LABELS[period] ?? period;
}

export function budgetCategoryLabel(category: string | null | undefined): string {
  const key = (category ?? 'other').toLowerCase();
  if (key === 'fixed') return BUDGET_CATEGORY_LABELS.fixed_expense;
  return BUDGET_CATEGORY_LABELS[key] ?? 'Otros';
}

export const BUDGET_PERIOD_OPTIONS = Object.entries(BUDGET_PERIOD_LABELS).map(([value, label]) => ({ value, label }));