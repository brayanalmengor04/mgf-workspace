import type { Database } from '../../../../../types/supabase-database.types';
import { formatPdfAmount } from './currency';

type Quote = Database['public']['Tables']['quotes']['Row'];
type Item = Database['public']['Tables']['quote_items']['Row'];

export type QuotePdfOptions = {
  /** Logo del emisor (plantilla); nunca marca de la app. */
  logoDataUri?: string | null;
  primaryColor?: string | null;
};

/** PDF de cotización para el cliente: sin marca QUOTIX/MGF ni pie de desarrollador. */
export function renderQuoteHtml(quote: Quote, items: Item[], options?: QuotePdfOptions): string {
  const primaryColor = options?.primaryColor?.trim() || '#465fff';
  const logo = options?.logoDataUri?.trim() || null;
  const currency = quote.currency || 'PAB';
  const sorted = [...items].sort((a, b) => a.sort_order - b.sort_order);

  const party = (
    title: string,
    name: string,
    ruc: string | null,
    hasDv: boolean,
    dv: string | null,
    address: string | null,
    phone: string | null,
    email: string | null,
  ) => {
    const rucLine = ruc ? `<div>RUC: ${esc(ruc)}${hasDv && dv ? ` DV ${esc(dv)}` : ''}</div>` : '';
    return `<div class="box"><h3>${title}</h3><div><strong>${esc(name)}</strong></div>${rucLine}${address ? `<div>${esc(address)}</div>` : ''}${phone ? `<div>Tel: ${esc(phone)}</div>` : ''}${email ? `<div>${esc(email)}</div>` : ''}</div>`;
  };

  const rows = sorted
    .map(
      (it) => `<tr>
      <td>${num(it.quantity)}</td>
      <td>${esc(it.description)}</td>
      <td class="text-right">${formatPdfAmount(Number(it.unit_price), currency)}</td>
      <td class="text-right">${num(it.tax_rate)}%</td>
      <td class="text-right">${formatPdfAmount(Number(it.tax_amount), currency)}</td>
      <td class="text-right">${formatPdfAmount(Number(it.line_total), currency)}</td>
    </tr>`,
    )
    .join('');

  const quoteDate = quote.quote_date ?? quote.issued_at ?? quote.created_at ?? new Date().toISOString();
  const headerBlock = logo
    ? `<table class="header-top"><tr>
        <td><img src="${logo}" class="logo" alt=""></td>
        <td class="text-right">
          <div class="title">COTIZACIÓN</div>
          <div><strong>${esc(quote.quote_number)}</strong></div>
          <div class="muted">Fecha: ${fmtDate(quoteDate)}</div>
        </td>
      </tr></table>`
    : `<div class="title">COTIZACIÓN</div>
       <div><strong>${esc(quote.quote_number)}</strong></div>
       <div class="muted">Fecha: ${fmtDate(quoteDate)}</div>`;

  const clientFooter = renderQuoteClientFooter(quote);

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <title>Cotización ${esc(quote.quote_number)}</title>
  <style>
    body { font-family: system-ui, "Segoe UI", sans-serif; font-size: 12px; color: #1a1a1a; margin: 0; padding: 28px 32px; }
    .header { margin-bottom: 24px; border-bottom: 2px solid ${esc(primaryColor)}; padding-bottom: 12px; }
    .header-top { width: 100%; margin-bottom: 8px; border-collapse: collapse; }
    .header-top td { vertical-align: middle; }
    .logo { max-height: 60px; max-width: 180px; }
    .title { font-size: 22px; font-weight: bold; color: ${esc(primaryColor)}; }
    .muted { color: #666; }
    .grid { width: 100%; margin-bottom: 20px; border-collapse: collapse; }
    .grid td { vertical-align: top; width: 50%; padding-right: 8px; }
    .box { border: 1px solid #ddd; padding: 10px; border-radius: 4px; }
    .box h3 { margin: 0 0 8px; font-size: 13px; text-transform: uppercase; color: #555; }
    table.items { width: 100%; border-collapse: collapse; margin-top: 10px; }
    table.items th, table.items td { border: 1px solid #ddd; padding: 8px; text-align: left; }
    table.items th { background: #f5f5f5; font-size: 10px; }
    .text-right { text-align: right; }
    .totals { margin-top: 16px; width: 280px; margin-left: auto; border-collapse: collapse; }
    .totals td { padding: 4px 0; }
    .totals .total { font-size: 16px; font-weight: bold; border-top: 2px solid #333; padding-top: 8px; }
    .footer { margin-top: 24px; border-top: 1px solid #ddd; padding-top: 12px; font-size: 11px; color: #555; }
  </style>
</head>
<body>
  <div class="header">${headerBlock}</div>
  <table class="grid"><tr>
    <td>${party('De (Emisor)', quote.issuer_name, quote.issuer_ruc, quote.issuer_has_dv, quote.issuer_dv, quote.issuer_address, quote.issuer_phone, quote.issuer_email)}</td>
    <td>${party('Para (Destinatario)', quote.recipient_name, quote.recipient_ruc, quote.recipient_has_dv, quote.recipient_dv, quote.recipient_address, quote.recipient_phone, quote.recipient_email)}</td>
  </tr></table>
  <table class="items">
    <thead><tr>
      <th style="width: 8%">Cant.</th>
      <th>Descripción</th>
      <th style="width: 14%" class="text-right">P. Unit.</th>
      <th style="width: 10%" class="text-right">ITBMS %</th>
      <th style="width: 14%" class="text-right">ITBMS</th>
      <th style="width: 14%" class="text-right">Total</th>
    </tr></thead>
    <tbody>${rows}</tbody>
  </table>
  <table class="totals">
    <tr><td>Subtotal:</td><td class="text-right">${formatPdfAmount(Number(quote.subtotal), currency)}</td></tr>
    <tr><td>ITBMS:</td><td class="text-right">${formatPdfAmount(Number(quote.tax_amount), currency)}</td></tr>
    <tr class="total"><td>Total:</td><td class="text-right">${formatPdfAmount(Number(quote.total), currency)}</td></tr>
  </table>
  ${clientFooter}
</body>
</html>`;
}

function renderQuoteClientFooter(quote: Quote): string {
  const parts: string[] = [];
  if (quote.bank_name || quote.bank_account_number) {
    const bank = [quote.bank_name, quote.bank_account_number].filter(Boolean).join(' — ');
    parts.push(`<div><strong>Cuenta bancaria:</strong> ${esc(bank)}</div>`);
  }
  if (quote.yappy_id?.trim()) {
    parts.push(`<div><strong>Yappy:</strong> ${esc(quote.yappy_id.trim())}</div>`);
  }
  if (quote.footer_notes?.trim()) {
    parts.push(`<div style="margin-top: 8px;">${esc(quote.footer_notes.trim())}</div>`);
  }
  if (!parts.length) return '';
  return `<div class="footer">${parts.join('')}</div>`;
}

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function fmtDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('es-PA', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function num(n: number, digits = 2): string {
  return new Intl.NumberFormat('es-PA', { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(n);
}