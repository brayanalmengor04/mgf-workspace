import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { formatMoney } from '../../lib/format';
import { resolveLegacyUserId } from '../../lib/legacy-user';
import AppShell from './AppShell';
import AuthGate from './AuthGate';
import PageHeader from '../ui/PageHeader';
import Pagination, { LIST_PAGE_SIZE } from '../ui/Pagination';
import type { Database } from '../../../../../types/supabase-database.types';

type Tpl = Database['public']['Tables']['budget_item_templates']['Row'];

const groups = [
  { key: 'fixed_expense', title: 'Gastos fijos', hint: 'Pagos recurrentes del periodo' },
  { key: 'savings', title: 'Ahorros', hint: 'Metas fijas o temporales' },
  { key: 'other', title: 'Otros', hint: 'Conceptos que no encajan arriba' },
] as const;

type GroupKey = (typeof groups)[number]['key'];

export default function TemplatesView() {
  const [rows, setRows] = useState<Tpl[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const [openGroups, setOpenGroups] = useState<Record<GroupKey, boolean>>({
    fixed_expense: true,
    savings: true,
    other: true,
  });
  const [drafts, setDrafts] = useState<Record<GroupKey, { concept: string; amount: string; notes: string }>>({
    fixed_expense: { concept: '', amount: '', notes: '' },
    savings: { concept: '', amount: '', notes: '' },
    other: { concept: '', amount: '', notes: '' },
  });
  const [saving, setSaving] = useState<GroupKey | null>(null);

  const load = useCallback(() => {
    supabase
      .from('budget_item_templates')
      .select('*')
      .order('sort_order')
      .order('id')
      .then(({ data, error: err }) => {
        if (err) setError(err.message);
        else setRows(data ?? []);
      });
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const pageRows = useMemo(() => {
    const start = page * LIST_PAGE_SIZE;
    return rows.slice(start, start + LIST_PAGE_SIZE);
  }, [rows, page]);

  const grouped = useMemo(() => {
    return groups.map((g) => ({ ...g, items: pageRows.filter((r) => r.category_type === g.key) }));
  }, [pageRows]);

  const addConcept = async (group: GroupKey) => {
    setError(null);
    const d = drafts[group];
    const concept = d.concept.trim();
    const amount = parseFloat(d.amount);
    if (!concept) {
      setError('El concepto es obligatorio.');
      return;
    }
    if (!Number.isFinite(amount) || amount < 0) {
      setError('Monto inválido.');
      return;
    }
    const legacyId = await resolveLegacyUserId();
    if (!legacyId) {
      setError('Tu sesión no tiene legacy_user_id. Pide a un admin que ejecute auth-bootstrap-admin.');
      return;
    }
    setSaving(group);
    const maxSort = rows.filter((r) => r.category_type === group).reduce((m, r) => Math.max(m, r.sort_order ?? 0), 0);
    const { error: err } = await supabase.from('budget_item_templates').insert({
      user_id: legacyId,
      concept,
      category_type: group,
      default_amount: amount,
      notes: d.notes.trim() || null,
      is_active: true,
      sort_order: maxSort + 1,
    });
    setSaving(null);
    if (err) {
      setError(err.message);
      return;
    }
    setDrafts((s) => ({ ...s, [group]: { concept: '', amount: '', notes: '' } }));
    load();
  };

  const toggleActive = async (t: Tpl) => {
    const { error: err } = await supabase.from('budget_item_templates').update({ is_active: !t.is_active }).eq('id', t.id);
    if (err) setError(err.message);
    else load();
  };

  const remove = async (id: number) => {
    if (!confirm('¿Borrar este concepto frecuente?')) return;
    const { error: err } = await supabase.from('budget_item_templates').delete().eq('id', id);
    if (err) setError(err.message);
    else load();
  };

  return (
    <AuthGate>
      <AppShell currentPath="/app/templates">
        <div className="animate-fade-in-up mx-auto max-w-5xl space-y-6">
          <PageHeader
            title="Conceptos frecuentes"
            subtitle="Gastos fijos, ahorros y otros — crea, edita y reutiliza en presupuestos."
            action={
              <a href="/app/budgets/new" className="crm-btn-primary px-4 py-2 text-xs uppercase tracking-wide">
                Usar en presupuesto
              </a>
            }
          />

          {error ? (
            <motionBox className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-700 dark:text-red-200">{error}</motionBox>
          ) : null}

          <div className="crm-card overflow-hidden">
            {grouped.map((g) => {
              const expanded = openGroups[g.key];
              const draft = drafts[g.key];
              return (
                <section key={g.key}>
                  <header className="flex items-center justify-between border-y border-[var(--crm-border)] bg-slate-50/80 px-5 py-3 dark:bg-white/[0.03]">
                    <div>
                      <p className="font-semibold text-[var(--crm-text)]">{g.title}</p>
                      <p className="text-xs text-[var(--crm-text-dim)]">{g.hint} · {rows.filter((r) => r.category_type === g.key).length} total</p>
                    </div>
                    <button
                      type="button"
                      className="rounded-lg border border-[var(--crm-border)] px-3 py-1 text-xs font-semibold"
                      onClick={() => setOpenGroups((s) => ({ ...s, [g.key]: !s[g.key] }))}
                    >
                      {expanded ? 'Ocultar ▴' : 'Desplegar ▾'}
                    </button>
                  </header>

                  {expanded ? (
                    <>
                      <form
                        className="grid gap-2 border-b border-[var(--crm-border)] bg-[var(--crm-surface)] px-5 py-3 sm:grid-cols-[1fr_120px_1fr_auto]"
                        onSubmit={(e) => {
                          e.preventDefault();
                          void addConcept(g.key);
                        }}
                      >
                        <input
                          className="mgf-input text-sm"
                          placeholder="Concepto"
                          value={draft.concept}
                          onChange={(e) => setDrafts((s) => ({ ...s, [g.key]: { ...s[g.key], concept: e.target.value } }))}
                        />
                        <input
                          className="mgf-input text-sm"
                          placeholder="Monto"
                          inputMode="decimal"
                          value={draft.amount}
                          onChange={(e) => setDrafts((s) => ({ ...s, [g.key]: { ...s[g.key], amount: e.target.value } }))}
                        />
                        <input
                          className="mgf-input text-sm"
                          placeholder="Notas (opcional)"
                          value={draft.notes}
                          onChange={(e) => setDrafts((s) => ({ ...s, [g.key]: { ...s[g.key], notes: e.target.value } }))}
                        />
                        <button type="submit" disabled={saving === g.key} className="crm-btn-primary px-4 py-2 text-xs">
                          {saving === g.key ? '…' : '+ Agregar'}
                        </button>
                      </form>
                      <ul>
                        {g.items.map((t) => (
                          <li
                            key={t.id}
                            className="grid grid-cols-[1.4fr_0.6fr_1fr_auto_auto] items-center gap-3 border-b border-[var(--crm-border)] px-5 py-3 text-sm"
                          >
                            <span className="font-medium text-[var(--crm-text)]">{t.concept}</span>
                            <span className="tabular-nums text-[var(--crm-text-muted)]">{formatMoney(Number(t.default_amount))}</span>
                            <span className="truncate text-[var(--crm-text-dim)]">{t.notes || '—'}</span>
                            <button type="button" className="text-xs font-bold text-emerald-600" onClick={() => toggleActive(t)}>
                              {t.is_active ? '● Activo' : '○ Inactivo'}
                            </button>
                            <button type="button" className="text-xs font-bold text-red-500" onClick={() => remove(t.id)}>
                              Borrar
                            </button>
                          </li>
                        ))}
                        {g.items.length === 0 ? (
                          <li className="px-5 py-4 text-sm text-[var(--crm-text-muted)]">Sin conceptos en esta página. Agrega uno arriba.</li>
                        ) : null}
                      </ul>
                    </>
                  ) : null}
                </section>
              );
            })}
            <Pagination page={page} pageSize={LIST_PAGE_SIZE} total={rows.length} onPageChange={setPage} />
          </div>
        </div>
      </AppShell>
    </AuthGate>
  );
}

function motionBox({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={className}>{children}</div>;
}