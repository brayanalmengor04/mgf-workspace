import { useEffect, useMemo, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { catalogCategoryLabel, importBudgetCatalog, type BudgetLine } from '../../lib/budget-catalog-import';

export type CatalogPickerResult = {
  fixed: BudgetLine[];
  savings: BudgetLine[];
  other: BudgetLine[];
  addedCount: number;
  expand: { fixed: boolean; savings: boolean; other: boolean };
};

type Row = {
  id: number;
  concept: string;
  notes: string | null;
  default_amount: number;
  category_type: string | null;
};

export default function CatalogPickerModal({
  open,
  onClose,
  onConfirm,
  currencySymbol,
  fixed,
  savings,
  other,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: (result: CatalogPickerResult) => void;
  currencySymbol: string;
  fixed: BudgetLine[];
  savings: BudgetLine[];
  other: BudgetLine[];
}) {
  const [rows, setRows] = useState<Row[]>([]);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setSearch('');
    setSelected(new Set());
    setError(null);
    setLoading(true);
    supabase
      .from('budget_item_templates')
      .select('id, concept, notes, default_amount, category_type')
      .eq('is_active', true)
      .order('sort_order')
      .order('concept')
      .then(({ data, error: err }) => {
        setLoading(false);
        if (err) {
          setError(err.message);
          setRows([]);
          return;
        }
        setRows(data ?? []);
      });
  }, [open]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) => {
      const label = `${catalogCategoryLabel(r.category_type)} ${r.concept}`.toLowerCase();
      return label.includes(q);
    });
  }, [rows, search]);

  const toggle = (id: number) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAll = () => setSelected(new Set(filtered.map((r) => r.id)));
  const clearAll = () => setSelected(new Set());

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" role="dialog" aria-modal aria-labelledby="catalog-picker-title">
      <button type="button" className="absolute inset-0 bg-black/50" aria-label="Cerrar" onClick={onClose} />
      <div
        data-testid="catalog-picker-modal"
        className="relative z-10 flex max-h-[min(90dvh,640px)] w-full max-w-lg flex-col rounded-2xl border border-[var(--crm-border)] bg-[var(--crm-surface)] shadow-xl"
      >
        <header className="border-b border-[var(--crm-border)] p-5">
          <h2 id="catalog-picker-title" className="text-lg font-bold text-[var(--crm-text)]">
            Agregar conceptos frecuentes
          </h2>
          <p className="mt-1 text-sm text-[var(--crm-text-muted)]">
            Elige los conceptos a agregar. No se borran los que ya tienes; se omiten duplicados.
          </p>
        </header>

        <div className="border-b border-[var(--crm-border)] px-5 py-3">
          <input
            type="search"
            className="mgf-input"
            placeholder="Buscar concepto…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <div className="mt-2 flex gap-2 text-xs">
            <button type="button" className="crm-link font-semibold" onClick={selectAll}>
              Seleccionar visibles
            </button>
            <span className="text-[var(--crm-text-dim)]">·</span>
            <button type="button" className="text-[var(--crm-text-muted)] hover:text-[var(--crm-text)]" onClick={clearAll}>
              Limpiar
            </button>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          {loading ? <p className="text-sm text-[var(--crm-text-dim)]">Cargando catálogo…</p> : null}
          {error ? <p className="text-sm text-red-500">{error}</p> : null}
          {!loading && !error && rows.length === 0 ? (
            <p className="text-sm text-[var(--crm-text-dim)]">Sin conceptos activos en el catálogo.</p>
          ) : null}
          <ul className="space-y-1">
            {filtered.map((r) => {
              const checked = selected.has(r.id);
              const amount = Number(r.default_amount).toFixed(2);
              const label = `${catalogCategoryLabel(r.category_type)} · ${r.concept} (${currencySymbol}${amount})`;
              return (
                <li key={r.id}>
                  <label className="flex cursor-pointer items-start gap-3 rounded-xl px-2 py-2 hover:bg-slate-100 dark:hover:bg-white/5">
                    <input
                      type="checkbox"
                      className="mt-1"
                      checked={checked}
                      onChange={() => toggle(r.id)}
                      data-testid={`catalog-option-${r.id}`}
                    />
                    <span className="text-sm text-[var(--crm-text)]">{label}</span>
                  </label>
                </li>
              );
            })}
          </ul>
        </div>

        <footer className="flex justify-end gap-2 border-t border-[var(--crm-border)] p-4">
          <button type="button" className="rounded-xl border border-[var(--crm-border)] px-4 py-2 text-sm font-semibold" onClick={onClose}>
            Cancelar
          </button>
          <button
            type="button"
            data-testid="catalog-picker-confirm"
            disabled={selected.size === 0}
            className="crm-btn-primary px-4 py-2 text-sm disabled:opacity-40"
            onClick={() => {
              const chosen = rows.filter((r) => selected.has(r.id));
              const result = importBudgetCatalog(fixed, savings, other, chosen);
              onConfirm(result);
              onClose();
            }}
          >
            Agregar seleccionados
          </button>
        </footer>
      </div>
    </div>
  );
}