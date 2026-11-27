import { useEffect, useMemo, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { getUser } from '../../lib/auth';
import { getLegacyUserId } from '../../lib/session';
import { formatMoney } from '../../lib/format';
import AppShell from './AppShell';
import AuthGate from './AuthGate';
import type { Database } from '../../../../../types/supabase-database.types';

type Template = Database['public']['Tables']['quote_templates']['Row'];
type Line = { description: string; quantity: string; unit_price: string; tax_rate: string };

const STEPS = [
  { title: 'Inicio', description: 'Plantilla, moneda y fecha' },
  { title: 'Emisor', description: 'Quién emite la cotización' },
  { title: 'Cliente', description: 'Datos del destinatario' },
  { title: 'Detalle', description: 'Líneas, precios e ITBMS' },
  { title: 'Cierre', description: 'Totales y notas' },
] as const;

const emptyLine = (): Line => ({ description: '', quantity: '1', unit_price: '0', tax_rate: '7' });

export default function QuoteWizard() {
  const [step, setStep] = useState(0);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [templateId, setTemplateId] = useState<number | ''>('');
  const [customize, setCustomize] = useState(false);
  const [currency, setCurrency] = useState('PAB');
  const [quoteDate, setQuoteDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [issuer, setIssuer] = useState({ name: '', ruc: '', phone: '', email: '', address: '', bank: '', account: '', yappy: '' });
  const [recipient, setRecipient] = useState({ name: '', ruc: '', phone: '', email: '', address: '' });
  const [lines, setLines] = useState<Line[]>([emptyLine()]);
  const [footer, setFooter] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    supabase
      .from('quote_templates')
      .select('*')
      .order('name')
      .then(({ data }) => {
        const rows = (data ?? []).filter((t) => t.is_active !== false);
        setTemplates(rows);
        const params = new URLSearchParams(window.location.search);
        const fromUrl = Number(params.get('template_id'));
        const picked = Number.isFinite(fromUrl) ? rows.find((t) => t.id === fromUrl) : undefined;
        const def = picked ?? rows.find((t) => t.is_default) ?? rows[0];
        if (def) applyTemplate(def);
      });
  }, []);

  const applyTemplate = (t: Template) => {
    setTemplateId(t.id);
    setCurrency(t.currency || 'PAB');
    setFooter(t.footer_notes ?? '');
    setIssuer({
      name: t.issuer_name,
      ruc: t.issuer_ruc ?? '',
      phone: t.issuer_phone ?? '',
      email: t.issuer_email ?? '',
      address: t.issuer_address ?? '',
      bank: t.bank_name ?? '',
      account: t.bank_account_number ?? '',
      yappy: t.yappy_id ?? '',
    });
    setCustomize(false);
  };

  const locked = templateId !== '' && !customize;

  const totals = useMemo(() => {
    let subtotal = 0;
    let tax = 0;
    for (const l of lines) {
      const base = (parseFloat(l.quantity) || 0) * (parseFloat(l.unit_price) || 0);
      subtotal += base;
      tax += base * ((parseFloat(l.tax_rate) || 0) / 100);
    }
    return { subtotal, tax, total: Math.round((subtotal + tax) * 100) / 100 };
  }, [lines]);

  const submit = async () => {
    if (!recipient.name.trim() || !issuer.name.trim()) {
      setError('Emisor y cliente son obligatorios');
      setStep(recipient.name.trim() ? 1 : 2);
      return;
    }
    setSaving(true);
    setError(null);
    const user = await getUser();
    const { count } = await supabase.from('quotes').select('id', { count: 'exact', head: true });
    const { data: quote, error: err } = await supabase
      .from('quotes')
      .insert({
        quote_number: `COT-${String((count ?? 0) + 1).padStart(5, '0')}`,
        quote_date: quoteDate,
        quote_template_id: templateId === '' ? null : templateId,
        currency,
        status: 'draft',
        created_by: getLegacyUserId(user),
        issuer_name: issuer.name,
        issuer_ruc: issuer.ruc || null,
        issuer_phone: issuer.phone || null,
        issuer_email: issuer.email || null,
        issuer_address: issuer.address || null,
        issuer_has_dv: false,
        bank_name: issuer.bank || null,
        bank_account_number: issuer.account || null,
        yappy_id: issuer.yappy || null,
        recipient_name: recipient.name,
        recipient_ruc: recipient.ruc || null,
        recipient_phone: recipient.phone || null,
        recipient_email: recipient.email || null,
        recipient_address: recipient.address || null,
        recipient_has_dv: false,
        footer_notes: footer || null,
        subtotal: totals.subtotal,
        tax_amount: totals.tax,
        total: totals.total,
      })
      .select('id')
      .single();
    if (err || !quote) {
      setError(err?.message ?? 'No se pudo crear');
      setSaving(false);
      return;
    }
    const items = lines.filter((l) => l.description.trim());
    if (items.length) {
      await supabase.from('quote_items').insert(
        items.map((l, i) => {
          const qty = parseFloat(l.quantity) || 0;
          const price = parseFloat(l.unit_price) || 0;
          const rate = parseFloat(l.tax_rate) || 0;
          const line = qty * price;
          return {
            quote_id: quote.id,
            description: l.description,
            quantity: qty,
            unit_price: price,
            tax_rate: rate,
            tax_amount: line * (rate / 100),
            line_total: line,
            sort_order: i,
          };
        }),
      );
    }
    window.location.href = `/app/quotes/${quote.id}`;
  };

  return (
    <AuthGate>
      <AppShell currentPath="/app/quotes">
        <div className="mx-auto max-w-4xl pb-28">
          <a href="/app/quotes" className="text-xs text-[var(--crm-text-dim)]">
            ← Cotizaciones
          </a>
          <h1 className="mt-1 text-2xl font-bold text-[var(--crm-text)]">Nueva cotización</h1>
          <p className="mb-6 text-sm text-[var(--crm-text-muted)]">5 pasos como el wizard de Filament</p>

          <ol className="crm-card mb-6 flex gap-2 overflow-x-auto p-4">
            {STEPS.map((s, i) => (
              <li key={s.title} className="flex min-w-[120px] flex-1 items-center gap-2">
                <button
                  type="button"
                  disabled={i > step}
                  onClick={() => i <= step && setStep(i)}
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                    i < step ? 'bg-emerald-500 text-white' : i === step ? 'bg-[var(--color-mgf-primary)] text-white' : 'bg-[var(--crm-border)] text-[var(--crm-text-dim)]'
                  }`}
                >
                  {i < step ? '✓' : i + 1}
                </button>
                <div className="hidden sm:block">
                  <p className="text-xs font-semibold text-[var(--crm-text)]">{s.title}</p>
                  <p className="text-[10px] text-[var(--crm-text-dim)]">{s.description}</p>
                </div>
              </li>
            ))}
          </ol>

          {error ? <p className="mb-3 text-sm text-red-500">{error}</p> : null}

          <div className="crm-card p-6">
            {step === 0 ? (
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="text-sm sm:col-span-2">
                  <span className="text-[var(--crm-text-muted)]">Plantilla</span>
                  <select
                    className="mgf-input mt-1"
                    value={templateId}
                    onChange={(e) => {
                      const id = Number(e.target.value);
                      const t = templates.find((x) => x.id === id);
                      if (t) applyTemplate(t);
                      else setTemplateId('');
                    }}
                  >
                    <option value="">Sin plantilla</option>
                    {templates.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                        {t.is_default ? ' (predeterminada)' : ''}
                      </option>
                    ))}
                  </select>
                </label>
                {templateId !== '' ? (
                  <label className="flex items-center gap-2 text-sm sm:col-span-2">
                    <input type="checkbox" checked={customize} onChange={(e) => setCustomize(e.target.checked)} />
                    Personalizar datos de la plantilla
                  </label>
                ) : null}
                <label className="text-sm">
                  <span className="text-[var(--crm-text-muted)]">Moneda</span>
                  <select className="mgf-input mt-1" value={currency} disabled={locked} onChange={(e) => setCurrency(e.target.value)}>
                    <option value="PAB">PAB</option>
                    <option value="USD">USD</option>
                  </select>
                </label>
                <label className="text-sm">
                  <span className="text-[var(--crm-text-muted)]">Fecha</span>
                  <input type="date" className="mgf-input mt-1" value={quoteDate} onChange={(e) => setQuoteDate(e.target.value)} />
                </label>
              </div>
            ) : null}

            {step === 1 ? (
              <PartyFields title="Emisor" party={issuer} locked={locked} onChange={setIssuer} showBank />
            ) : null}
            {step === 2 ? <PartyFields title="Cliente" party={recipient} onChange={setRecipient} /> : null}

            {step === 3 ? (
              <div className="space-y-3">
                {lines.map((line, idx) => {
                  const base = (parseFloat(line.quantity) || 0) * (parseFloat(line.unit_price) || 0);
                  const lineTotal = base + base * ((parseFloat(line.tax_rate) || 0) / 100);
                  return (
                    <div key={idx} className="grid gap-2 rounded-xl border border-[var(--crm-border)] p-3 sm:grid-cols-12">
                      <input className="mgf-input sm:col-span-2" type="number" value={line.quantity} onChange={(e) => patch(lines, setLines, idx, { quantity: e.target.value })} />
                      <input className="mgf-input sm:col-span-4" placeholder="Descripción" value={line.description} onChange={(e) => patch(lines, setLines, idx, { description: e.target.value })} />
                      <input className="mgf-input sm:col-span-2" type="number" step="0.01" placeholder="Precio" value={line.unit_price} onChange={(e) => patch(lines, setLines, idx, { unit_price: e.target.value })} />
                      <input className="mgf-input sm:col-span-2" type="number" step="0.01" placeholder="ITBMS %" value={line.tax_rate} onChange={(e) => patch(lines, setLines, idx, { tax_rate: e.target.value })} />
                      <p className="flex items-center justify-end text-sm font-semibold tabular-nums sm:col-span-2">{formatMoney(lineTotal, currency)}</p>
                    </div>
                  );
                })}
                <button type="button" className="text-sm font-semibold text-[var(--color-mgf-primary)]" onClick={() => setLines([...lines, emptyLine()])}>
                  + Agregar ítem
                </button>
              </div>
            ) : null}

            {step === 4 ? (
              <div className="space-y-4">
                <div className="rounded-2xl border border-[var(--crm-border)] p-5 text-right">
                  <p className="text-sm text-[var(--crm-text-muted)]">Subtotal {formatMoney(totals.subtotal, currency)}</p>
                  <p className="text-sm text-[var(--crm-text-muted)]">ITBMS {formatMoney(totals.tax, currency)}</p>
                  <p className="mt-2 text-2xl font-extrabold text-amber-500">{formatMoney(totals.total, currency)}</p>
                </div>
                <textarea className="mgf-input min-h-[90px]" placeholder="Notas al pie" value={footer} onChange={(e) => setFooter(e.target.value)} />
              </div>
            ) : null}
          </div>

          <div className="fixed bottom-0 left-0 right-0 z-30 border-t border-[var(--crm-border)] bg-[var(--crm-header)]/95 px-4 py-4 backdrop-blur lg:left-64">
            <div className="mx-auto flex max-w-4xl items-center justify-between">
              <button type="button" disabled={step === 0} onClick={() => setStep((s) => s - 1)} className="rounded-xl border border-[var(--crm-border)] px-5 py-2.5 text-sm font-bold disabled:opacity-40">
                Anterior
              </button>
              <span className="text-xs text-[var(--crm-text-dim)]">
                Paso {step + 1} de {STEPS.length}
              </span>
              {step < STEPS.length - 1 ? (
                <button type="button" onClick={() => setStep((s) => s + 1)} className="crm-btn-primary px-6 py-2.5 text-sm">
                  Siguiente
                </button>
              ) : (
                <button type="button" disabled={saving} onClick={submit} className="crm-btn-primary px-6 py-2.5 text-sm disabled:opacity-40">
                  {saving ? 'Guardando…' : 'Crear cotización'}
                </button>
              )}
            </div>
          </div>
        </div>
      </AppShell>
    </AuthGate>
  );
}

function patch<T>(rows: T[], setRows: (r: T[]) => void, idx: number, partial: Partial<T>) {
  const next = [...rows];
  next[idx] = { ...rows[idx], ...partial };
  setRows(next);
}

function PartyFields({
  title,
  party,
  onChange,
  locked,
  showBank,
}: {
  title: string;
  party: { name: string; ruc: string; phone: string; email: string; address: string; bank?: string; account?: string; yappy?: string };
  onChange: (p: typeof party) => void;
  locked?: boolean;
  showBank?: boolean;
}) {
  const field = (key: keyof typeof party, label: string) => (
    <label className="text-sm">
      <span className="text-[var(--crm-text-muted)]">{label}</span>
      <input className="mgf-input mt-1" disabled={locked} value={party[key] ?? ''} onChange={(e) => onChange({ ...party, [key]: e.target.value })} />
    </label>
  );
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <p className="text-sm font-semibold text-[var(--crm-text)] sm:col-span-2">{title}</p>
      {field('name', 'Nombre')}
      {field('ruc', 'RUC')}
      {field('phone', 'Teléfono')}
      {field('email', 'Email')}
      <label className="text-sm sm:col-span-2">
        <span className="text-[var(--crm-text-muted)]">Dirección</span>
        <input className="mgf-input mt-1" disabled={locked} value={party.address} onChange={(e) => onChange({ ...party, address: e.target.value })} />
      </label>
      {showBank ? (
        <>
          {field('bank', 'Banco')}
          {field('account', 'Cuenta')}
          {field('yappy', 'Yappy')}
        </>
      ) : null}
    </div>
  );
}
