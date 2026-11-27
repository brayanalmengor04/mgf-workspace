import { useEffect, useState, type ReactNode } from 'react';
import { loadCrmOverview, deltaLabel, type CrmOverview } from '../../lib/crm-metrics';
import { formatMoney } from '../../lib/format';
import { supabase } from '../../lib/supabase';
import AppShell from './AppShell';
import AuthGate from './AuthGate';
import MiniSparkline from './MiniSparkline';
import BudgetScanBanner from './BudgetScanBanner';
import { CategoryRoseChart, ComplianceGauges, PaymentSplitDonut } from './dashboard/DashboardCharts';
import { Area, AreaChart, ResponsiveContainer, Tooltip } from 'recharts';

type Extra = {
  fixedAmount: number;
  savingsBalance: number;
  savingsAccounts: number;
  pendingPay: number;
  drafts: number;
  issued: number;
  incomeSum: number;
  expenseSum: number;
  quotes: number;
  quoteDrafts: number;
  quoteIssued: number;
};

export default function DashboardView() {
  const [overview, setOverview] = useState<CrmOverview | null>(null);
  const [extra, setExtra] = useState<Extra | null>(null);
  const [recentBudgets, setRecentBudgets] = useState<{ id: number; title: string; budget_number: string; remaining_balance: number; currency: string }[]>([]);
  const [recentQuotes, setRecentQuotes] = useState<{ id: number; quote_number: string; recipient_name: string; total: number; currency: string }[]>([]);
  const [pendingItems, setPendingItems] = useState<{ concept: string; amount: number }[]>([]);

  useEffect(() => {
    (async () => {
      const ov = await loadCrmOverview();
      setOverview(ov);
      const [{ count: drafts }, { count: issued }, { data: savings }, { data: plans }, { data: quotes }, { data: latestB }, { data: latestQ }] =
        await Promise.all([
          supabase.from('budget_plans').select('id', { count: 'exact', head: true }).eq('status', 'draft'),
          supabase.from('budget_plans').select('id', { count: 'exact', head: true }).eq('status', 'issued'),
          supabase.from('savings_accounts').select('current_balance, is_active, pending_replenishment'),
          supabase.from('budget_plans').select('id, net_income').eq('status', 'issued'),
          supabase.from('quotes').select('status'),
          supabase.from('budget_plans').select('id, title, budget_number, remaining_balance, currency').order('id', { ascending: false }).limit(4),
          supabase.from('quotes').select('id, quote_number, recipient_name, total, currency').order('id', { ascending: false }).limit(4),
        ]);
      const planIds = (plans ?? []).map((p) => p.id);
      let pendingPay = 0;
      let expenseSum = 0;
      let pending: { concept: string; amount: number }[] = [];
      if (planIds.length) {
        const { data: items } = await supabase
          .from('budget_plan_items')
          .select('concept, amount, is_paid, category_type')
          .in('budget_plan_id', planIds);
        for (const it of items ?? []) {
          const amt = Number(it.amount);
          if (!it.is_paid) {
            pendingPay += amt;
            pending.push({ concept: it.concept, amount: amt });
          }
          if (it.category_type === 'fixed_expense' || it.category_type === 'other') expenseSum += amt;
        }
      }
      const activeSavings = (savings ?? []).filter((s) => s.is_active);
      setExtra({
        fixedAmount: ov.netIncome * (ov.fixedExpensesPercent / 100),
        savingsBalance: activeSavings.reduce((s, a) => s + Number(a.current_balance), 0),
        savingsAccounts: activeSavings.length,
        pendingPay,
        drafts: drafts ?? 0,
        issued: issued ?? 0,
        incomeSum: (plans ?? []).reduce((s, p) => s + Number(p.net_income), 0),
        expenseSum,
        quotes: quotes?.length ?? 0,
        quoteDrafts: (quotes ?? []).filter((q) => q.status === 'draft').length,
        quoteIssued: (quotes ?? []).filter((q) => q.status === 'issued' || q.status === 'sent').length,
      });
      setPendingItems(pending.slice(0, 5));
      setRecentBudgets(latestB ?? []);
      setRecentQuotes(latestQ ?? []);
    })();
  }, []);

  const currency = overview?.currency ?? 'USD';
  const trend =
    overview?.availableSparkline.map((v, i) => ({
      i,
      saldo: v,
      ingreso: overview.netIncomeSparkline[i] ?? 0,
    })) ?? [];

  return (
    <AuthGate>
      <AppShell currentPath="/app/dashboard">
        <div className="mx-auto max-w-6xl space-y-8">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h1 className="text-3xl font-extrabold tracking-tight text-[var(--crm-text)]">Escritorio</h1>
              <p className="text-sm text-[var(--crm-text-muted)]">Mismo CRM que producción, con tus datos de Supabase.</p>
            </div>
          </div>

          <Section title="Resumen del período" hint="Último presupuesto emitido">
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <Stat
                label="Saldo disponible"
                value={overview ? formatMoney(overview.availableBalance, currency) : '—'}
                hint={overview ? deltaLabel(overview.availableDelta, currency, 'vs período previo') : ''}
                tone={overview && overview.availableBalance < 0 ? 'bad' : 'ok'}
                spark={overview?.availableSparkline}
                color="#22c55e"
              />
              <Stat
                label="Ingresos netos"
                value={overview ? formatMoney(overview.netIncome, currency) : '—'}
                hint={overview ? deltaLabel(overview.netIncomeDelta, currency, 'vs período previo') : ''}
                spark={overview?.netIncomeSparkline}
                color="#465fff"
              />
              <Stat
                label="Cumplimiento de pagos"
                value={overview ? `${overview.paymentCompliance}%` : '—'}
                hint={overview ? `${overview.paidItemsCount} de ${overview.totalItemsCount} ítems pagados` : ''}
                tone="ok"
              />
              <Stat
                label="Pagado en presupuestos"
                value={overview ? formatMoney(overview.paidAmount, currency) : '—'}
                hint={overview ? `${overview.paidPlansCount} presupuesto(s) con pagos` : ''}
              />
            </div>
          </Section>

          <Section title="Salud financiera" hint="Ahorro, gastos y riesgos del plan">
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <Stat label="Ahorro planificado" value={overview ? formatMoney(overview.savingsAmount, currency) : '—'} hint={overview ? `${overview.savingsPercent}% del ingreso · Fijos ${overview.fixedExpensesPercent}%` : ''} tone="ok" />
              <Stat label="Gastos fijos" value={extra ? formatMoney(extra.fixedAmount, currency) : '—'} hint={overview ? `${overview.fixedExpensesPercent}% del ingreso neto` : ''} />
              <Stat label="Saldo en cuentas" value={extra ? formatMoney(extra.savingsBalance, currency) : '—'} hint={extra ? `${extra.savingsAccounts} cuenta(s) activa(s)` : ''} tone="ok" />
              <Stat label="Presupuestos excedidos" value={overview ? String(overview.exceededPlans) : '—'} hint="Ningún presupuesto en rojo si es 0" tone={overview && overview.exceededPlans > 0 ? 'bad' : 'ok'} />
            </div>
          </Section>

          <Section title="Pipeline operativo" hint="Pendientes, presupuestos y cotizaciones">
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <Stat label="Pendiente por pagar" value={extra ? formatMoney(extra.pendingPay, currency) : '—'} hint="Ítems sin pagar en emitidos" tone="warn" />
              <Stat label="Presupuestos emitidos" value={extra ? String(extra.issued) : '—'} hint={extra ? `${extra.drafts} borrador(es)` : ''} />
              <Stat label="Ingresos acumulados" value={extra ? formatMoney(extra.incomeSum, currency) : '—'} hint={extra ? `Gastos: ${formatMoney(extra.expenseSum, currency)}` : ''} />
              <Stat label="Cotizaciones" value={extra ? String(extra.quotes) : '—'} hint={extra ? `${extra.quoteDrafts} borrador · ${extra.quoteIssued} emitida(s)` : ''} />
            </div>
          </Section>

          <BudgetScanBanner />

          {trend.length > 1 ? (
            <section className="crm-card p-6">
              <h2 className="font-bold text-[var(--crm-text)]">Estadísticas</h2>
              <p className="text-xs text-[var(--crm-text-dim)]">Evolución por presupuesto emitido</p>
              <div className="mt-4 h-48">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={trend}>
                    <Tooltip />
                    <Area type="monotone" dataKey="saldo" stroke="#465fff" fill="#465fff22" name="Saldo" />
                    <Area type="monotone" dataKey="ingreso" stroke="#f43f5e" fill="#f43f5e11" name="Ingreso" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </section>
          ) : null}

          <div className="grid gap-4 lg:grid-cols-2">
            <Panel title="Composición del período" hint="Distribución del último presupuesto emitido">
              {overview?.hasIssued ? (
                <CategoryRoseChart
                  currency={currency}
                  data={[
                    { label: 'Gastos fijos', amount: overview.fixedExpensesAmount, color: '#64748b' },
                    { label: 'Ahorros', amount: overview.savingsAmount, color: '#0d9488' },
                    { label: 'Otros', amount: overview.otherAmount, color: '#7c3aed' },
                  ]}
                />
              ) : (
                <Empty />
              )}
            </Panel>
            <Panel title="Cumplimiento" hint="Metas y pagos del período">
              <ComplianceGauges
                items={
                  overview
                    ? [
                        { label: 'Ítems pagados', percent: overview.paymentCompliance },
                        { label: 'Ahorro planificado', percent: overview.savingsPercent },
                        { label: 'Gastos fijos', percent: overview.fixedExpensesPercent },
                      ]
                    : []
                }
              />
            </Panel>
          </div>

          <Panel title="Flujo de pagos" hint="Pagado vs pendiente en presupuestos emitidos">
            <PaymentSplitDonut
              currency={currency}
              paid={overview?.paidAmount ?? 0}
              pending={extra?.pendingPay ?? 0}
            />
          </Panel>

          <div className="grid gap-4 lg:grid-cols-2">
            <Panel title="Pendientes por pagar" hint="Ítems de presupuestos emitidos">
              {pendingItems.length === 0 ? <Empty /> : pendingItems.map((it, i) => (
                <Row key={i} left={it.concept} right={formatMoney(it.amount, currency)} />
              ))}
            </Panel>
            <Panel title="Presupuestos recientes" hint="">
              {recentBudgets.map((b) => (
                <a key={b.id} href={`/app/budgets/${b.id}`} className="flex justify-between gap-3 py-2 text-sm hover:text-indigo-600">
                  <span>
                    <span className="block font-medium text-slate-800">{b.title}</span>
                    <span className="text-xs text-slate-400">{b.budget_number}</span>
                  </span>
                  <span className="tabular-nums text-emerald-600">{formatMoney(Number(b.remaining_balance), b.currency)}</span>
                </a>
              ))}
            </Panel>
            <Panel title="Cotizaciones recientes" hint="">
              {recentQuotes.map((q) => (
                <a key={q.id} href={`/app/quotes/${q.id}`} className="flex justify-between gap-3 py-2 text-sm">
                  <span>
                    <span className="block font-medium text-slate-800">{q.quote_number}</span>
                    <span className="text-xs text-slate-400">{q.recipient_name}</span>
                  </span>
                  <span className="tabular-nums">{formatMoney(Number(q.total), q.currency)}</span>
                </a>
              ))}
            </Panel>
            <Panel title="Próximos eventos" hint="Calendario financiero">
              <a href="/app/calendar" className="text-sm font-semibold text-indigo-600">Ver calendario</a>
              <p className="mt-3 text-sm text-slate-400">Los eventos aparecen en el calendario.</p>
            </Panel>
          </div>
        </div>
      </AppShell>
    </AuthGate>
  );
}

function Section({ title, hint, children }: { title: string; hint: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="text-lg font-bold text-[var(--crm-text)]">{title}</h2>
      <p className="mb-3 text-xs text-[var(--crm-text-dim)]">{hint}</p>
      {children}
    </section>
  );
}

function Stat({
  label,
  value,
  hint,
  tone = 'neutral',
  spark,
  color,
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: 'neutral' | 'ok' | 'bad' | 'warn';
  spark?: number[];
  color?: string;
}) {
  const colorClass =
    tone === 'ok'
      ? 'text-emerald-600'
      : tone === 'bad'
        ? 'text-red-500'
        : tone === 'warn'
          ? 'text-amber-500'
          : 'text-[var(--crm-text)]';
  return (
    <article className="crm-card p-4">
      <p className="text-xs font-medium text-[var(--crm-text-muted)]">{label}</p>
      <p className={`mt-2 text-2xl font-extrabold tabular-nums ${colorClass}`}>{value}</p>
      {hint ? <p className="mt-1 text-[11px] text-[var(--crm-text-dim)]">{hint}</p> : null}
      {spark && spark.length > 1 ? <MiniSparkline data={spark} color={color} /> : null}
    </article>
  );
}

function Panel({ title, hint, children }: { title: string; hint: string; children: ReactNode }) {
  return (
    <section className="crm-card p-5">
      <h3 className="font-bold text-[var(--crm-text)]">{title}</h3>
      {hint ? <p className="text-xs text-[var(--crm-text-dim)]">{hint}</p> : null}
      <div className="mt-3 divide-y divide-slate-100">{children}</div>
    </section>
  );
}

function Row({ left, right }: { left: string; right: string }) {
  return (
    <div className="flex justify-between gap-3 py-2 text-sm">
      <span className="text-[var(--crm-text)]">{left}</span>
      <span className="tabular-nums text-amber-600">{right}</span>
    </div>
  );
}

function Empty() {
  return <p className="py-2 text-sm text-[var(--crm-text-dim)]">No hay ítems pendientes.</p>;
}