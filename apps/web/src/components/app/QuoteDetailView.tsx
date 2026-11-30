import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { formatMoney } from '../../lib/format';
import { buildQuoteWhatsAppMessage } from '../../lib/budget-share';
import { whatsAppLinks } from '../../lib/whatsapp';
import { downloadQuotePdf, viewQuotePdf } from '../../lib/open-document-pdf';
import AppShell from './AppShell';
import AuthGate from './AuthGate';
import StatusBadge from '../ui/StatusBadge';
import ActionButton from '../ui/ActionButton';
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
          <header className="crm-card flex flex-wrap items-start justify-between gap-4 border-[var(--color-mgf-primary)]/20 bg-gradient-to-br from-[var(--color-mgf-primary)]/[0.06] via-transparent to-transparent p-5">
            <div className="flex gap-4">
              <img
                src="/images/brand/quotix-mark.svg"
                alt=""
                width={56}
                height={56}
                className="h-14 w-14 rounded-2xl shadow-lg shadow-[var(--color-mgf-primary)]/25 ring-2 ring-white/80"
              />
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--color-mgf-primary)]">QUOTIX</p>
                <h1 className="text-2xl font-bold text-[var(--crm-text)]">{quote.quote_number}</h1>
                <p className="text-[var(--crm-text-muted)]">{quote.recipient_name}</p>
                <div className="mt-2">
                  <StatusBadge status={quote.status} />
                </div>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <ActionButton variant="outline" onClick={viewPdf}>
                Ver PDF
              </ActionButton>
              <ActionButton variant="secondary" onClick={downloadPdf}>
                Descargar PDF
              </ActionButton>
              <ActionButton
                variant="success"
                onClick={() => {
                  const { web } = whatsAppLinks(waPhone || '60000000', buildQuoteWhatsAppMessage(quote));
                  window.open(web, '_blank');
                }}
              >
                WhatsApp
              </ActionButton>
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