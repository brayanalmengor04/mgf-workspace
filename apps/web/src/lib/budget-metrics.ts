import type { Database } from '../../../../types/supabase-database.types';

type Plan = Database['public']['Tables']['budget_plans']['Row'];
type Item = Database['public']['Tables']['budget_plan_items']['Row'];

export type PlanMetrics = {
  netIncome: number;
  totalAllocated: number;
  remainingBalance: number;
  paidAmount: number;
  pendingAmount: number;
  paidCount: number;
  totalCount: number;
  compliancePercent: number;
  byCategory: { label: string; amount: number }[];
};

const categoryLabels: Record<string, string> = {
  fixed_expense: 'Gastos fijos',
  savings: 'Ahorro',
  other: 'Otros',
};

export function computePlanMetrics(plan: Plan, items: Item[]): PlanMetrics {
  const netIncome = Number(plan.net_income);
  let paidAmount = 0;
  let pendingAmount = 0;
  let paidCount = 0;
  const catMap = new Map<string, number>();

  for (const it of items) {
    const amt = Number(it.amount);
    if (it.is_paid) {
      paidAmount += amt;
      paidCount++;
    } else {
      pendingAmount += amt;
    }
    const key = it.category_type || 'other';
    catMap.set(key, (catMap.get(key) ?? 0) + amt);
  }

  const totalAllocated = items.reduce((s, i) => s + Number(i.amount), 0);
  const remainingBalance = Math.round((netIncome - totalAllocated) * 100) / 100;
  const totalCount = items.length;
  const compliancePercent = totalCount > 0 ? Math.round((paidCount / totalCount) * 1000) / 10 : 0;

  const byCategory = [...catMap.entries()].map(([k, amount]) => ({
    label: categoryLabels[k] ?? k,
    amount,
  }));

  return {
    netIncome,
    totalAllocated,
    remainingBalance,
    paidAmount,
    pendingAmount,
    paidCount,
    totalCount,
    compliancePercent,
    byCategory,
  };
}

export async function persistPlanTotals(
  planId: number,
  netIncome: number,
  items: { amount: number }[],
) {
  const totalAllocated = items.reduce((s, i) => s + Number(i.amount), 0);
  const remaining = Math.round((netIncome - totalAllocated) * 100) / 100;
  return { total_allocated: totalAllocated, remaining_balance: remaining };
}