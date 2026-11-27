import { useEffect, useMemo, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { formatMoney } from '../../lib/format';
import AppShell from './AppShell';
import AuthGate from './AuthGate';
import PageHeader from '../ui/PageHeader';
import KpiCard from './KpiCard';
import SavingsAccountPanel from './SavingsAccountPanel';
import type { Database } from '../../../../../types/supabase-database.types';

type Account = Database['public']['Tables']['savings_accounts']['Row'];

export default function SavingsView() {
  const [rows, setRows] = useState<Account[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const { data, error: err } = await supabase.from('savings_accounts').select('*').order('name', { ascending: true });
      if (err) setError(err.message);
      else setRows(data ?? []);
    })();
  }, []);

  const stats = useMemo(() => {
    const active = (rows ?? []).filter((r) => r.is_active);
    const total = active.reduce((s, r) => s + Number(r.current_balance), 0);
    const pending = active.reduce((s, r) => s + Number(r.pending_replenishment ?? 0), 0);
    const withGoal = active.filter((r) => r.goal_amount && Number(r.goal_amount) > 0);
    const avgProgress =
      withGoal.length === 0
        ? 0
        : Math.round(
            withGoal.reduce((s, r) => {
              const g = Number(r.goal_amount);
              return s + Math.min(100, (Number(r.current_balance) / g) * 100);
            }, 0) / withGoal.length,
          );
    return { total, activeCount: active.length, pending, avgProgress };
  }, [rows]);

  return (
    <AuthGate>
      <AppShell currentPath="/app/savings">
        <div className="animate-fade-in-up space-y-6">
          <PageHeader
            title="Cuentas de ahorro"
            subtitle="Metas, saldos combinados y movimientos — mismo módulo que en producción Railway."
          />

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard label="Saldo combinado" value={formatMoney(stats.total)} tone="success" />
            <KpiCard label="Cuentas activas" value={String(stats.activeCount)} />
            <KpiCard label="Por reponer" value={formatMoney(stats.pending)} tone="warning" />
            <KpiCard label="Progreso medio a meta" value={`${stats.avgProgress}%`} tone="default" />
          </div>

          {error ? (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-700 dark:text-red-200">{error}</div>
          ) : null}

          <div className="grid gap-4 lg:grid-cols-2">
            {rows === null ? (
              <p className="text-[var(--crm-text-muted)]">Cargando cuentas…</p>
            ) : rows.length === 0 ? (
              <div className="crm-card col-span-full p-8 text-center text-[var(--crm-text-muted)]">No hay cuentas de ahorro registradas.</div>
            ) : (
              rows.map((r) => {
                const goal = r.goal_amount ? Number(r.goal_amount) : null;
                const balance = Number(r.current_balance);
                const pct = goal && goal > 0 ? Math.min(100, Math.round((balance / goal) * 100)) : null;
                return (
                  <article key={r.id} className="crm-card overflow-hidden">
                    <div className="border-b border-[var(--crm-border)] bg-gradient-to-r from-emerald-500/10 via-transparent to-[var(--color-mgf-primary)]/5 px-5 py-4">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h2 className="text-lg font-bold text-[var(--crm-text)]">{r.name}</h2>
                          <p className="text-xs text-[var(--crm-text-dim)] capitalize">{r.period ?? '—'}</p>
                        </div>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ring-1 ring-inset ${
                            r.is_active
                              ? 'bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/20 dark:text-emerald-200'
                              : 'bg-slate-100 text-slate-500 ring-slate-200 dark:bg-white/5 dark:text-slate-400'
                          }`}
                        >
                          {r.is_active ? 'Activa' : 'Inactiva'}
                        </span>
                      </div>
                      <p className="mt-3 text-3xl font-extrabold tabular-nums text-emerald-600 dark:text-emerald-400">
                        {formatMoney(balance, r.currency)}
                      </p>
                    </div>

                    <div className="space-y-4 p-5">
                      {goal ? (
                        <div>
                          <div className="flex justify-between text-xs text-[var(--crm-text-muted)]">
                            <span>Meta {formatMoney(goal, r.currency)}</span>
                            {pct !== null ? <span className="font-semibold text-emerald-600 dark:text-emerald-400">{pct}%</span> : null}
                          </div>
                          <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-slate-100 dark:bg-white/5">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400"
                              style={{ width: `${pct ?? 0}%` }}
                            />
                          </div>
                        </div>
                      ) : null}

                      {Number(r.pending_replenishment) > 0 ? (
                        <p className="rounded-lg border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-xs font-medium text-amber-800 dark:text-amber-200">
                          Pendiente reponer: {formatMoney(Number(r.pending_replenishment), r.currency)}
                        </p>
                      ) : null}

                      <SavingsAccountPanel account={r} />
                    </div>
                  </article>
                );
              })
            )}
          </div>
        </div>
      </AppShell>
    </AuthGate>
  );
}