import { supabase } from './supabase';
import { formatMoney } from './format';

export type CrmOverview = {
  hasIssued: boolean;
  currency: string;
  availableBalance: number;
  availableDelta: number | null;
  netIncome: number;
  netIncomeDelta: number | null;
  paymentCompliance: number;
  paidItemsCount: number;
  totalItemsCount: number;
  paidAmount: number;
  paidPlansCount: number;
  savingsAmount: number;
  savingsPercent: number;
  fixedExpensesPercent: number;
  fixedExpensesAmount: number;
  otherAmount: number;
  availableSparkline: number[];
  netIncomeSparkline: number[];
  exceededPlans: number;
  issuedPlans: number;
};

export async function loadCrmOverview(): Promise<CrmOverview> {
  const { data: issued } = await supabase
    .from('budget_plans')
    .select('id, remaining_balance, net_income, currency, status, is_paid')
    .eq('status', 'issued')
    .order('issued_at', { ascending: true })
    .limit(12);

  const plans = issued ?? [];
  const latest = plans.at(-1);
  const previous = plans.length >= 2 ? plans.at(-2) : undefined;
  const currency = latest?.currency ?? 'USD';

  const available = latest ? Number(latest.remaining_balance) : 0;
  const prevAvail = previous ? Number(previous.remaining_balance) : null;
  const netIncome = latest ? Number(latest.net_income) : 0;
  const prevIncome = previous ? Number(previous.net_income) : null;

  const planIds = plans.map((p) => p.id);
  let paidItems = 0;
  let totalItems = 0;
  let paidAmount = 0;
  let savingsAmount = 0;
  let fixedAmount = 0;
  let otherAmount = 0;

  if (planIds.length > 0) {
    const { data: items } = await supabase
      .from('budget_plan_items')
      .select('amount, is_paid, category_type, budget_plan_id')
      .in('budget_plan_id', planIds);

    for (const it of items ?? []) {
      totalItems++;
      const amt = Number(it.amount);
      if (it.is_paid) {
        paidItems++;
        paidAmount += amt;
      }
      if (latest && it.budget_plan_id === latest.id) {
        if (it.category_type === 'savings') savingsAmount += amt;
        else if (it.category_type === 'fixed_expense') fixedAmount += amt;
        else otherAmount += amt;
      }
    }
  }

  const { count: paidPlansCount } = await supabase
    .from('budget_plans')
    .select('id', { count: 'exact', head: true })
    .eq('is_paid', true);

  const { count: exceeded } = await supabase
    .from('budget_plans')
    .select('id', { count: 'exact', head: true })
    .eq('status', 'issued')
    .lt('remaining_balance', 0);

  const paymentCompliance = totalItems > 0 ? Math.round((paidItems / totalItems) * 1000) / 10 : 0;
  const savingsPercent = netIncome > 0 ? Math.round((savingsAmount / netIncome) * 1000) / 10 : 0;
  const fixedExpensesPercent = netIncome > 0 ? Math.round((fixedAmount / netIncome) * 1000) / 10 : 0;

  return {
    hasIssued: !!latest,
    currency,
    availableBalance: available,
    availableDelta: prevAvail !== null ? Math.round((available - prevAvail) * 100) / 100 : null,
    netIncome,
    netIncomeDelta: prevIncome !== null ? Math.round((netIncome - prevIncome) * 100) / 100 : null,
    paymentCompliance,
    paidItemsCount: paidItems,
    totalItemsCount: totalItems,
    paidAmount,
    paidPlansCount: paidPlansCount ?? 0,
    savingsAmount,
    savingsPercent,
    fixedExpensesPercent,
    fixedExpensesAmount: fixedAmount,
    otherAmount,
    availableSparkline: plans.map((p) => Number(p.remaining_balance)),
    netIncomeSparkline: plans.map((p) => Number(p.net_income)),
    exceededPlans: exceeded ?? 0,
    issuedPlans: plans.length,
  };
}

export function deltaLabel(delta: number | null, currency: string, suffix: string): string {
  if (delta === null) return suffix;
  const sign = delta > 0 ? '+' : '';
  return `${sign}${formatMoney(delta, currency)} ${suffix}`;
}