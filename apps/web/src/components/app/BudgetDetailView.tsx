import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { formatDate, formatMoney } from '../../lib/format';
import { BUDGET_PERIOD_OPTIONS, budgetCategoryLabel, budgetPeriodLabel } from '../../lib/budget-labels';
import { computePlanMetrics, persistPlanTotals } from '../../lib/budget-metrics';
import { buildBudgetWhatsAppMessage } from '../../lib/budget-share';
import { whatsAppLinks } from '../../lib/whatsapp';
import { downloadBudgetPdf, viewBudgetPdf } from '../../lib/open-budget-pdf';
import AppShell from './AppShell';
import AuthGate from './AuthGate';
import StatusBadge from '../ui/StatusBadge';
import type { Database } from '../../../../../types/supabase-database.types';

type Plan = Database['public']['Tables']['budget_plans']['Row'];
type Item = Database['public']['Tables']['budget_plan_items']['Row'];
type Template = Database['public']['Tables']['budget_item_templates']['Row'];

const CATEGORY_OPTIONS = [
  { value: 'fixed_expense', label: 'Gastos fijos' },
  { value: 'savings', label: 'Ahorros' },
  { value: 'other', label: 'Otros' },
] as const;

function toDateInput(iso: string | null | undefined): string {
  if (!iso) return new Date().toISOString().slice(0, 10);
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return new Date().toISOString().slice(0, 10);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function dateInputToIso(value: string): string {
  const [y, m, day] = value.split('-').map(Number);
  if (!y || !m || !day) return new Date().toISOString();
  return new Date(y, m - 1, day, 12, 0, 0, 0).toISOString();
}

type PlanEditForm = {
  title: string;
  subtitle: string;
  period: string;
  net_income: string;
  currency: string;
  income_notes: string;
  footer_notes: string;
  primary_color: string;
  reference_date: string;
};

type ItemDraft = {
  concept: string;
  amount: string;
  category_type: string;
  notes: string;
};

export default function BudgetDetailView({ budgetId }: { budgetId: number }) {
  const [plan, setPlan] = useState<Plan | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [tab, setTab] = useState<'summary' | 'edit' | 'items' | 'share'>('edit');
  const [planForm, setPlanForm] = useState<PlanEditForm | null>(null);
  const [itemDrafts, setItemDrafts] = useState<Record<number, ItemDraft>>({});
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [waPhone, setWaPhone] = useState('');
  const [manual, setManual] = useState({
    concept: '',
    amount: '',
    category_type: 'fixed_expense' as (typeof CATEGORY_OPTIONS)[number]['value'],
    notes: '',
  });

  const load = useCallback(async () => {
    const [{ data: p }, { data: its }, { data: tpl }] = await Promise.all([
      supabase.from('budget_plans').select('*').eq('id', budgetId).maybeSingle(),
      supabase.from('budget_plan_items').select('*').eq('budget_plan_id', budgetId).order('sort_order'),
      supabase.from('budget_item_templates').select('*').eq('is_active', true).order('sort_order'),
    ]);
    setPlan(p ?? null);
    setItems(its ?? []);
    setTemplates(tpl ?? []);
    if (p) {
      setPlanForm({
        title: p.title,
        subtitle: p.subtitle ?? '',
        period: p.period,
        net_income: String(p.net_income),
        currency: p.currency,
        income_notes: p.income_notes ?? '',
        footer_notes: p.footer_notes ?? '',
        primary_color: p.primary_color ?? '#465fff',
        reference_date: toDateInput(p.issued_at ?? p.created_at),
      });
    }
    if (its?.length) {
      const drafts: Record<number, ItemDraft> = {};
      for (const it of its) {
        drafts[it.id] = {
          concept: it.concept,
          amount: String(it.amount),
          category_type: it.category_type,
          notes: it.notes ?? '',
        };
      }
      setItemDrafts(drafts);
    } else {
      setItemDrafts({});
    }
  }, [budgetId]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.location.hash === '#edit') setTab('edit');
    const onHash = () => {
      if (window.location.hash === '#edit') setTab('edit');
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const metrics = useMemo(() => (plan ? computePlanMetrics(plan, items) : null), [plan, items]);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const recalcItemPercentages = async (netIncome: number, nextItems: Item[]) => {
    for (const it of nextItems) {
      const pct = netIncome > 0 ? (Number(it.amount) / netIncome) * 100 : 0;
      await supabase.from('budget_plan_items').update({ percentage: pct }).eq('id', it.id);
    }
  };

  const savePlanForm = async () => {
    if (!plan || !planForm) return;
    const income = parseFloat(planForm.net_income);
    if (!planForm.title.trim()) {
      notify('El título es obligatorio.');
      return;
    }
    if (!Number.isFinite(income) || income < 0) {
      notify('Ingreso neto inválido.');
      return;
    }
    setBusy(true);
    const refDate = dateInputToIso(planForm.reference_date);
    const { error } = await supabase
      .from('budget_plans')
      .update({
        title: planForm.title.trim(),
        subtitle: planForm.subtitle.trim() || null,
        period: planForm.period,
        net_income: income,
        currency: planForm.currency,
        income_notes: planForm.income_notes.trim() || null,
        footer_notes: planForm.footer_notes.trim() || null,
        primary_color: planForm.primary_color.trim() || '#465fff',
        issued_at: refDate,
        updated_at: new Date().toISOString(),
      })
      .eq('id', plan.id);
    if (error) {
      setBusy(false);
      notify(error.message.includes('row-level') ? 'Sin permiso para editar este presupuesto.' : error.message);
      return;
    }
    const { data: its } = await supabase.from('budget_plan_items').select('*').eq('budget_plan_id', plan.id);
    if (its) {
      await recalcItemPercentages(income, its);
      await syncTotals(its, income);
    }
    setBusy(false);
    notify('Presupuesto guardado');
    await load();
  };

  const saveItemDraft = async (itemId: number) => {
    if (!plan) return;
    const draft = itemDrafts[itemId];
    const item = items.find((i) => i.id === itemId);
    if (!draft || !item) return;
    const concept = draft.concept.trim();
    const amount = parseFloat(draft.amount);
    if (!concept) {
      notify('El concepto no puede estar vacío.');
      return;
    }
    if (!Number.isFinite(amount) || amount < 0) {
      notify('Monto inválido.');
      return;
    }
    const income = Number(plan.net_income);
    const { error } = await supabase
      .from('budget_plan_items')
      .update({
        concept,
        amount,
        category_type: draft.category_type,
        notes: draft.notes.trim() || null,
        percentage: income > 0 ? (amount / income) * 100 : 0,
      })
      .eq('id', itemId);
    if (error) {
      notify(error.message);
      return;
    }
    notify('Partida actualizada');
    await load();
    const { data: its } = await supabase.from('budget_plan_items').select('*').eq('budget_plan_id', plan.id);
    if (its) await syncTotals(its, income);
  };

  const patchItemDraft = (itemId: number, patch: Partial<ItemDraft>) => {
    setItemDrafts((prev) => ({ ...prev, [itemId]: { ...prev[itemId], ...patch } }));
  };

  const syncTotals = async (nextItems: Item[], netIncome: number) => {
    if (!plan) return;
    const totals = await persistPlanTotals(plan.id, netIncome, nextItems);
    await supabase
      .from('budget_plans')
      .update({ ...totals, net_income: netIncome, updated_at: new Date().toISOString() })
      .eq('id', plan.id);
    await load();
  };

  const addFrequent = async (tpl: Template) => {
    if (!plan) return;
    setBusy(true);
    const sort = items.length;
    const { error } = await supabase.from('budget_plan_items').insert({
      budget_plan_id: plan.id,
      concept: tpl.concept,
      amount: tpl.default_amount,
      category_type: tpl.category_type,
      sort_order: sort,
      is_paid: false,
      percentage: Number(plan.net_income) > 0 ? (Number(tpl.default_amount) / Number(plan.net_income)) * 100 : 0,
    });
    setBusy(false);
    if (error) {
      notify(error.message.includes('row-level') ? 'Sin permiso para agregar partidas. Contacta al admin.' : error.message);
    } else {
      notify(`Añadido: ${tpl.concept}`);
      await load();
      const { data: its } = await supabase.from('budget_plan_items').select('*').eq('budget_plan_id', plan.id);
      if (its) await syncTotals(its, Number(plan.net_income));
    }
  };

  const addManualItem = async () => {
    if (!plan) return;
    const concept = manual.concept.trim();
    const amount = parseFloat(manual.amount);
    if (!concept) {
      notify('Escribe el concepto de la partida.');
      return;
    }
    if (!Number.isFinite(amount) || amount < 0) {
      notify('Monto inválido.');
      return;
    }
    setBusy(true);
    const sort = items.length;
    const { error } = await supabase.from('budget_plan_items').insert({
      budget_plan_id: plan.id,
      concept,
      notes: manual.notes.trim() || null,
      amount,
      category_type: manual.category_type,
      sort_order: sort,
      is_paid: false,
      percentage: Number(plan.net_income) > 0 ? (amount / Number(plan.net_income)) * 100 : 0,
    });
    setBusy(false);
    if (error) {
      notify(error.message.includes('row-level') ? 'Sin permiso para agregar partidas.' : error.message);
      return;
    }
    setManual({ concept: '', amount: '', category_type: 'fixed_expense', notes: '' });
    notify(`Partida agregada: ${concept}`);
    await load();
    const { data: its } = await supabase.from('budget_plan_items').select('*').eq('budget_plan_id', plan.id);
    if (its) await syncTotals(its, Number(plan.net_income));
  };

  const setPaidState = async (item: Item, paid: boolean, paidDate?: string) => {
    const paid_at = paid ? dateInputToIso(paidDate ?? toDateInput(null)) : null;
    const { error } = await supabase
      .from('budget_plan_items')
      .update({ is_paid: paid, paid_at })
      .eq('id', item.id);
    if (error) notify(error.message);
    else await load();
  };

  const updatePaidDate = async (item: Item, value: string) => {
    if (!item.is_paid || !value) return;
    const { error } = await supabase.from('budget_plan_items').update({ paid_at: dateInputToIso(value) }).eq('id', item.id);
    if (error) notify(error.message);
    else await load();
  };

  const revertToDraft = async () => {
    if (!plan || !confirm('¿Volver a estado iniciado? Podrás editar partidas de nuevo.')) return;
    setBusy(true);
    await supabase
      .from('budget_plans')
      .update({ status: 'draft', issued_at: null, updated_at: new Date().toISOString() })
      .eq('id', plan.id);
    setBusy(false);
    notify('Presupuesto en estado iniciado');
    await load();
  };

  const removeItem = async (id: number) => {
    if (!confirm('¿Eliminar partida?')) return;
    await supabase.from('budget_plan_items').delete().eq('id', id);
    const remaining = items.filter((i) => i.id !== id);
    if (plan) await syncTotals(remaining, Number(plan.net_income));
    await load();
  };

  const issuePlan = async () => {
    if (!plan) return;
    setBusy(true);
    await supabase
      .from('budget_plans')
      .update({
        status: 'issued',
        issued_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq('id', plan.id);
    setBusy(false);
    notify('Presupuesto emitido');
    await load();
  };

  const openWhatsApp = () => {
    if (!plan) return;
    const msg = buildBudgetWhatsAppMessage(plan);
    const { web } = whatsAppLinks(waPhone || '60000000', msg);
    window.open(web, '_blank', 'noopener,noreferrer');
  };

  if (!plan) {
    return (
      <AuthGate>
        <AppShell currentPath="/app/budgets">
          <p className="text-[var(--crm-text-muted)]">Cargando presupuesto…</p>
        </AppShell>
      </AuthGate>
    );
  }

  return (
    <AuthGate>
      <AppShell currentPath="/app/budgets">
        <div className="mx-auto max-w-5xl space-y-6">
          {toast ? (
            <div className="fixed bottom-24 left-1/2 z-50 -translate-x-1/2 rounded-xl bg-emerald-600 px-4 py-2 text-sm text-white shadow-lg">
              {toast}
            </div>
          ) : null}

          <header className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <a href="/app/budgets" className="crm-link text-xs text-[var(--crm-text-dim)]">
                ← Presupuestos
              </a>
              <h1 className="mt-1 text-2xl font-bold text-[var(--crm-text)]">{plan.title}</h1>
              <p className="text-sm text-[var(--crm-text-muted)]">
                {plan.budget_number} · {budgetPeriodLabel(plan.period)}
              </p>
              <p className="mt-1 text-xs text-[var(--crm-text-dim)]">
                {plan.status === 'issued' && plan.issued_at
                  ? `Emitido el ${formatDate(plan.issued_at)}`
                  : `Iniciado el ${formatDate(plan.created_at)} · vigente desde ${formatDate(plan.issued_at ?? plan.created_at)}`}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                <StatusBadge status={plan.status} />
                {plan.status === 'draft' ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={issuePlan}
                    className="rounded-lg bg-[var(--color-mgf-primary)] px-3 py-1 text-xs font-bold text-white disabled:opacity-40"
                  >
                    Emitir presupuesto
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={revertToDraft}
                    className="rounded-lg border border-[var(--crm-border)] px-3 py-1 text-xs font-bold text-[var(--crm-text)]"
                  >
                    Volver a iniciado
                  </button>
                )}
                <button type="button" onClick={() => viewBudgetPdf(plan.id)} className="rounded-lg border border-[var(--crm-border)] px-3 py-1 text-xs font-bold text-[var(--crm-text)]">
                  Ver PDF
                </button>
                <button type="button" onClick={() => downloadBudgetPdf(plan.id)} className="rounded-lg border border-[var(--crm-border)] px-3 py-1 text-xs font-bold text-[var(--crm-text)]">
                  Descargar PDF
                </button>
                <button
                  type="button"
                  onClick={() => setTab('edit')}
                  className="rounded-lg border border-[var(--color-mgf-primary)] bg-[var(--color-mgf-primary)]/10 px-3 py-1 text-xs font-bold text-[var(--color-mgf-primary)]"
                >
                  Editar
                </button>
              </div>
            </div>
            {metrics ? (
              <div className="crm-card grid min-w-[240px] gap-2 p-4 text-sm sm:grid-cols-2">
                <Metric label="Ingreso" value={formatMoney(metrics.netIncome, plan.currency)} />
                <Metric label="Asignado" value={formatMoney(metrics.totalAllocated, plan.currency)} />
                <Metric label="Saldo" value={formatMoney(metrics.remainingBalance, plan.currency)} tone={metrics.remainingBalance >= 0 ? 'ok' : 'bad'} />
                <Metric label="Pagos" value={`${metrics.compliancePercent}%`} />
              </div>
            ) : null}
          </header>

          <nav className="flex gap-1 rounded-xl border border-[var(--crm-border)] bg-[var(--crm-surface)] p-1">
            {(['edit', 'summary', 'items', 'share'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                className={`flex-1 rounded-lg px-3 py-2 text-xs font-bold uppercase tracking-wide ${
                  tab === t ? 'bg-[var(--color-mgf-primary)] text-white' : 'text-[var(--crm-text-muted)]'
                }`}
              >
                {t === 'edit' ? 'Editar' : t === 'summary' ? 'Resumen' : t === 'items' ? 'Partidas' : 'Compartir'}
              </button>
            ))}
          </nav>

          {tab === 'edit' && planForm ? (
            <section className="crm-card space-y-4 p-6">
              <div>
                <h2 className="font-semibold text-[var(--crm-text)]">Datos del presupuesto</h2>
                <p className="mt-1 text-xs text-[var(--crm-text-muted)]">
                  Puedes editar en cualquier momento. Si está emitido, el PDF usará estos valores actualizados.
                </p>
              </div>
              <label className="block text-sm">
                <span className="text-[var(--crm-text-muted)]">Título</span>
                <input className="mgf-input mt-1" value={planForm.title} onChange={(e) => setPlanForm((s) => (s ? { ...s, title: e.target.value } : s))} />
              </label>
              <label className="block text-sm">
                <span className="text-[var(--crm-text-muted)]">Subtítulo</span>
                <input className="mgf-input mt-1" value={planForm.subtitle} onChange={(e) => setPlanForm((s) => (s ? { ...s, subtitle: e.target.value } : s))} />
              </label>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-sm">
                  <span className="text-[var(--crm-text-muted)]">Periodo</span>
                  <select className="mgf-input mt-1" value={planForm.period} onChange={(e) => setPlanForm((s) => (s ? { ...s, period: e.target.value } : s))}>
                    {BUDGET_PERIOD_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block text-sm">
                  <span className="text-[var(--crm-text-muted)]">Fecha del presupuesto</span>
                  <input
                    type="date"
                    className="mgf-input mt-1"
                    value={planForm.reference_date}
                    onChange={(e) => setPlanForm((s) => (s ? { ...s, reference_date: e.target.value } : s))}
                  />
                </label>
              </div>
              <div className="grid gap-4 sm:grid-cols-3">
                <label className="block text-sm sm:col-span-2">
                  <span className="text-[var(--crm-text-muted)]">Salario neto (ingreso)</span>
                  <input
                    className="mgf-input mt-1"
                    inputMode="decimal"
                    value={planForm.net_income}
                    onChange={(e) => setPlanForm((s) => (s ? { ...s, net_income: e.target.value } : s))}
                  />
                </label>
                <label className="block text-sm">
                  <span className="text-[var(--crm-text-muted)]">Moneda</span>
                  <select className="mgf-input mt-1" value={planForm.currency} onChange={(e) => setPlanForm((s) => (s ? { ...s, currency: e.target.value } : s))}>
                    <option value="PAB">PAB</option>
                    <option value="USD">USD</option>
                  </select>
                </label>
              </div>
              <label className="block text-sm">
                <span className="text-[var(--crm-text-muted)]">Notas del ingreso</span>
                <textarea
                  className="mgf-input mt-1 min-h-[72px]"
                  value={planForm.income_notes}
                  onChange={(e) => setPlanForm((s) => (s ? { ...s, income_notes: e.target.value } : s))}
                  placeholder="Ej. Tras descuentos de ley (SS, SE, ISR)"
                />
              </label>
              <label className="block text-sm">
                <span className="text-[var(--crm-text-muted)]">Notas al pie</span>
                <textarea
                  className="mgf-input mt-1 min-h-[72px]"
                  value={planForm.footer_notes}
                  onChange={(e) => setPlanForm((s) => (s ? { ...s, footer_notes: e.target.value } : s))}
                />
              </label>
              <label className="block text-sm max-w-[200px]">
                <span className="text-[var(--crm-text-muted)]">Color principal (PDF)</span>
                <input
                  type="color"
                  className="mgf-input mt-1 h-10 p-1"
                  value={planForm.primary_color}
                  onChange={(e) => setPlanForm((s) => (s ? { ...s, primary_color: e.target.value } : s))}
                />
              </label>
              <button type="button" disabled={busy} onClick={savePlanForm} className="mgf-btn-primary max-w-xs">
                {busy ? 'Guardando…' : 'Guardar cambios'}
              </button>
            </section>
          ) : null}

          {tab === 'summary' && metrics ? (
            <section className="crm-card p-6">
              <h2 className="font-semibold text-[var(--crm-text)]">Agregación por categoría</h2>
              <ul className="mt-4 space-y-2">
                {metrics.byCategory.map((c) => (
                  <li key={c.label} className="flex justify-between text-sm">
                    <span className="text-[var(--crm-text-muted)]">{c.label}</span>
                    <span className="font-medium tabular-nums">{formatMoney(c.amount, plan.currency)}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-4 text-xs text-[var(--crm-text-dim)]">
                Pagado {formatMoney(metrics.paidAmount, plan.currency)} · Pendiente{' '}
                {formatMoney(metrics.pendingAmount, plan.currency)}
              </p>
            </section>
          ) : null}

          {tab === 'items' ? (
            <section className="space-y-4">
              <div className="crm-card p-4">
                <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--crm-text-dim)]">Ítems frecuentes</h2>
                <p className="mt-1 text-xs text-[var(--crm-text-muted)]">
                  Toca para agregar al presupuesto. Si no ves conceptos, créalos en Conceptos frecuentes.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {templates.length === 0 ? (
                    <a href="/app/templates" className="text-xs font-bold text-[var(--color-mgf-primary)] hover:underline">
                      Ir a conceptos frecuentes →
                    </a>
                  ) : (
                    templates.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        disabled={busy}
                        onClick={() => addFrequent(t)}
                        title={budgetCategoryLabel(t.category_type)}
                        className="rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-xs font-medium text-amber-600 hover:bg-amber-500/20 dark:text-amber-200"
                      >
                        + {t.concept}
                        <span className="ml-1 opacity-70">({budgetCategoryLabel(t.category_type)})</span>
                      </button>
                    ))
                  )}
                </div>
              </div>

              <div className="crm-card space-y-3 p-4">
                <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--crm-text-dim)]">Agregar partida manual</h2>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <label className="block text-xs sm:col-span-2">
                    <span className="text-[var(--crm-text-muted)]">Concepto</span>
                    <input
                      className="mgf-input mt-1"
                      value={manual.concept}
                      onChange={(e) => setManual((s) => ({ ...s, concept: e.target.value }))}
                      placeholder="Ej. Supermercado"
                    />
                  </label>
                  <label className="block text-xs">
                    <span className="text-[var(--crm-text-muted)]">Monto</span>
                    <input
                      className="mgf-input mt-1"
                      inputMode="decimal"
                      value={manual.amount}
                      onChange={(e) => setManual((s) => ({ ...s, amount: e.target.value }))}
                      placeholder="0.00"
                    />
                  </label>
                  <label className="block text-xs">
                    <span className="text-[var(--crm-text-muted)]">Categoría</span>
                    <select
                      className="mgf-input mt-1"
                      value={manual.category_type}
                      onChange={(e) =>
                        setManual((s) => ({
                          ...s,
                          category_type: e.target.value as (typeof CATEGORY_OPTIONS)[number]['value'],
                        }))
                      }
                    >
                      {CATEGORY_OPTIONS.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block text-xs sm:col-span-2 lg:col-span-3">
                    <span className="text-[var(--crm-text-muted)]">Notas (opcional)</span>
                    <input
                      className="mgf-input mt-1"
                      value={manual.notes}
                      onChange={(e) => setManual((s) => ({ ...s, notes: e.target.value }))}
                    />
                  </label>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={addManualItem}
                  className="rounded-lg bg-[var(--color-mgf-primary)] px-4 py-2 text-xs font-bold text-white disabled:opacity-40"
                >
                  Agregar partida
                </button>
              </div>

              <div className="overflow-hidden rounded-2xl border border-[var(--crm-border)]">
                <table className="mgf-table w-full text-sm">
                  <thead>
                    <tr>
                      <th>Concepto</th>
                      <th>Categoría</th>
                      <th className="text-right">Monto</th>
                      <th>Pago</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((it) => {
                      const draft = itemDrafts[it.id] ?? {
                        concept: it.concept,
                        amount: String(it.amount),
                        category_type: it.category_type,
                        notes: it.notes ?? '',
                      };
                      return (
                      <tr key={it.id} className="border-t border-[var(--crm-border)] align-top">
                        <td className="min-w-[140px]">
                          <input
                            className="mgf-input py-1 text-sm"
                            value={draft.concept}
                            onChange={(e) => patchItemDraft(it.id, { concept: e.target.value })}
                          />
                          <input
                            className="mgf-input mt-1 py-1 text-xs text-[var(--crm-text-muted)]"
                            placeholder="Notas"
                            value={draft.notes}
                            onChange={(e) => patchItemDraft(it.id, { notes: e.target.value })}
                          />
                        </td>
                        <td className="min-w-[120px]">
                          <select
                            className="mgf-input py-1 text-xs"
                            value={draft.category_type}
                            onChange={(e) => patchItemDraft(it.id, { category_type: e.target.value })}
                          >
                            {CATEGORY_OPTIONS.map((o) => (
                              <option key={o.value} value={o.value}>
                                {o.label}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="min-w-[100px] text-right tabular-nums">
                          <input
                            className="mgf-input py-1 text-right text-sm"
                            inputMode="decimal"
                            value={draft.amount}
                            onChange={(e) => patchItemDraft(it.id, { amount: e.target.value })}
                          />
                        </td>
                        <td className="align-top">
                          <div className="flex min-w-[9.5rem] flex-col gap-1.5">
                            <label className="flex items-center gap-2 text-xs text-[var(--crm-text-muted)]">
                              <input
                                type="checkbox"
                                checked={Boolean(it.is_paid)}
                                onChange={(e) => setPaidState(it, e.target.checked, toDateInput(it.paid_at))}
                              />
                              Pagado
                            </label>
                            {it.is_paid ? (
                              <label className="block text-[10px] text-[var(--crm-text-dim)]">
                                Fecha de pago
                                <input
                                  type="date"
                                  className="mgf-input mt-0.5 py-1 text-xs"
                                  value={toDateInput(it.paid_at)}
                                  onChange={(e) => updatePaidDate(it, e.target.value)}
                                />
                              </label>
                            ) : null}
                          </div>
                        </td>
                        <td className="space-y-1">
                          <button type="button" className="block text-xs font-bold text-[var(--color-mgf-primary)]" onClick={() => saveItemDraft(it.id)}>
                            Guardar
                          </button>
                          <button type="button" className="block text-xs text-red-400" onClick={() => removeItem(it.id)}>
                            Quitar
                          </button>
                        </td>
                      </tr>
                    );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          ) : null}

          {tab === 'share' ? (
            <section className="crm-card space-y-4 p-6">
              <h2 className="font-semibold text-[var(--crm-text)]">Enviar por WhatsApp</h2>
              <p className="text-sm text-[var(--crm-text-muted)]">Mismo mensaje resumen que en Laravel BudgetShareService.</p>
              <label className="block text-sm">
                <span className="text-[var(--crm-text-muted)]">Teléfono Panamá</span>
                <input className="mgf-input mt-1" value={waPhone} onChange={(e) => setWaPhone(e.target.value)} placeholder="6123-4567" />
              </label>
              <pre className="max-h-32 overflow-auto rounded-xl bg-[var(--crm-surface)] p-3 text-xs text-[var(--crm-text-muted)] whitespace-pre-wrap">
                {buildBudgetWhatsAppMessage(plan)}
              </pre>
              <button type="button" onClick={openWhatsApp} className="mgf-btn-primary max-w-xs">
                Abrir WhatsApp
              </button>
            </section>
          ) : null}
        </div>
      </AppShell>
    </AuthGate>
  );
}

function Metric({ label, value, tone = 'neutral' }: { label: string; value: string; tone?: 'neutral' | 'ok' | 'bad' }) {
  const c = tone === 'ok' ? 'text-emerald-500' : tone === 'bad' ? 'text-red-500' : 'text-[var(--crm-text)]';
  return (
    <div>
      <p className="text-[10px] uppercase text-[var(--crm-text-dim)]">{label}</p>
      <p className={`font-bold tabular-nums ${c}`}>{value}</p>
    </div>
  );
}