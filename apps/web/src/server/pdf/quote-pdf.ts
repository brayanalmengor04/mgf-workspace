import type { Database } from '../../../../../types/supabase-database.types';
import { formatPdfAmount } from './currency';
import { INK, LINE_STRONG, MARGIN, MUTED, PdfWriter, drawColumns, parseColor, pdfSafe } from './pdf-layout';
import { drawPdfBrandHeader, drawTableHeader, drawTotalsCard } from './pdf-visual';

type Quote = Database['public']['Tables']['quotes']['Row'];
type Item = Database['public']['Tables']['quote_items']['Row'];

const ROW_STRIPE = parseColor('#f8fafc');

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

  await drawPdfBrandHeader(writer, primary, {
    docLabel: 'COTIZACION',
    docNumber: quote.quote_number,
    dateLabel: `Fecha ${fmtDate(quoteDate)}`,
    issuerLine: quote.issuer_name,
  });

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
  const boxH = 26 + rows * 12;
  writer.ensure(boxH + 10);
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
      borderWidth: 0.8,
      color: parseColor('#fafbff'),
    });
    writer.page.drawRectangle({
      x,
      y: top - 18,
      width: boxW,
      height: 18,
      color: primary,
    });
    writer.page.drawText(title, {
      x: x + 8,
      y: top - 14,
      size: 8,
      font: writer.bold,
      color: parseColor('#ffffff'),
    });
    body.forEach((line, i) => {
      writer.page.drawText(pdfSafe(line), {
        x: x + 8,
        y: top - 34 - i * 12,
        size: 9,
        font: i === 0 ? writer.bold : writer.font,
        color: INK,
      });
    });
  }
  writer.y = top - boxH - 16;

  const widths = [40, 228, 70, 52, 68, 70];
  drawTableHeader(
    writer,
    [
      { text: 'CANT.', width: widths[0] },
      { text: 'DESCRIPCION', width: widths[1] },
      { text: 'P. UNIT.', width: widths[2], align: 'right' },
      { text: 'ITBMS %', width: widths[3], align: 'right' },
      { text: 'ITBMS', width: widths[4], align: 'right' },
      { text: 'TOTAL', width: widths[5], align: 'right' },
    ],
    primary,
  );

  const sorted = [...items].sort((a, b) => a.sort_order - b.sort_order);
  sorted.forEach((it, index) => {
    drawColumns(
      writer,
      [
        { text: num(Number(it.quantity)), width: widths[0] },
        { text: it.description, width: widths[1] },
        { text: formatPdfAmount(Number(it.unit_price), currency), width: widths[2], align: 'right' },
        { text: `${num(Number(it.tax_rate))}%`, width: widths[3], align: 'right' },
        { text: formatPdfAmount(Number(it.tax_amount), currency), width: widths[4], align: 'right' },
        { text: formatPdfAmount(Number(it.line_total), currency), width: widths[5], align: 'right', bold: true },
      ],
      { rowFill: index % 2 === 1 ? ROW_STRIPE : undefined, ruleColor: LINE_STRONG },
    );
  });

  writer.gap(10);
  drawTotalsCard(writer, primary, [
    { label: 'Subtotal', value: formatPdfAmount(Number(quote.subtotal), currency) },
    { label: 'ITBMS', value: formatPdfAmount(Number(quote.tax_amount), currency) },
    { label: 'Total', value: formatPdfAmount(Number(quote.total), currency), strong: true },
  ]);

  const notes: string[] = [];
  if (quote.bank_name || quote.bank_account_number) {
    notes.push(`Cuenta: ${[quote.bank_name, quote.bank_account_number].filter(Boolean).join(' - ')}`);
  }
  if (quote.yappy_id?.trim()) notes.push(`Yappy: ${quote.yappy_id.trim()}`);
  if (quote.footer_notes?.trim()) notes.push(quote.footer_notes.trim());
  if (notes.length) {
    writer.gap(4);
    writer.hLine(LINE_STRONG, 0.6);
    for (const line of notes) writer.text(line, { size: 9, color: MUTED });
  }

  writer.gap(10);
  writer.text('Documento generado con QUOTIX', { size: 8, color: MUTED, align: 'right' });

  return writer.bytes();
}