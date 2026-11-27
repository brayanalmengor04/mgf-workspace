import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { formatMoney } from '../../lib/format';
import AppShell from './AppShell';
import AuthGate from './AuthGate';
import PageHeader from '../ui/PageHeader';
import SavingsAccountPanel from './SavingsAccountPanel';
import type { Database } from '../../../../../types/supabase-database.types';

type Account = Database['public']['Tables']['savings_accounts']['Row'];

export default function SavingsView() {
  const [rows, setRows] = useState<Account[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const { data, error: err } = await supabase
        .from('savings_accounts')
        .select('*')
        .order('name', { ascending: true });
      if (err) setError(err.message);
      else setRows(data ?? []);
    })();
  }, []);

  const totalBalance = rows?.reduce((s, r) => s + Number(r.current_balance), 0) ?? 0;

  return (
    <AuthGate>
      <AppShell currentPath="/app/savings">
        <div className="animate-fade-in-up space-y-6">
          <PageHeader title="Cuentas de ahorro" subtitle="Metas, saldos y replenishment — ledger en Fase 4." />

          {rows && rows.length > 0 ? (
            <div className="rounded-2xl border border-emerald-500/20 bg-gradient-to-br from-emerald-500/15 to-transparent p-6">
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-300/80">Saldo combinado</p>
              <p className="mt-2 text-3xl font-extrabold text-white tabular-nums">{formatMoney(totalBalance)}</p>
            </div>
          ) : null}

          {error ? (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-200">{error}</div>
          ) : null}

          <div className="grid gap-4 md:grid-cols-2">
            {rows === null ? (
              <p className="text-slate-500">Cargando cuentas…</p>
            ) : rows.length === 0 ? (
              <p className="text-slate-500">No hay cuentas de ahorro.</p>
            ) : (
              rows.map((r) => {
                const goal = r.goal_amount ? Number(r.goal_amount) : null;
                const balance = Number(r.current_balance);
                const pct = goal && goal > 0 ? Math.min(100, Math.round((balance / goal) * 100)) : null;
                return (
                  <article
                    key={r.id}
                    className="rounded-2xl border border-white/5 bg-[#0b1220]/80 p-5 transition hover:border-emerald-500/20"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h2 className="text-lg font-bold text-white">{r.name}</h2>
                        <p className="text-xs text-slate-500">{r.period}</p>
                      </div>
                      {!r.is_active ? (
                        <span className="rounded-full bg-slate-700/50 px-2 py-0.5 text-[10px] text-slate-400">Inactiva</span>
                      ) : null}
                    </div>
                    <p className="mt-4 text-2xl font-bold tabular-nums text-emerald-200">
                      {formatMoney(balance, r.currency)}
                    </p>
                    {goal ? (
                      <div className="mt-4">
                        <div className="flex justify-between text-xs text-slate-500">
                          <span>Meta {formatMoney(goal, r.currency)}</span>
                          {pct !== null ? <span>{pct}%</span> : null}
                        </div>
                        <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/5">
                          <div className="h-full rounded-full bg-emerald-500/70" style={{ width: `${pct ?? 0}%` }} />
                        </div>
                      </div>
                    ) : null}
                    {Number(r.pending_replenishment) > 0 ? (
                      <p className="mt-3 text-xs text-amber-300/90">
                        Pendiente reponer: {formatMoney(Number(r.pending_replenishment), r.currency)}
                      </p>
                    ) : null}
                    <SavingsAccountPanel account={r} />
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