export type BudgetLine = { concept: string; notes: string; amount: string };

export type CatalogTemplate = {
  concept: string;
  notes: string | null;
  default_amount: number | string | null;
  category_type: string | null;
  is_active?: boolean | null;
};

const emptyLine = (): BudgetLine => ({ concept: '', notes: '', amount: '0' });

const CATEGORY_LABELS: Record<string, string> = {
  fixed_expense: 'Gastos fijos',
  savings: 'Ahorros',
  other: 'Otros',
};

export function catalogCategoryLabel(cat: string | null | undefined): string {
  return CATEGORY_LABELS[normalizeCategory(cat)] ?? 'Otros';
}

function normalizeCategory(cat: string | null | undefined): 'fixed_expense' | 'savings' | 'other' {
  const c = (cat ?? 'other').toLowerCase();
  if (c === 'fixed_expense' || c === 'fixed') return 'fixed_expense';
  if (c === 'savings') return 'savings';
  return 'other';
}

function mergeBucket(current: BudgetLine[], incoming: BudgetLine[]): { lines: BudgetLine[]; added: number } {
  const seen = new Set(current.map((l) => l.concept.trim().toLowerCase()).filter(Boolean));
  let added = 0;
  const merged: BudgetLine[] = current.filter((l) => l.concept.trim());
  for (const line of incoming) {
    const key = line.concept.trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    merged.push(line);
    added += 1;
  }
  return {
    lines: merged.length ? merged : [emptyLine()],
    added,
  };
}

export function importBudgetCatalog(
  fixed: BudgetLine[],
  savings: BudgetLine[],
  other: BudgetLine[],
  templates: CatalogTemplate[],
): {
  fixed: BudgetLine[];
  savings: BudgetLine[];
  other: BudgetLine[];
  addedCount: number;
  expand: { fixed: boolean; savings: boolean; other: boolean };
} {
  const active = templates.filter((t) => t.is_active !== false);
  const toLine = (t: CatalogTemplate): BudgetLine => ({
    concept: t.concept,
    notes: t.notes ?? '',
    amount: String(t.default_amount ?? 0),
  });

  const bucket = (cat: 'fixed_expense' | 'savings' | 'other') =>
    active.filter((t) => normalizeCategory(t.category_type) === cat).map(toLine);

  const f = mergeBucket(fixed, bucket('fixed_expense'));
  const s = mergeBucket(savings, bucket('savings'));
  const o = mergeBucket(other, bucket('other'));

  return {
    fixed: f.lines,
    savings: s.lines,
    other: o.lines,
    addedCount: f.added + s.added + o.added,
    expand: {
      fixed: f.lines.some((l) => l.concept.trim()),
      savings: s.lines.some((l) => l.concept.trim()),
      other: o.lines.some((l) => l.concept.trim()),
    },
  };
}