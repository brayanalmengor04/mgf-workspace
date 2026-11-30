import type { Database } from '../../../../../types/supabase-database.types';
import { buildBudgetPdfPayload } from './budget-payload';
import { loadBrandPngBytes, pdfBrandingViewData } from './pdf-branding';
import {
  DIM,
  INK,
  LINE_STRONG,
  MARGIN,
  MUTED,
  OK,
  BAD,
  PdfWriter,
  drawColumns,
  parseColor,
  pdfSafe,
} from './pdf-layout';

type Plan = Database['public']['Tables']['budget_plans']['Row'];
type Item = Database['public']['Tables']['budget_plan_items']['Row'];

function fmtDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('es-PA', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function num(n: number, digits = 2): string {
  return new Intl.NumberFormat('es-PA', { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(n);
}

export async function renderBudgetPdf(plan: Plan, items: Item[]): Promise<Uint8Array> {
  const primary = parseColor(plan.primary_color || '#465fff');
  const payload = buildBudgetPdfPayload(plan, items);
  const branding = pdfBrandingViewData('budget');
  const sym = payload.currency_symbol;
  const writer = await PdfWriter.create(`${payload.title} — ${payload.budget_number}`);

  const logoSize = 40;
  const pngBytes = loadBrandPngBytes();
  if (pngBytes) {
    writer.ensure(logoSize + 12);
    const top = writer.y;
    const img = await writer.doc.embedPng(pngBytes);
    writer.page.drawImage(img, { x: MARGIN, y: top - logoSize, width: logoSize, height: logoSize });
    writer.page.drawText(pdfSafe(branding.appBrandPrimary.toUpperCase()), {
      x: MARGIN + logoSize + 10,
      y: top - 18,
      size: 14,
      font: writer.bold,
      color: parseColor('#1e3347'),
    });
    writer.y = top - logoSize - 10;
  } else {
    writer.text(branding.appBrandPrimary.toUpperCase(), { size: 14, bold: true, color: parseColor('#1e3347') });
    writer.gap(2);
  }
  writer.text(payload.title, { size: 20, bold: true, color: primary });
  if (payload.subtitle?.trim()) {
    writer.text(payload.subtitle.trim(), { size: 11, color: MUTED });
  }
  writer.text(`${payload.period_label} · ${payload.budget_number} · ${fmtDate(payload.issued_at)}`, {
    size: 9,
    color: DIM,
  });
  writer.gap(4);
  writer.hLine(primary, 1.5);

  const boxH = payload.income_notes?.trim() ? 78 : 64;
  writer.ensure(boxH + 6);
  const boxTop = writer.y;
  writer.page.drawRectangle({
    x: MARGIN,
    y: boxTop - boxH,
    width: writer.contentWidth,
    height: boxH,
    borderColor: LINE_STRONG,
    borderWidth: 1,
  });
  writer.page.drawRectangle({
    x: MARGIN,
    y: boxTop - boxH,
    width: 4,
    height: boxH,
    color: primary,
  });
  writer.page.drawText('SALARIO NETO (RECIBIDO)', {
    x: MARGIN + 16,
    y: boxTop - 22,
    size: 8,
    font: writer.bold,
    color: MUTED,
  });
  writer.page.drawText(pdfSafe(`${sym}${num(payload.net_income)}`), {
    x: MARGIN + 16,
    y: boxTop - 48,
    size: 22,
    font: writer.bold,
    color: INK,
  });
  if (payload.income_notes?.trim()) {
    writer.page.drawText(pdfSafe(payload.income_notes.trim()).slice(0, 110), {
      x: MARGIN + 16,
      y: boxTop - 66,
      size: 9,
      font: writer.font,
      color: MUTED,
    });
  }
  writer.y = boxTop - boxH - 16;

  const cols = [228, 150, 90, 60];
  drawColumns(
    writer,
    [
      { text: 'CONCEPTO', width: cols[0], size: 8, color: MUTED },
      { text: 'NOTAS', width: cols[1], size: 8, color: MUTED },
      { text: 'MONTO', width: cols[2], size: 8, color: MUTED, align: 'right' },
      { text: 'PORCENTAJE', width: cols[3], size: 8, color: MUTED, align: 'right' },
    ],
    { ruleColor: LINE_STRONG, padY: 3 },
  );

  for (const section of payload.sections) {
    writer.gap(8);
    writer.text(`${section.letter}. ${section.label.toUpperCase()}`, { size: 10, bold: true, color: primary });
    writer.gap(2);
    for (const item of section.items) {
      const paid = item.is_paid
        ? `PAGADO${item.paid_at ? ` ${fmtDate(item.paid_at)}` : ''}`
        : undefined;
      drawColumns(writer, [
        { text: item.concept, width: cols[0], bold: true, extra: paid, extraColor: OK },
        { text: item.notes?.trim() ? item.notes : '-', width: cols[1], color: MUTED },
        { text: `-${sym}${num(item.amount)}`, width: cols[2], align: 'right', bold: true },
        { text: `${num(item.percentage, 1)}%`, width: cols[3], align: 'right', color: MUTED },
      ]);
    }
    if (section.items.length > 1) {
      drawColumns(
        writer,
        [
          { text: `Subtotal ${section.label}`, width: cols[0] + cols[1], bold: true },
          { text: `-${sym}${num(section.subtotal)}`, width: cols[2], align: 'right', bold: true },
          { text: `${num(section.percentage, 1)}%`, width: cols[3], align: 'right', bold: true, color: MUTED },
        ],
        { rule: false },
      );
    }
  }

  if (payload.is_paid) {
    writer.gap(14);
    writer.ensure(28);
    const label = 'PAGADO';
    const size = 14;
    const w = writer.bold.widthOfTextAtSize(label, size);
    const x = MARGIN + (writer.contentWidth - w) / 2 - 8;
    writer.page.drawRectangle({
      x,
      y: writer.y - 24,
      width: w + 16,
      height: 26,
      borderColor: OK,
      borderWidth: 1.5,
    });
    writer.page.drawText(label, {
      x: x + 8,
      y: writer.y - 18,
      size,
      font: writer.bold,
      color: OK,
    });
    writer.y -= 36;
  }

  writer.gap(10);
  writer.hLine(primary, 1.5);
  const remaining = payload.totals.remaining_balance;
  const remainingLabel = remaining >= 0 ? 'Disponible libre' : 'Excedido del presupuesto';
  drawColumns(
    writer,
    [
      { text: 'Total asignado', width: writer.contentWidth - 210, color: MUTED },
      {
        text: `-${sym}${num(payload.totals.total_allocated)} (${num(payload.totals.allocation_rate, 1)}%)`,
        width: 210,
        align: 'right',
        bold: true,
      },
    ],
    { rule: false },
  );
  drawColumns(
    writer,
    [
      { text: remainingLabel, width: writer.contentWidth - 140, color: MUTED, size: 11 },
      {
        text: `${sym}${num(Math.abs(remaining))}`,
        width: 140,
        align: 'right',
        bold: true,
        size: 13,
        color: remaining >= 0 ? OK : BAD,
      },
    ],
    { rule: false },
  );

  if (payload.footer_notes?.trim()) {
    writer.gap(8);
    writer.hLine(LINE_STRONG, 0.6);
    writer.text(payload.footer_notes.trim(), { size: 9, color: MUTED });
  }

  writer.gap(16);
  writer.hLine(LINE_STRONG, 0.6);
  writer.text(`${branding.pdfDocumentLabel} generado en ${branding.appUrlDisplay}`, {
    size: 8,
    color: MUTED,
    align: 'left',
  });
  writer.text(`Desarrollado por ${branding.developerName} · github.com/brayanalmengor04`, {
    size: 8,
    color: MUTED,
  });
  writer.text(payload.budget_number, { size: 8, color: DIM, align: 'right' });

  return writer.bytes();
}
