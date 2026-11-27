import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { getUser } from '../../lib/auth';
import { getLegacyUserId } from '../../lib/session';
import AppShell from './AppShell';
import AuthGate from './AuthGate';
import PageHeader from '../ui/PageHeader';

type Line = { concept: string; amount: string; category_type: string };

const CATEGORIES = [
  { value: 'fixed_expense', label: 'Gasto fijo' },
  { value: 'savings', label: 'Ahorro' },
  { value: 'other', label: 'Otro' },
];

export default function BudgetEditor() {
  const [title, setTitle] = useState('Presupuesto Quincenal');
  const [period, setPeriod] = useState('');
  const [netIncome, setNetIncome] = useState('0');
  const [currency, setCurrency] = useState('USD');
  const [lines, setLines] = useState<Line[]>([{ concept: '', amount: '0', category_type: 'fixed_expense' }]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [templates, setTemplates] = useState<{ concept: string; default_amount: number; category_type: string }[]>([]);

  useEffect(() => {
    supabase.from('budget_item_templates').select('concept, default_amount, category_type').limit(20).then(({ data }) => {
      if (data?.length) setTemplates(data as typeof templates);
    });
  }, []);

  const addLine = () => setLines((l) => [...l, { concept: '', amount: '0', category_type: 'fixed_expense' }]);

  const applyTemplate = () => {
    if (!templates.length) return;
    setLines(
      templates.map((t) => ({
        concept: t.concept,
        amount: String(t.default_amount ?? 0),
        category_type: t.category_type || 'other',
      })),
    );
  };

  const allocated = lines.reduce((s, l) => s + (parseFloat(l.amount) || 0), 0);
  const income = parseFloat(netIncome) || 0;
  const remaining = Math.round((income - allocated) * 100) / 100;

  const submit = async () => {
    setSaving(true);
    setError(null);
    const user = await getUser();
    const legacyId = getLegacyUserId(user);
    const num = `BP-${Date.now().toString(36).toUpperCase()}`;
    const { data: plan, error: err } = await supabase
      .from('budget_plans')
      .insert({
        title,
        period,
        budget_number: num,
        net_income: income,
        remaining_balance: remaining,
        total_allocated: allocated,
        currency,
        status: 'draft',
        created_by: legacyId,
        pdf_layout: 'default',
        primary_color: '#465fff',
        is_paid: false,
      })
      .select('id')
      .single();
    if (err || !plan) {
      setError(err?.message ?? 'No se pudo crear');
      setSaving(false);
      return;
    }
    const items = lines
      .filter((l) => l.concept.trim())
      .map((l, i) => ({
        budget_plan_id: plan.id,
        concept: l.concept,
        amount: parseFloat(l.amount) || 0,
        category_type: l.category_type,
        sort_order: i,
        is_paid: false,
        percentage: income > 0 ? (parseFloat(l.amount) / income) * 100 : 0,
      }));
    let itemErr: string | null = null;
    if (items.length) {
      const { error: e2 } = await supabase.from('budget_plan_items').insert(items);
      if (e2) itemErr = e2.message;
    }
    setSaving(false);
    if (itemErr) setError(itemErr);
    else window.location.href = '/app/budgets';
  };

  return (
    <AuthGate>
      <AppShell currentPath="/app/budgets">
        <div className="mx-auto max-w-3xl space-y-6">
          <PageHeader title="Nuevo presupuesto" subtitle="Wizard simplificado — paridad con CreateBudgetPlan de Filament." />
          {error ? <p className="text-sm text-red-500">{error}</p> : null}

          <div className="crm-card space-y-4 p-6">
            <label className="block text-sm">
              <span className="text-[var(--crm-text-muted)]">Título</span>
              <input className="mgf-input mt-1" value={title} onChange={(e) => setTitle(e.target.value)} />
            </label>
            <label className="block text-sm">
              <span className="text-[var(--crm-text-muted)]">Periodo</span>
              <input className="mgf-input mt-1" value={period} onChange={(e) => setPeriod(e.target.value)} placeholder="Ej. Quincena 1 — marzo" />
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-sm">
                <span className="text-[var(--crm-text-muted)]">Ingreso neto</span>
                <input className="mgf-input mt-1" type="number" step="0.01" value={netIncome} onChange={(e) => setNetIncome(e.target.value)} />
              </label>
              <label className="block text-sm">
                <span className="text-[var(--crm-text-muted)]">Moneda</span>
                <select className="mgf-input mt-1" value={currency} onChange={(e) => setCurrency(e.target.value)}>
                  <option value="USD">USD</option>
                  <option value="PAB">PAB</option>
                </select>
              </label>
            </div>
          </div>

          <div className="crm-card p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-semibold text-[var(--crm-text)]">Partidas</h2>
              {templates.length ? (
                <button type="button" className="text-xs font-bold text-amber-500" onClick={applyTemplate}>
                  Cargar plantillas
                </button>
              ) : null}
            </div>
            {lines.map((line, idx) => (
              <div key={idx} className="mb-3 grid gap-2 sm:grid-cols-12">
                <input
                  className="mgf-input sm:col-span-5"
                  placeholder="Concepto"
                  value={line.concept}
                  onChange={(e) => {
                    const next = [...lines];
                    next[idx] = { ...line, concept: e.target.value };
                    setLines(next);
                  }}
                />
                <select
                  className="mgf-input sm:col-span-3"
                  value={line.category_type}
                  onChange={(e) => {
                    const next = [...lines];
                    next[idx] = { ...line, category_type: e.target.value };
                    setLines(next);
                  }}
                >
                  {CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
                <input
                  className="mgf-input sm:col-span-3"
                  type="number"
                  step="0.01"
                  value={line.amount}
                  onChange={(e) => {
                    const next = [...lines];
                    next[idx] = { ...line, amount: e.target.value };
                    setLines(next);
                  }}
                />
              </div>
            ))}
            <button type="button" className="text-sm text-[var(--color-mgf-primary)]" onClick={addLine}>
              + Añadir línea
            </button>
            <p className="mt-4 text-sm text-[var(--crm-text-muted)]">
              Asignado: <strong className="text-[var(--crm-text)]">{allocated.toFixed(2)}</strong> · Saldo:{' '}
              <strong className={remaining >= 0 ? 'text-emerald-500' : 'text-red-500'}>{remaining.toFixed(2)}</strong>
            </p>
          </div>

          <button type="button" disabled={saving} className="mgf-btn-primary max-w-xs" onClick={submit}>
            {saving ? 'Guardando…' : 'Crear presupuesto'}
          </button>
        </div>
      </AppShell>
    </AuthGate>
  );
}