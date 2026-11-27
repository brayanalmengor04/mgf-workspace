import { useEffect, useMemo, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { formatMoney } from '../../lib/format';
import AppShell from './AppShell';
import AuthGate from './AuthGate';
import type { Database } from '../../../../../types/supabase-database.types';

type Tpl = Database['public']['Tables']['budget_item_templates']['Row'];

const groups = [
  { key: 'fixed_expense', title: 'Gastos fijos', hint: 'Pagos recurrentes del periodo' },
  { key: 'savings', title: 'Ahorros', hint: 'Metas fijas o temporales' },
  { key: 'other', title: 'Otros', hint: 'Conceptos que no encajan arriba' },
];

export default function TemplatesView() {
  const [rows, setRows] = useState<Tpl[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = () => {
    supabase
      .from('budget_item_templates')
      .select('*')
      .order('sort_order')
      .then(({ data, error: err }) => {
        if (err) setError(err.message);
        setRows(data ?? []);
      });
  };

  useEffect(() => {
    load();
  }, []);

  const grouped = useMemo(() => {
    return groups.map((g) => ({ ...g, items: rows.filter((r) => r.category_type === g.key) }));
  }, [rows]);

  const remove = async (id: number) => {
    if (!confirm('¿Borrar este concepto frecuente?')) return;
    const { error: err } = await supabase.from('budget_item_templates').delete().eq('id', id);
    if (err) setError(err.message);
    else load();
  };

  return (
    <AuthGate>
      <AppShell currentPath="/app/templates">
        <div className="mx-auto max-w-5xl space-y-6">
          <p className="text-xs text-slate-400">Conceptos frecuentes <span className="mx-1">/</span> Listado</p>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h1 className="text-3xl font-extrabold text-slate-900">Conceptos frecuentes</h1>
              <p className="text-sm text-slate-500">{rows.length} conceptos para reutilizar en cada presupuesto.</p>
            </div>
            <a href="/app/budgets/new" className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-bold text-white shadow-sm">
              Usar en un presupuesto
            </a>
          </div>
          {error ? <p className="text-sm text-red-500">{error}</p> : null}

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            {grouped.map((g) => (
              <section key={g.key}>
                <header className="border-y border-slate-100 bg-slate-50 px-5 py-3">
                  <p className="font-semibold text-slate-800">{g.title}</p>
                  <p className="text-xs text-slate-400">{g.hint}</p>
                </header>
                <ul>
                  {g.items.map((t) => (
                    <li key={t.id} className="grid grid-cols-[1.4fr_0.6fr_1fr_auto_auto] items-center gap-3 border-b border-slate-100 px-5 py-3 text-sm">
                      <span className="font-medium text-slate-800">{t.concept}</span>
                      <span className="tabular-nums text-slate-600">{formatMoney(Number(t.default_amount))}</span>
                      <span className="truncate text-slate-400">{t.notes || '—'}</span>
                      <span className={t.is_active ? 'text-emerald-500' : 'text-slate-300'}>{t.is_active ? '● Activo' : 'Inactivo'}</span>
                      <button type="button" className="text-xs font-bold text-red-500" onClick={() => remove(t.id)}>
                        Borrar
                      </button>
                    </li>
                  ))}
                  {g.items.length === 0 ? <li className="px-5 py-3 text-sm text-slate-400">Sin conceptos en este grupo.</li> : null}
                </ul>
              </section>
            ))}
          </div>
        </div>
      </AppShell>
    </AuthGate>
  );
}