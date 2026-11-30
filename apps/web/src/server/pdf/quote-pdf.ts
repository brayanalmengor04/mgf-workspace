import type { Database } from '../../../../../types/supabase-database.types';
import { formatPdfAmount } from './currency';
import { INK, LINE_STRONG, MARGIN, MUTED, PdfWriter, drawColumns, parseColor, pdfSafe } from './pdf-layout';

type Quote = Database['public']['Tables']['quotes']['Row'];
type Item = Database['public']['Tables']['quote_items']['Row'];

function fmtDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('es-PA', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function num(n: number, digits = 2): string {
  return new Intl.NumberFormat('es-PA', { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(n);
}

function partyLines(
  name: string,
  ruc: string | null,
  hasDv: boolean,
  dv: string | null,
  address: string | null,
  phone: string | null,
  email: string | null,
): string {
  const lines = [name];
  if (ruc) lines.push(`RUC: ${ruc}${hasDv && dv ? ` DV ${dv}` : ''}`);
  if (address) lines.push(address);
  if (phone) lines.push(`Tel: ${phone}`);
  if (email) lines.push(email);
  return lines.join('\n');
}

export async function renderQuotePdf(
  quote: Quote,
  items: Item[],
  options?: { primaryColor?: string | null },
): Promise<Uint8Array> {
  const primary = parseColor(options?.primaryColor || '#465fff');
  const currency = quote.currency || 'PAB';
  const writer = await PdfWriter.create(`Cotización ${quote.quote_number}`);
  const quoteDate = quote.quote_date ?? quote.issued_at ?? quote.created_at ?? new Date().toISOString();

  writer.text('COTIZACIÓN', { size: 20, bold: true, color: primary });
  writer.text(quote.quote_number, { size: 12, bold: true });
  writer.text(`Fecha: ${fmtDate(quoteDate)}`, { size: 9, color: MUTED });
  writer.gap(4);
  writer.hLine(primary, 1.5);

  const boxW = (writer.contentWidth - 12) / 2;
  const left = partyLines(
    quote.issuer_name,
    quote.issuer_ruc,
    quote.issuer_has_dv,
    quote.issuer_dv,
    quote.issuer_address,
    quote.issuer_phone,
    quote.issuer_email,
  );
  const right = partyLines(
    quote.recipient_name,
    quote.recipient_ruc,
    quote.recipient_has_dv,
    quote.recipient_dv,
    quote.recipient_address,
    quote.recipient_phone,
    quote.recipient_email,
  );
  const leftLines = left.split('\n');
  const rightLines = right.split('\n');
  const rows = Math.max(leftLines.length, rightLines.length);
  const boxH = 22 + rows * 12;
  writer.ensure(boxH + 8);
  const top = writer.y;
  for (const [index, title, body] of [
    [0, 'DE (EMISOR)', leftLines],
    [1, 'PARA (DESTINATARIO)', rightLines],
  ] as const) {
    const x = MARGIN + index * (boxW + 12);
    writer.page.drawRectangle({
      x,
      y: top - boxH,
      width: boxW,
      height: boxH,
      borderColor: LINE_STRONG,
      borderWidth: 1,
    });
    writer.page.drawText(title, {
      x: x + 8,
      y: top - 16,
      size: 8,
      font: writer.bold,
      color: MUTED,
    });
    body.forEach((line, i) => {
      writer.page.drawText(pdfSafe(line), {
        x: x + 8,
        y: top - 32 - i * 12,
        size: 9,
        font: i === 0 ? writer.bold : writer.font,
        color: INK,
      });
    });
  }
  writer.y = top - boxH - 14;

  const widths = [40, 228, 70, 52, 68, 70];
  drawColumns(
    writer,
    [
      { text: 'CANT.', width: widths[0], size: 8, color: MUTED },
      { text: 'DESCRIPCIÓN', width: widths[1], size: 8, color: MUTED },
      { text: 'P. UNIT.', width: widths[2], size: 8, color: MUTED, align: 'right' },
      { text: 'ITBMS %', width: widths[3], size: 8, color: MUTED, align: 'right' },
      { text: 'ITBMS', width: widths[4], size: 8, color: MUTED, align: 'right' },
      { text: 'TOTAL', width: widths[5], size: 8, color: MUTED, align: 'right' },
    ],
    { ruleColor: LINE_STRONG, padY: 3 },
  );

  const sorted = [...items].sort((a, b) => a.sort_order - b.sort_order);
  for (const it of sorted) {
    drawColumns(writer, [
      { text: num(Number(it.quantity)), width: widths[0] },
      { text: it.description, width: widths[1] },
      { text: formatPdfAmount(Number(it.unit_price), currency), width: widths[2], align: 'right' },
      { text: `${num(Number(it.tax_rate))}%`, width: widths[3], align: 'right' },
      { text: formatPdfAmount(Number(it.tax_amount), currency), width: widths[4], align: 'right' },
      { text: formatPdfAmount(Number(it.line_total), currency), width: widths[5], align: 'right', bold: true },
    ]);
  }

  writer.gap(12);
  const labelW = 360;
  const valueW = writer.contentWidth - labelW;
  const totals: [string, string, boolean][] = [
    ['Subtotal', formatPdfAmount(Number(quote.subtotal), currency), false],
    ['ITBMS', formatPdfAmount(Number(quote.tax_amount), currency), false],
    ['Total', formatPdfAmount(Number(quote.total), currency), true],
  ];
  for (const [label, value, strong] of totals) {
    if (strong) writer.hLine(INK, 1);
    writer.ensure(16);
    const y = writer.y - 11;
    writer.page.drawText(label, {
      x: MARGIN + labelW,
      y,
      size: strong ? 12 : 10,
      font: strong ? writer.bold : writer.font,
      color: MUTED,
    });
    const shown = pdfSafe(value);
    const font = strong ? writer.bold : writer.font;
    const size = strong ? 12 : 10;
    writer.page.drawText(shown, {
      x: MARGIN + labelW + valueW - font.widthOfTextAtSize(shown, size),
      y,
      size,
      font,
      color: INK,
    });
    writer.y -= strong ? 20 : 16;
  }

  const notes: string[] = [];
  if (quote.bank_name || quote.bank_account_number) {
    notes.push(`Cuenta bancaria: ${[quote.bank_name, quote.bank_account_number].filter(Boolean).join(' - ')}`);
  }
  if (quote.yappy_id?.trim()) notes.push(`Yappy: ${quote.yappy_id.trim()}`);
  if (quote.footer_notes?.trim()) notes.push(quote.footer_notes.trim());
  if (notes.length) {
    writer.gap(6);
    writer.hLine(LINE_STRONG, 0.6);
    for (const line of notes) writer.text(line, { size: 9, color: MUTED });
  }

  return writer.bytes();
}
