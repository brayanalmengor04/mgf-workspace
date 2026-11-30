import { useEffect, useState } from 'react';
import Pagination, { LIST_PAGE_SIZE } from '../ui/Pagination';
import { supabase } from '../../lib/supabase';
import { formatMoney, formatDate } from '../../lib/format';
import { budgetPeriodLabel } from '../../lib/budget-labels';
import AppShell from './AppShell';
import AuthGate from './AuthGate';
import PageHeader from '../ui/PageHeader';
import StatusBadge from '../ui/StatusBadge';
import { downloadBudgetPdf, viewBudgetPdf } from '../../lib/open-budget-pdf';
import type { Database } from '../../../../../types/supabase-database.types';

type Row = Database['public']['Tables']['budget_plans']['Row'];

export default function BudgetsView() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [paidMap, setPaidMap] = useState<Record<number, { paid: number; total: number; pending: number }>>({});
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);

  useEffect(() => {
    (async () => {
      const from = page * LIST_PAGE_SIZE;
      const to = from + LIST_PAGE_SIZE - 1;
      const { data, error: err, count } = await supabase
        .from('budget_plans')
        .select('id, title, budget_number, status, period, net_income, remaining_balance, currency, issued_at, created_at, is_paid', {
          count: 'exact',
        })
        .order('id', { ascending: false })
        .range(from, to);
      if (err) setError(err.message);
      else {
        const list = data ?? [];
        setTotal(count ?? list.length);
        setRows(list);
        if (list.length) {
          const { data: items } = await supabase
            .from('budget_plan_items')
            .select('budget_plan_id, amount, is_paid')
            .in('budget_plan_id', list.map((r) => r.id));
          const map: Record<number, { paid: number; total: number; pending: number }> = {};
          for (const it of items ?? []) {
            const slot = map[it.budget_plan_id] ?? { paid: 0, total: 0, pending: 0 };
            slot.total += 1;
            if (it.is_paid) slot.paid += 1;
            else slot.pending += Number(it.amount);
            map[it.budget_plan_id] = slot;
          }
          setPaidMap(map);
        }
      }
    })();
  }, [page]);

  const issued = rows?.filter((r) => r.status === 'issued').length ?? 0;
  const drafts = rows?.filter((r) => r.status === 'draft').length ?? 0;
  const pendingSum = Object.values(paidMap).reduce((s, v) => s + v.pending, 0);
  const pendingCount = Object.values(paidMap).reduce((s, v) => s + (v.total - v.paid), 0);

  return (
    <AuthGate>
      <AppShell currentPath="/app/budgets">
        <div className="animate-fade-in-up space-y-6">
          <p className="text-xs text-[var(--crm-text-dim)]">
            Presupuestos <span className="mx-1">/</span> Listado
          </p>
          <PageHeader
            title="Presupuestos"
            subtitle="Comprobantes, seguimiento de pagos y saldo disponible."
            action={
              <div className="flex flex-wrap gap-2">
                <a
                  href="/app/budgets/scan"
                  className="rounded-xl border border-amber-500/40 px-4 py-2 text-xs font-bold uppercase tracking-wide text-amber-500"
                >
                  Escanear IA
                </a>
                <a
                  href="/app/budgets/new"
                  className="crm-btn-primary px-4 py-2 text-xs uppercase tracking-wide"
                >
                  + Nuevo
                </a>
              </div>
            }
          />

          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <MiniStat label="Emitidos" value={String(issued)} hint="Comprobantes activos" />
            <MiniStat label="Borradores" value={String(drafts)} hint="Por emitir o revisar" />
            <MiniStat label="Pendiente por pagar" value={formatMoney(pendingSum)} hint={`${pendingCount} ítems sin marcar pagados`} warn />
            <MiniStat label="Total registrados" value={String(total)} hint="Incluye archivados" />
          </div>

          {error ? (
            <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200">
              {error}
              <p className="mt-2 text-xs text-red-200/70">
                Si ves permisos denegados: <code className="text-amber-200">just supabase-apply-crm-rls-cud</code>
              </p>
            </div>
          ) : null}

          <div className="crm-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="mgf-table w-full min-w-[720px] text-left text-sm">
                <thead>
                  <tr>
                    <th>Presupuesto</th>
                    <th>Periodo</th>
                    <th>Fecha</th>
                    <th>Estado</th>
                    <th className="text-right">Ingreso</th>
                    <th className="text-right">Disponible</th>
                    <th className="text-right">Cumplimiento</th>
                    <th className="text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {rows === null ? (
                    <tr>
                      <td colSpan={9} className="py-12 text-center text-[var(--crm-text-dim)]">
                        Cargando presupuestos…
                      </td>
                    </tr>
                  ) : rows.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-12 text-center text-[var(--crm-text-dim)]">
                        No hay presupuestos.
                      </td>
                    </tr>
                  ) : (
                    rows.map((r) => (
                      <tr key={r.id} className="border-t border-[var(--crm-border)] hover:bg-[var(--color-mgf-primary)]/5">
                        <td className="max-w-[240px]">
                          <a href={`/app/budgets/${r.id}`} className="font-semibold text-[var(--crm-text)] hover:text-[var(--color-mgf-primary)]">
                            {r.title}
                          </a>
                          <p className="text-xs text-[var(--crm-text-dim)]">{r.budget_number}</p>
                        </td>
                        <td className="text-[var(--crm-text-muted)]">{budgetPeriodLabel(r.period)}</td>
                        <td className="text-[var(--crm-text-dim)]">{formatDate(r.issued_at ?? r.created_at)}</td>
                        <td>
                          <StatusBadge status={r.status} />
                        </td>
                        <td className="text-right font-medium tabular-nums text-[var(--crm-text)]">
                          {formatMoney(Number(r.net_income), r.currency)}
                        </td>
                        <td className={`text-right tabular-nums ${Number(r.remaining_balance) < 0 ? 'text-red-500' : 'text-emerald-600'}`}>
                          {formatMoney(Number(r.remaining_balance), r.currency)}
                        </td>
                        <td className="text-right font-semibold text-emerald-600">
                          {paidMap[r.id] && paidMap[r.id].total > 0
                            ? `${Math.round((paidMap[r.id].paid / paidMap[r.id].total) * 100)}%`
                            : '—'}
                        </td>
                        <td className="text-right">
                          <a href={`/app/budgets/${r.id}`} className="mr-3 text-xs font-bold text-[var(--color-mgf-primary)]">
                            Abrir
                          </a>
                          <a href={`/app/budgets/${r.id}#edit`} className="mr-3 text-xs font-bold text-[var(--crm-text-muted)] hover:text-[var(--crm-text)]">
                            Editar
                          </a>
                          <button type="button" className="mr-3 text-xs font-bold text-[var(--crm-text-muted)] hover:text-[var(--crm-text)]" onClick={() => viewBudgetPdf(r.id)}>
                            Ver PDF
                          </button>
                          <button type="button" className="text-xs font-bold text-[var(--crm-text-muted)] hover:text-[var(--crm-text)]" onClick={() => downloadBudgetPdf(r.id)}>
                            Descargar
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            <Pagination page={page} pageSize={LIST_PAGE_SIZE} total={total} onPageChange={setPage} />
          </div>

        </div>
      </AppShell>
    </AuthGate>
  );
}

function MiniStat({ label, value, hint, warn }: { label: string; value: string; hint: string; warn?: boolean }) {
  return (
    <article className="crm-card p-4">
      <p className="text-xs font-medium text-[var(--crm-text-muted)]">{label}</p>
      <p
        className={`mt-2 text-2xl font-extrabold tabular-nums ${warn ? 'text-amber-600' : 'text-[var(--crm-text)]'}`}
      >
        {value}
      </p>
      <p className="mt-1 text-[11px] text-[var(--crm-text-dim)]">{hint}</p>
    </article>
  );
}