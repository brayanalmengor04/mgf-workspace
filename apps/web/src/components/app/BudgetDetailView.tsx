import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { formatDate, formatMoney } from '../../lib/format';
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

export default function BudgetDetailView({ budgetId }: { budgetId: number }) {
  const [plan, setPlan] = useState<Plan | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [tab, setTab] = useState<'summary' | 'items' | 'share'>('summary');
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [waPhone, setWaPhone] = useState('');

  const load = useCallback(async () => {
    const [{ data: p }, { data: its }, { data: tpl }] = await Promise.all([
      supabase.from('budget_plans').select('*').eq('id', budgetId).maybeSingle(),
      supabase.from('budget_plan_items').select('*').eq('budget_plan_id', budgetId).order('sort_order'),
      supabase.from('budget_item_templates').select('*').eq('is_active', true).order('sort_order'),
    ]);
    setPlan(p ?? null);
    setItems(its ?? []);
    setTemplates(tpl ?? []);
  }, [budgetId]);

  useEffect(() => {
    load();
  }, [load]);

  const metrics = useMemo(() => (plan ? computePlanMetrics(plan, items) : null), [plan, items]);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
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
    if (error) notify(error.message);
    else {
      notify(`Añadido: ${tpl.concept}`);
      await load();
    }
  };

  const togglePaid = async (item: Item) => {
    await supabase.from('budget_plan_items').update({ is_paid: !item.is_paid, paid_at: !item.is_paid ? new Date().toISOString() : null }).eq('id', item.id);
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
                {plan.budget_number} · {plan.period || 'Sin periodo'}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                <StatusBadge status={plan.status} />
                <button
                  type="button"
                  disabled={busy || plan.status === 'issued'}
                  onClick={issuePlan}
                  className="rounded-lg bg-[var(--color-mgf-primary)] px-3 py-1 text-xs font-bold text-white disabled:opacity-40"
                >
                  Emitir
                </button>
                <button type="button" onClick={() => viewBudgetPdf(plan.id)} className="rounded-lg border border-[var(--crm-border)] px-3 py-1 text-xs font-bold text-[var(--crm-text)]">
                  Ver PDF
                </button>
                <button type="button" onClick={() => downloadBudgetPdf(plan.id)} className="rounded-lg border border-[var(--crm-border)] px-3 py-1 text-xs font-bold text-[var(--crm-text)]">
                  Descargar PDF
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
            {(['summary', 'items', 'share'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                className={`flex-1 rounded-lg px-3 py-2 text-xs font-bold uppercase tracking-wide ${
                  tab === t ? 'bg-[var(--color-mgf-primary)] text-white' : 'text-[var(--crm-text-muted)]'
                }`}
              >
                {t === 'summary' ? 'Resumen' : t === 'items' ? 'Partidas' : 'Compartir'}
              </button>
            ))}
          </nav>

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
                <p className="mt-1 text-xs text-[var(--crm-text-muted)]">Toca para agregar al presupuesto (plantillas migradas).</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {templates.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      disabled={busy}
                      onClick={() => addFrequent(t)}
                      className="rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-xs font-medium text-amber-600 hover:bg-amber-500/20 dark:text-amber-200"
                    >
                      + {t.concept}
                    </button>
                  ))}
                </div>
              </div>

              <div className="overflow-hidden rounded-2xl border border-[var(--crm-border)]">
                <table className="mgf-table w-full text-sm">
                  <thead>
                    <tr>
                      <th>Concepto</th>
                      <th>Categoría</th>
                      <th className="text-right">Monto</th>
                      <th>Pagado</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((it) => (
                      <tr key={it.id} className="border-t border-[var(--crm-border)]">
                        <td className="text-[var(--crm-text)]">{it.concept}</td>
                        <td className="text-[var(--crm-text-dim)]">{it.category_type}</td>
                        <td className="text-right tabular-nums">{formatMoney(Number(it.amount), plan.currency)}</td>
                        <td>
                          <input type="checkbox" checked={it.is_paid} onChange={() => togglePaid(it)} />
                        </td>
                        <td>
                          <button type="button" className="text-xs text-red-400" onClick={() => removeItem(it.id)}>
                            Quitar
                          </button>
                        </td>
                      </tr>
                    ))}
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