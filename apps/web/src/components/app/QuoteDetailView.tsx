import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { formatMoney } from '../../lib/format';
import { buildQuoteWhatsAppMessage } from '../../lib/budget-share';
import { whatsAppLinks } from '../../lib/whatsapp';
import { downloadQuotePdf, viewQuotePdf } from '../../lib/open-document-pdf';
import AppShell from './AppShell';
import AuthGate from './AuthGate';
import StatusBadge from '../ui/StatusBadge';
import type { Database } from '../../../../../types/supabase-database.types';

type Quote = Database['public']['Tables']['quotes']['Row'];
type Item = Database['public']['Tables']['quote_items']['Row'];

export default function QuoteDetailView({ quoteId }: { quoteId: number }) {
  const [quote, setQuote] = useState<Quote | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [waPhone, setWaPhone] = useState('');

  useEffect(() => {
    (async () => {
      const [{ data: q }, { data: its }] = await Promise.all([
        supabase.from('quotes').select('*').eq('id', quoteId).maybeSingle(),
        supabase.from('quote_items').select('*').eq('quote_id', quoteId).order('sort_order'),
      ]);
      setQuote(q ?? null);
      setItems(its ?? []);
    })();
  }, [quoteId]);

  const viewPdf = () => viewQuotePdf(quoteId);
  const downloadPdf = () => downloadQuotePdf(quoteId);

  if (!quote) {
    return (
      <AuthGate>
        <AppShell currentPath="/app/quotes">
          <p>Cargando…</p>
        </AppShell>
      </AuthGate>
    );
  }

  return (
    <AuthGate>
      <AppShell currentPath="/app/quotes">
        <div className="mx-auto max-w-4xl space-y-6">
          <a href="/app/quotes" className="text-xs text-[var(--crm-text-dim)]">
            ← Cotizaciones
          </a>
          <header className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold">{quote.quote_number}</h1>
              <p className="text-[var(--crm-text-muted)]">{quote.recipient_name}</p>
              <StatusBadge status={quote.status} />
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={viewPdf} className="rounded-lg border border-[var(--crm-border)] px-3 py-1 text-xs font-bold">
                Ver PDF
              </button>
              <button type="button" onClick={downloadPdf} className="rounded-lg border border-[var(--crm-border)] px-3 py-1 text-xs font-bold">
                Descargar PDF
              </button>
              <button
                type="button"
                onClick={() => {
                  const { web } = whatsAppLinks(waPhone || '60000000', buildQuoteWhatsAppMessage(quote));
                  window.open(web, '_blank');
                }}
                className="rounded-lg bg-emerald-600 px-3 py-1 text-xs font-bold text-white"
              >
                WhatsApp
              </button>
            </div>
          </header>

          <input className="mgf-input max-w-xs" placeholder="Teléfono WA" value={waPhone} onChange={(e) => setWaPhone(e.target.value)} />

          <table className="mgf-table w-full text-sm">
            <thead>
              <tr>
                <th>Descripción</th>
                <th className="text-right">Cant.</th>
                <th className="text-right">Precio</th>
                <th className="text-right">Total</th>
              </tr>
            </thead>
            <tbody>
              {items.map((it) => (
                <tr key={it.id} className="border-t border-[var(--crm-border)]">
                  <td>{it.description}</td>
                  <td className="text-right">{it.quantity}</td>
                  <td className="text-right tabular-nums">{formatMoney(Number(it.unit_price), quote.currency)}</td>
                  <td className="text-right tabular-nums">{formatMoney(Number(it.line_total), quote.currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="text-right text-xl font-bold text-amber-500">{formatMoney(Number(quote.total), quote.currency)}</p>
        </div>
      </AppShell>
    </AuthGate>
  );
}