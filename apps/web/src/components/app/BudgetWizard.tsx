import { useEffect, useMemo, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { getUser } from '../../lib/auth';
import { getLegacyUserId } from '../../lib/session';
import { formatMoney } from '../../lib/format';
import AppShell from './AppShell';
import AuthGate from './AuthGate';
import CatalogPickerModal, { type CatalogPickerResult } from './CatalogPickerModal';

const STEPS = [
  { title: 'Identidad', description: 'Título y periodo del presupuesto' },
  { title: 'Ingresos', description: 'Salario neto recibido en el periodo' },
  { title: 'Distribución', description: 'Gastos fijos, ahorros y otros conceptos' },
  { title: 'Resumen', description: 'Balance y notas finales' },
] as const;

const PERIODS = [
  { value: 'weekly', label: 'Semanal', title: 'Presupuesto Semanal' },
  { value: 'biweekly', label: 'Quincenal', title: 'Presupuesto Quincenal' },
  { value: 'monthly', label: 'Mensual', title: 'Presupuesto Mensual' },
  { value: 'custom', label: 'Personalizado', title: 'Presupuesto Personal' },
] as const;

const PDF_LAYOUTS = [
  { value: 'classic', label: 'Clásico', hint: 'Diseño tradicional con bloques de categoría.' },
  { value: 'modern', label: 'Moderno', hint: 'Tipografía limpia y acentos de color.' },
  { value: 'compact', label: 'Compacto', hint: 'Más filas por página, menos márgenes.' },
];

type Line = { concept: string; notes: string; amount: string };

const emptyLine = (): Line => ({ concept: '', notes: '', amount: '0' });

const CAT = {
  fixed: { key: 'fixed_expense' as const, label: 'Gastos fijos', letter: 'A', color: '#64748b', icon: '🏠', desc: 'Pagos recurrentes: comida, transporte, servicios…' },
  savings: { key: 'savings' as const, label: 'Ahorros', letter: 'B', color: '#059669', icon: '💰', desc: 'Metas fijas o temporales: fondos, equipos…' },
  other: { key: 'other' as const, label: 'Otros', letter: 'C', color: '#7c3aed', icon: '📦', desc: 'Conceptos que no encajan en las categorías anteriores' },
};

export default function BudgetWizard() {
  const [step, setStep] = useState(0);
  const [period, setPeriod] = useState('biweekly');
  const [title, setTitle] = useState('Presupuesto Quincenal');
  const [subtitle, setSubtitle] = useState('Estructura de Gastos y Ahorros');
  const [currency, setCurrency] = useState('USD');
  const [pdfLayout, setPdfLayout] = useState('classic');
  const [primaryColor, setPrimaryColor] = useState('#465fff');
  const [netIncome, setNetIncome] = useState('0');
  const [incomeNotes, setIncomeNotes] = useState('Tras descuentos de ley (SS, SE, ISR)');
  const [footerNotes, setFooterNotes] = useState('');
  const [fixed, setFixed] = useState<Line[]>([emptyLine()]);
  const [savings, setSavings] = useState<Line[]>([emptyLine()]);
  const [other, setOther] = useState<Line[]>([emptyLine()]);
  const [openSections, setOpenSections] = useState({ fixed: true, savings: false, other: false });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [catalogOpen, setCatalogOpen] = useState(false);

  useEffect(() => {
    const p = PERIODS.find((x) => x.value === period);
    if (p) {
      setTitle(p.title);
      setSubtitle('Estructura de Gastos y Ahorros');
    }
  }, [period]);

  const income = parseFloat(netIncome) || 0;
  const symbol = currency === 'PAB' ? 'B/.' : '$';

  const allItems = useMemo(() => {
    const map = (lines: Line[], category: string) =>
      lines
        .filter((l) => l.concept.trim())
        .map((l) => ({ ...l, amount: parseFloat(l.amount) || 0, category }));
    return [...map(fixed, 'fixed_expense'), ...map(savings, 'savings'), ...map(other, 'other')];
  }, [fixed, savings, other]);

  const totals = useMemo(() => {
    const allocated = allItems.reduce((s, i) => s + i.amount, 0);
    const remaining = Math.round((income - allocated) * 100) / 100;
    const rate = income > 0 ? Math.round((allocated / income) * 1000) / 10 : 0;
    const by = (cat: string) => {
      const rows = allItems.filter((i) => i.category === cat);
      const total = rows.reduce((s, i) => s + i.amount, 0);
      return { total, count: rows.length, pct: income > 0 ? Math.round((total / income) * 1000) / 10 : 0 };
    };
    return { allocated, remaining, rate, by };
  }, [allItems, income]);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2800);
  };

  const copyPrevious = async () => {
    if (!confirm('Se reemplazarán los conceptos actuales con los del último presupuesto. ¿Continuar?')) return;
    const { data: last } = await supabase
      .from('budget_plans')
      .select('id')
      .order('id', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (!last) {
      notify('No hay presupuesto anterior');
      return;
    }
    const { data: items } = await supabase.from('budget_plan_items').select('concept, notes, amount, category_type').eq('budget_plan_id', last.id);
    const toLine = (it: { concept: string; notes: string | null; amount: number }) => ({
      concept: it.concept,
      notes: it.notes ?? '',
      amount: String(it.amount),
    });
    setFixed((items ?? []).filter((i) => i.category_type === 'fixed_expense').map(toLine));
    setSavings((items ?? []).filter((i) => i.category_type === 'savings').map(toLine));
    setOther((items ?? []).filter((i) => i.category_type === 'other').map(toLine));
    notify('Ítems copiados del anterior');
  };

  const applyCatalogImport = (result: CatalogPickerResult) => {
    if (result.addedCount === 0) {
      notify('Los conceptos seleccionados ya están en el formulario');
      return;
    }
    setFixed(result.fixed);
    setSavings(result.savings);
    setOther(result.other);
    setOpenSections((prev) => ({
      fixed: result.expand.fixed || prev.fixed,
      savings: result.expand.savings || prev.savings,
      other: result.expand.other || prev.other,
    }));
    notify(`Se agregaron ${result.addedCount} concepto(s) del catálogo.`);
  };

  const submit = async () => {
    setSaving(true);
    setError(null);
    const user = await getUser();
    const legacyId = getLegacyUserId(user);
    const { data: plan, error: err } = await supabase
      .from('budget_plans')
      .insert({
        title,
        subtitle,
        period,
        budget_number: `BP-${Date.now().toString(36).toUpperCase()}`,
        net_income: income,
        income_notes: incomeNotes,
        footer_notes: footerNotes || null,
        total_allocated: totals.allocated,
        remaining_balance: totals.remaining,
        currency,
        pdf_layout: pdfLayout,
        primary_color: primaryColor,
        status: 'draft',
        created_by: legacyId,
        is_paid: false,
      })
      .select('id')
      .single();
    if (err || !plan) {
      setError(err?.message ?? 'No se pudo guardar');
      setSaving(false);
      return;
    }
    if (allItems.length) {
      await supabase.from('budget_plan_items').insert(
        allItems.map((it, i) => ({
          budget_plan_id: plan.id,
          concept: it.concept,
          notes: it.notes || null,
          amount: it.amount,
          category_type: it.category,
          sort_order: i,
          percentage: income > 0 ? (it.amount / income) * 100 : 0,
          is_paid: false,
        })),
      );
    }
    window.location.href = `/app/budgets/${plan.id}`;
  };

  const canNext = () => {
    if (step === 0) return title.trim().length > 0;
    if (step === 1) return income >= 0;
    return true;
  };

  return (
    <AuthGate>
      <AppShell currentPath="/app/budgets">
        <div className="mx-auto max-w-4xl pb-28">
          {toast ? (
            <div
              data-testid="wizard-toast"
              className="fixed bottom-24 left-1/2 z-50 -translate-x-1/2 rounded-xl bg-emerald-600 px-4 py-2 text-sm text-white shadow-lg"
            >
              {toast}
            </div>
          ) : null}

          <header className="mb-6">
            <a href="/app/budgets" className="crm-link text-xs text-[var(--crm-text-dim)]">
              ← Presupuestos
            </a>
            <h1 className="mt-1 text-2xl font-bold text-[var(--crm-text)]">Nuevo presupuesto</h1>
            <p className="text-sm text-[var(--crm-text-muted)]">Asistente en 4 pasos — misma estructura que Filament</p>
          </header>

          {/* Stepper */}
          <ol className="crm-card mb-6 flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:gap-0 sm:px-6">
            {STEPS.map((s, i) => {
              const done = i < step;
              const active = i === step;
              return (
                <li key={s.title} className="flex flex-1 items-center gap-3">
                  <button
                    type="button"
                    disabled={i > step}
                    onClick={() => i <= step && setStep(i)}
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold transition ${
                      done
                        ? 'bg-emerald-500 text-white'
                        : active
                          ? 'bg-[var(--color-mgf-primary)] text-white ring-4 ring-[var(--color-mgf-primary)]/25'
                          : 'bg-[var(--crm-border)] text-[var(--crm-text-dim)]'
                    }`}
                  >
                    {done ? '✓' : i + 1}
                  </button>
                  <div className="min-w-0 hidden sm:block">
                    <p className={`text-sm font-semibold ${active ? 'text-[var(--crm-text)]' : 'text-[var(--crm-text-muted)]'}`}>{s.title}</p>
                    <p className="truncate text-[11px] text-[var(--crm-text-dim)]">{s.description}</p>
                  </div>
                  {i < STEPS.length - 1 ? (
                    <div className={`mx-2 hidden h-0.5 flex-1 sm:block ${done ? 'bg-emerald-500' : 'bg-[var(--crm-border)]'}`} />
                  ) : null}
                </li>
              );
            })}
          </ol>

          {error ? <p className="mb-4 text-sm text-red-500">{error}</p> : null}

          <div className="crm-card p-6">
            {step === 0 ? (
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="text-sm sm:col-span-2">
                  <span className="text-[var(--crm-text-muted)]">Periodo</span>
                  <select className="mgf-input mt-1" value={period} onChange={(e) => setPeriod(e.target.value)}>
                    {PERIODS.map((p) => (
                      <option key={p.value} value={p.value}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-sm sm:col-span-2">
                  <span className="text-[var(--crm-text-muted)]">Título</span>
                  <input className="mgf-input mt-1" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} />
                </label>
                <label className="text-sm sm:col-span-2">
                  <span className="text-[var(--crm-text-muted)]">Subtítulo</span>
                  <input className="mgf-input mt-1" value={subtitle} onChange={(e) => setSubtitle(e.target.value)} maxLength={160} />
                </label>
                <label className="text-sm">
                  <span className="text-[var(--crm-text-muted)]">Moneda</span>
                  <select className="mgf-input mt-1" value={currency} onChange={(e) => setCurrency(e.target.value)}>
                    <option value="USD">USD ($)</option>
                    <option value="PAB">PAB (B/.)</option>
                  </select>
                </label>
                <label className="text-sm">
                  <span className="text-[var(--crm-text-muted)]">Color principal</span>
                  <input type="color" className="mt-1 h-11 w-full cursor-pointer rounded-xl border border-[var(--crm-border)]" value={primaryColor} onChange={(e) => setPrimaryColor(e.target.value)} />
                </label>
                <label className="text-sm sm:col-span-2">
                  <span className="text-[var(--crm-text-muted)]">Estilo de PDF</span>
                  <select className="mgf-input mt-1" value={pdfLayout} onChange={(e) => setPdfLayout(e.target.value)}>
                    {PDF_LAYOUTS.map((l) => (
                      <option key={l.value} value={l.value}>
                        {l.label}
                      </option>
                    ))}
                  </select>
                  <p className="mt-1 text-xs text-[var(--crm-text-dim)]">{PDF_LAYOUTS.find((l) => l.value === pdfLayout)?.hint}</p>
                </label>
              </div>
            ) : null}

            {step === 1 ? (
              <div className="space-y-4">
                <label className="block text-sm">
                  <span className="text-[var(--crm-text-muted)]">Salario neto (recibido)</span>
                  <div className="relative mt-1">
                    <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-sm text-[var(--crm-text-dim)]">{symbol}</span>
                    <input className="mgf-input pl-12" type="number" min={0} step="0.01" value={netIncome} onChange={(e) => setNetIncome(e.target.value)} />
                  </div>
                  <p className="mt-1 text-xs text-[var(--crm-text-dim)]">Monto que realmente recibes después de descuentos.</p>
                </label>
                <label className="block text-sm">
                  <span className="text-[var(--crm-text-muted)]">Nota sobre ingresos</span>
                  <input className="mgf-input mt-1" value={incomeNotes} onChange={(e) => setIncomeNotes(e.target.value)} />
                </label>
                <div className="rounded-2xl border border-[var(--crm-border)] bg-[var(--crm-surface)] p-5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--crm-text-dim)]">Salario neto (recibido)</p>
                  <p className="mt-2 text-3xl font-extrabold" style={{ color: primaryColor }}>
                    {formatMoney(income, currency)}
                  </p>
                  <p className="mt-2 text-xs text-[var(--crm-text-muted)]">{incomeNotes || 'Sin notas'}</p>
                </div>
              </div>
            ) : null}

            {step === 2 ? (
              <div className="space-y-4">
                <p className="text-sm text-[var(--crm-text-muted)]">
                  Evita reescribir cada quincena: copia el presupuesto anterior o agrega conceptos de tu{' '}
                  <a href="/app/templates" className="text-emerald-600 underline">
                    catálogo
                  </a>
                  .
                </p>
                <div className="flex flex-wrap gap-2">
                  <button type="button" className="rounded-xl border border-[var(--crm-border)] px-3 py-2 text-xs font-bold" onClick={copyPrevious}>
                    Copiar del anterior
                  </button>
                  <button
                    type="button"
                    data-testid="import-catalog-btn"
                    className="crm-btn-primary px-4 py-2 text-xs uppercase tracking-wide"
                    onClick={() => setCatalogOpen(true)}
                  >
                    Agregar del catálogo
                  </button>
                </div>
                <CategoryBlock
                  meta={CAT.fixed}
                  lines={fixed}
                  setLines={setFixed}
                  open={openSections.fixed}
                  onToggle={() => setOpenSections((s) => ({ ...s, fixed: !s.fixed }))}
                />
                <CategoryBlock
                  meta={CAT.savings}
                  lines={savings}
                  setLines={setSavings}
                  open={openSections.savings}
                  onToggle={() => setOpenSections((s) => ({ ...s, savings: !s.savings }))}
                />
                <CategoryBlock
                  meta={CAT.other}
                  lines={other}
                  setLines={setOther}
                  open={openSections.other}
                  onToggle={() => setOpenSections((s) => ({ ...s, other: !s.other }))}
                />
              </div>
            ) : null}

            {step === 3 ? (
              <div className="space-y-4">
                <div className="rounded-2xl border border-[var(--crm-border)] p-5">
                  <div className="mb-4 flex flex-wrap justify-between gap-3">
                    <div>
                      <p className="text-[11px] uppercase text-[var(--crm-text-dim)]">Total asignado</p>
                      <p className="text-2xl font-bold">{formatMoney(totals.allocated, currency)}</p>
                      <p className="text-xs text-[var(--crm-text-muted)]">{totals.rate}% del ingreso</p>
                    </div>
                    <div className="text-right">
                      <p className="text-[11px] uppercase text-[var(--crm-text-dim)]">{totals.remaining < 0 ? 'Excedido' : 'Disponible libre'}</p>
                      <p className={`text-2xl font-bold ${totals.remaining < 0 ? 'text-red-500' : 'text-emerald-500'}`}>
                        {formatMoney(totals.remaining, currency)}
                      </p>
                    </div>
                  </div>
                  {([CAT.fixed, CAT.savings, CAT.other] as const).map((c) => {
                    const d = totals.by(c.key);
                    if (d.count === 0) return null;
                    const width = income > 0 ? Math.min(100, (d.total / income) * 100) : 0;
                    return (
                      <div key={c.key} className="mb-3">
                        <div className="mb-1 flex justify-between text-xs">
                          <span>
                            {c.icon} {c.label}
                          </span>
                          <span className="font-semibold">
                            {formatMoney(d.total, currency)} ({d.pct}%)
                          </span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                          <div className="h-full rounded-full" style={{ width: `${width}%`, background: c.color }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
                <label className="block text-sm">
                  <span className="text-[var(--crm-text-muted)]">Notas al pie</span>
                  <textarea className="mgf-input mt-1 min-h-[100px]" value={footerNotes} onChange={(e) => setFooterNotes(e.target.value)} placeholder="Observaciones, metas del próximo periodo…" />
                </label>
              </div>
            ) : null}
          </div>

          {/* Sticky footer */}
          <div className="fixed bottom-0 left-0 right-0 z-30 border-t border-[var(--crm-border)] bg-[var(--crm-header)]/95 px-4 py-4 backdrop-blur lg:left-[17.5rem]">
            <div className="mx-auto flex max-w-4xl items-center justify-between gap-3">
              <button
                type="button"
                disabled={step === 0}
                onClick={() => setStep((s) => Math.max(0, s - 1))}
                className="rounded-xl border border-[var(--crm-border)] px-5 py-2.5 text-sm font-bold text-[var(--crm-text)] disabled:opacity-40"
              >
                Anterior
              </button>
              <span className="text-xs text-[var(--crm-text-dim)]">
                Paso {step + 1} de {STEPS.length}
              </span>
              {step < STEPS.length - 1 ? (
                <button
                  type="button"
                  disabled={!canNext()}
                  onClick={() => setStep((s) => s + 1)}
                  className="crm-btn-primary px-6 py-2.5 text-sm disabled:opacity-40"
                >
                  Siguiente
                </button>
              ) : (
                <button type="button" disabled={saving} onClick={submit} className="crm-btn-primary px-6 py-2.5 text-sm disabled:opacity-40">
                  {saving ? 'Guardando…' : 'Crear presupuesto'}
                </button>
              )}
            </div>
          </div>
        </div>
        <CatalogPickerModal
          open={catalogOpen}
          onClose={() => setCatalogOpen(false)}
          onConfirm={applyCatalogImport}
          currencySymbol={symbol}
          fixed={fixed}
          savings={savings}
          other={other}
        />
      </AppShell>
    </AuthGate>
  );
}

function CategoryBlock({
  meta,
  lines,
  setLines,
  open,
  onToggle,
}: {
  meta: { label: string; letter: string; color: string; desc: string };
  lines: Line[];
  setLines: (l: Line[]) => void;
  open: boolean;
  onToggle: () => void;
}) {
  return (
    <section className="overflow-hidden rounded-2xl border border-[var(--crm-border)]">
      <button type="button" onClick={onToggle} className="flex w-full items-center gap-3 px-4 py-3 text-left">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg text-xs font-bold text-white" style={{ background: meta.color }}>
          {meta.letter}
        </span>
        <div className="flex-1">
          <p className="font-semibold text-[var(--crm-text)]">{meta.label}</p>
          <p className="text-xs text-[var(--crm-text-dim)]">{meta.desc}</p>
        </div>
        <span className="text-[var(--crm-text-dim)]">{open ? '▾' : '▸'}</span>
      </button>
      {open ? (
        <div className="space-y-3 border-t border-[var(--crm-border)] p-4">
          {lines.map((line, idx) => (
            <div key={idx} className="grid gap-2 rounded-xl border border-[var(--crm-border)] p-3 sm:grid-cols-12">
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
              <input
                className="mgf-input sm:col-span-4"
                placeholder="Notas"
                value={line.notes}
                onChange={(e) => {
                  const next = [...lines];
                  next[idx] = { ...line, notes: e.target.value };
                  setLines(next);
                }}
              />
              <input
                className="mgf-input sm:col-span-3"
                type="number"
                step="0.01"
                placeholder="Monto"
                value={line.amount}
                onChange={(e) => {
                  const next = [...lines];
                  next[idx] = { ...line, amount: e.target.value };
                  setLines(next);
                }}
              />
            </div>
          ))}
          <button type="button" className="text-sm font-semibold text-[var(--color-mgf-primary)]" onClick={() => setLines([...lines, emptyLine()])}>
            + Agregar concepto
          </button>
        </div>
      ) : null}
    </section>
  );
}
