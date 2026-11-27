const CATEGORIES = ['fixed_expense', 'savings', 'other'] as const;

export type BudgetCalcItem = {
  category_type?: string;
  concept?: string;
  notes?: string | null;
  amount?: number | string;
  is_paid?: boolean;
  paid_at?: string | null;
};

export type CalculatedBudget = {
  items: {
    category_type: string;
    concept: string;
    notes: string | null;
    amount: number;
    percentage: number;
    is_paid: boolean;
    paid_at: string | null;
  }[];
  total_allocated: number;
  remaining_balance: number;
  allocation_rate: number;
  by_category: Record<string, { total: number; percentage: number; count: number }>;
};

function resolveCategory(raw: string | undefined): string {
  if (raw && CATEGORIES.includes(raw as (typeof CATEGORIES)[number])) return raw;
  return 'other';
}

export function calculateBudget(netIncome: number, items: BudgetCalcItem[]): CalculatedBudget {
  let totalAllocated = 0;
  const processedItems: CalculatedBudget['items'] = [];
  const byCategory: CalculatedBudget['by_category'] = {};

  for (const cat of CATEGORIES) {
    byCategory[cat] = { total: 0, percentage: 0, count: 0 };
  }

  for (const item of items) {
    const amount = Number(item.amount ?? 0);
    const categoryType = resolveCategory(item.category_type);
    const percentage = netIncome > 0 ? Math.round((amount / netIncome) * 1000) / 10 : 0;

    totalAllocated += amount;
    byCategory[categoryType].total += amount;
    byCategory[categoryType].count++;

    processedItems.push({
      category_type: categoryType,
      concept: item.concept ?? '',
      notes: item.notes ?? null,
      amount,
      percentage,
      is_paid: Boolean(item.is_paid),
      paid_at: item.paid_at ?? null,
    });
  }

  for (const key of CATEGORIES) {
    const data = byCategory[key];
    data.percentage = netIncome > 0 ? Math.round((data.total / netIncome) * 1000) / 10 : 0;
  }

  return {
    items: processedItems,
    total_allocated: Math.round(totalAllocated * 100) / 100,
    remaining_balance: Math.round((netIncome - totalAllocated) * 100) / 100,
    allocation_rate: netIncome > 0 ? Math.round((totalAllocated / netIncome) * 1000) / 10 : 0,
    by_category: byCategory,
  };
}