import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { getUser } from '../../lib/auth';
import { getLegacyUserId } from '../../lib/session';
import AppShell from './AppShell';
import AuthGate from './AuthGate';
import PageHeader from '../ui/PageHeader';
import type { Database } from '../../../../../types/supabase-database.types';

type Template = Database['public']['Tables']['quote_templates']['Row'];
type Line = { description: string; quantity: string; unit_price: string; tax_rate: string };

export default function QuoteEditor() {
  const [recipient, setRecipient] = useState('');
  const [issuer, setIssuer] = useState('');
  const [currency, setCurrency] = useState('PAB');
  const [footer, setFooter] = useState('');
  const [lines, setLines] = useState<Line[]>([{ description: '', quantity: '1', unit_price: '0', tax_rate: '0' }]);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [templateId, setTemplateId] = useState<number | ''>('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const applyTemplate = (t: Template) => {
    setIssuer(t.issuer_name);
    setCurrency(t.currency);
    setFooter(t.footer_notes ?? '');
  };

  useEffect(() => {
    supabase
      .from('quote_templates')
      .select('*')
      .eq('is_active', true)
      .then(({ data }) => {
        if (data?.length) {
          setTemplates(data);
          const def = data.find((t) => t.is_default) ?? data[0];
          applyTemplate(def);
          setTemplateId(def.id);
        }
      });
  }, []);

  const subtotal = lines.reduce((s, l) => s + (parseFloat(l.quantity) || 0) * (parseFloat(l.unit_price) || 0), 0);
  const tax = lines.reduce((s, l) => {
    const base = (parseFloat(l.quantity) || 0) * (parseFloat(l.unit_price) || 0);
    return s + base * ((parseFloat(l.tax_rate) || 0) / 100);
  }, 0);
  const total = Math.round((subtotal + tax) * 100) / 100;

  const submit = async () => {
    if (!recipient.trim() || !issuer.trim()) {
      setError('Cliente y emisor son obligatorios');
      return;
    }
    setSaving(true);
    setError(null);
    const user = await getUser();
    const legacyId = getLegacyUserId(user);
    const { count } = await supabase.from('quotes').select('id', { count: 'exact', head: true });
    const quoteNumber = `COT-${String((count ?? 0) + 1).padStart(5, '0')}`;
    const { data: quote, error: err } = await supabase
      .from('quotes')
      .insert({
        quote_number: quoteNumber,
        recipient_name: recipient,
        issuer_name: issuer,
        currency,
        footer_notes: footer || null,
        status: 'draft',
        created_by: legacyId,
        subtotal,
        tax_amount: tax,
        total,
        recipient_has_dv: false,
        issuer_has_dv: false,
        quote_template_id: templateId === '' ? null : templateId,
      })
      .select('id')
      .single();
    if (err || !quote) {
      setError(err?.message ?? 'Error al crear');
      setSaving(false);
      return;
    }
    const items = lines
      .filter((l) => l.description.trim())
      .map((l, i) => {
        const qty = parseFloat(l.quantity) || 0;
        const price = parseFloat(l.unit_price) || 0;
        const line = qty * price;
        const rate = parseFloat(l.tax_rate) || 0;
        return {
          quote_id: quote.id,
          description: l.description,
          quantity: qty,
          unit_price: price,
          line_total: line,
          tax_rate: rate,
          tax_amount: line * (rate / 100),
          sort_order: i,
        };
      });
    if (items.length) {
      const { error: e2 } = await supabase.from('quote_items').insert(items);
      if (e2) {
        setError(e2.message);
        setSaving(false);
        return;
      }
    }
    setSaving(false);
    window.location.href = '/app/quotes';
  };

  return (
    <AuthGate>
      <AppShell currentPath="/app/quotes">
        <div className="mx-auto max-w-3xl space-y-6">
          <PageHeader title="Nueva cotización" subtitle="Emisor desde plantilla · mismo flujo que CreateQuote en Laravel." />

          {templates.length > 0 ? (
            <label className="block text-sm">
              <span className="text-[var(--crm-text-muted)]">Plantilla</span>
              <select
                className="mgf-input mt-1"
                value={templateId}
                onChange={(e) => {
                  const id = Number(e.target.value);
                  setTemplateId(id);
                  const t = templates.find((x) => x.id === id);
                  if (t) applyTemplate(t);
                }}
              >
                {templates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </label>
          ) : null}

          {error ? <p className="text-sm text-red-500">{error}</p> : null}

          <div className="crm-card grid gap-4 p-6 sm:grid-cols-2">
            <label className="text-sm">
              <span className="text-[var(--crm-text-muted)]">Cliente</span>
              <input className="mgf-input mt-1" value={recipient} onChange={(e) => setRecipient(e.target.value)} />
            </label>
            <label className="text-sm">
              <span className="text-[var(--crm-text-muted)]">Emisor</span>
              <input className="mgf-input mt-1" value={issuer} onChange={(e) => setIssuer(e.target.value)} />
            </label>
          </div>

          <div className="crm-card p-6">
            {lines.map((line, idx) => (
              <div key={idx} className="mb-3 grid gap-2 sm:grid-cols-12">
                <input
                  className="mgf-input sm:col-span-5"
                  placeholder="Descripción"
                  value={line.description}
                  onChange={(e) => {
                    const next = [...lines];
                    next[idx] = { ...line, description: e.target.value };
                    setLines(next);
                  }}
                />
                <input
                  className="mgf-input sm:col-span-2"
                  type="number"
                  placeholder="Cant."
                  value={line.quantity}
                  onChange={(e) => {
                    const next = [...lines];
                    next[idx] = { ...line, quantity: e.target.value };
                    setLines(next);
                  }}
                />
                <input
                  className="mgf-input sm:col-span-2"
                  type="number"
                  step="0.01"
                  placeholder="Precio"
                  value={line.unit_price}
                  onChange={(e) => {
                    const next = [...lines];
                    next[idx] = { ...line, unit_price: e.target.value };
                    setLines(next);
                  }}
                />
                <input
                  className="mgf-input sm:col-span-2"
                  type="number"
                  step="0.01"
                  placeholder="ITBMS %"
                  value={line.tax_rate}
                  onChange={(e) => {
                    const next = [...lines];
                    next[idx] = { ...line, tax_rate: e.target.value };
                    setLines(next);
                  }}
                />
              </div>
            ))}
            <button
              type="button"
              className="text-sm text-[var(--color-mgf-primary)]"
              onClick={() => setLines((l) => [...l, { description: '', quantity: '1', unit_price: '0', tax_rate: '7' }])}
            >
              + Línea
            </button>
            <p className="mt-4 text-right text-lg font-bold text-amber-500 tabular-nums">Total: {total.toFixed(2)} {currency}</p>
          </div>

          <textarea
            className="mgf-input min-h-[80px]"
            placeholder="Notas al pie"
            value={footer}
            onChange={(e) => setFooter(e.target.value)}
          />

          <button type="button" disabled={saving} className="mgf-btn-primary max-w-xs" onClick={submit}>
            {saving ? 'Guardando…' : 'Crear cotización'}
          </button>
        </div>
      </AppShell>
    </AuthGate>
  );
}