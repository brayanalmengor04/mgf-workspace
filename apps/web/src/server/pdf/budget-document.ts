import type { Database } from '../../../../../types/supabase-database.types';
import { buildBudgetPdfPayload, type BudgetPdfPayload } from './budget-payload';
import { pdfBrandingViewData, renderPdfFooter, renderPdfHeaderBrand } from './pdf-branding';

type Plan = Database['public']['Tables']['budget_plans']['Row'];
type Item = Database['public']['Tables']['budget_plan_items']['Row'];

export function renderBudgetHtml(plan: Plan, items: Item[]): string {
  const primaryColor = plan.primary_color || '#465fff';
  const payload = buildBudgetPdfPayload(plan, items);
  const branding = pdfBrandingViewData('budget');
  return renderBudgetClassicHtml(payload, primaryColor, branding);
}

function fmtDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('es-PA', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function num(n: number, digits = 2): string {
  return new Intl.NumberFormat('es-PA', { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(n);
}

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function renderBody(payload: BudgetPdfPayload): string {
  const sym = payload.currency_symbol;
  let rows = '';
  for (const section of payload.sections) {
    rows += `<tr><td colspan="4" class="section-heading"><div class="section-title">${esc(section.letter)}. ${esc(section.label.toUpperCase())}</div></td></tr>`;
    for (const item of section.items) {
      const paidBadge = item.is_paid
        ? `<div style="margin-top: 2px;"><span style="font-size: 8px; font-weight: bold; color: #16a34a; border: 1px solid #16a34a; padding: 1px 4px; border-radius: 3px;">PAGADO</span>${
            item.paid_at ? `<span style="font-size: 8px; color: #64748b; margin-left: 4px;">${fmtDate(item.paid_at)}</span>` : ''
          }</div>`
        : '';
      rows += `<tr>
        <td><span class="concept">${esc(item.concept)}</span>${paidBadge}</td>
        <td><span class="notes">${esc(item.notes?.trim() ? item.notes : '—')}</span></td>
        <td class="col-amount amount">-${sym}${num(item.amount)}</td>
        <td class="col-pct pct">${num(item.percentage, 1)}%</td>
      </tr>`;
    }
    if (section.items.length > 1) {
      rows += `<tr class="section-subtotal">
        <td colspan="2">Subtotal ${esc(section.label)}</td>
        <td class="col-amount amount">-${sym}${num(section.subtotal)}</td>
        <td class="col-pct pct">${num(section.percentage, 1)}%</td>
      </tr>`;
    }
  }

  const paidStamp = payload.is_paid
    ? `<div style="text-align: center; margin: 20px 0;">
        <span style="display: inline-block; padding: 10px 20px; font-size: 20px; font-weight: bold; color: #16a34a; border: 3px solid #16a34a; border-radius: 8px; text-transform: uppercase; letter-spacing: 0.1em; transform: rotate(-5deg);">PAGADO</span>
      </div>`
    : '';

  const remaining = payload.totals.remaining_balance;
  const remainingLabel = remaining >= 0 ? 'Disponible libre' : 'Excedido del presupuesto';
  const remainingClass = remaining >= 0 ? 'positive' : 'negative';

  return `
<table class="items">
  <thead>
    <tr>
      <th>Concepto</th>
      <th>Notas</th>
      <th class="col-amount">Monto</th>
      <th class="col-pct">Porcentaje</th>
    </tr>
  </thead>
  <tbody>${rows}</tbody>
</table>
${paidStamp}
<div class="summary">
  <table class="summary-table">
    <tr>
      <td class="label">Total asignado</td>
      <td class="value">-${sym}${num(payload.totals.total_allocated)} (${num(payload.totals.allocation_rate, 1)}%)</td>
    </tr>
    <tr class="remaining ${remainingClass}">
      <td class="label">${remainingLabel}</td>
      <td class="value">${sym}${num(Math.abs(remaining))}</td>
    </tr>
  </table>
</div>
${payload.footer_notes ? `<div class="footer">${esc(payload.footer_notes)}</div>` : ''}
<div class="doc-id">${esc(payload.budget_number)}</div>`;
}

function renderBudgetClassicHtml(
  payload: BudgetPdfPayload,
  primaryColor: string,
  branding: ReturnType<typeof pdfBrandingViewData>,
): string {
  const sym = payload.currency_symbol;
  const subtitle = payload.subtitle?.trim()
    ? `<p class="subtitle">${esc(payload.subtitle)}</p>`
    : '';
  const incomeNotes = payload.income_notes?.trim()
    ? `<div class="income-notes">${esc(payload.income_notes)}</div>`
    : '';

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <title>${esc(payload.title)} — ${esc(payload.budget_number)}</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: system-ui, "Segoe UI", sans-serif; font-size: 11px; color: #1a1a1a; margin: 0; padding: 32px 36px; line-height: 1.45; }
    .header { margin-bottom: 28px; border-bottom: 2px solid ${esc(primaryColor)}; padding-bottom: 12px; }
    .title { font-size: 26px; font-weight: bold; color: ${esc(primaryColor)}; margin: 0 0 6px; }
    .subtitle { font-size: 13px; color: #64748b; margin: 0; }
    .meta { margin-top: 10px; font-size: 10px; color: #94a3b8; }
    .income-card { border: 1px solid #cbd5e1; border-radius: 6px; padding: 18px 20px; margin-bottom: 28px; background: #fff; border-left: 4px solid ${esc(primaryColor)}; }
    .income-label { font-size: 10px; text-transform: uppercase; letter-spacing: 0.08em; color: #64748b; margin-bottom: 8px; }
    .income-amount { font-size: 32px; font-weight: bold; color: #0f172a; margin: 0; }
    .income-notes { font-size: 11px; color: #64748b; margin-top: 8px; }
    .section-title { font-size: 11px; font-weight: bold; text-transform: uppercase; color: ${esc(primaryColor)}; margin: 0; letter-spacing: 0.04em; }
    .section-heading td { padding-top: 16px; padding-bottom: 4px; border-bottom: none; }
    table.items { width: 100%; border-collapse: collapse; }
    table.items th { font-size: 9px; text-transform: uppercase; letter-spacing: 0.06em; color: #64748b; font-weight: normal; text-align: left; padding: 6px 8px; border-bottom: 1px solid #e2e8f0; }
    table.items td { padding: 10px 8px; border-bottom: 1px solid #f1f5f9; vertical-align: top; }
    table.items th.col-amount, table.items th.col-pct, table.items td.col-amount, table.items td.col-pct { text-align: right; width: 90px; }
    .concept { font-weight: 600; color: #0f172a; }
    .notes { color: #64748b; font-size: 10px; }
    .amount { font-weight: bold; color: #0f172a; }
    .pct { color: #64748b; }
    .section-subtotal td { border-top: 1px solid #cbd5e1; border-bottom: none; font-weight: bold; padding-top: 8px; }
    .summary { margin-top: 32px; border-top: 2px solid ${esc(primaryColor)}; padding-top: 16px; }
    .summary-table { width: 100%; }
    .summary-table td { padding: 5px 0; }
    .summary-table .label { color: #64748b; }
    .summary-table .value { text-align: right; font-weight: bold; }
    .summary-table .remaining .value { font-size: 16px; }
    .summary-table .remaining.positive .value { color: #059669; }
    .summary-table .remaining.negative .value { color: #dc2626; }
    .footer { margin-top: 28px; padding-top: 14px; border-top: 1px solid #e2e8f0; font-size: 10px; color: #64748b; }
    .doc-id { margin-top: 20px; font-size: 9px; color: #94a3b8; text-align: right; }
  </style>
</head>
<body>
  <div class="header">
    ${renderPdfHeaderBrand(branding)}
    <h1 class="title">${esc(payload.title)}</h1>
    ${subtitle}
    <div class="meta">${esc(payload.period_label)} · ${esc(payload.budget_number)} · ${fmtDate(payload.issued_at)}</div>
  </div>
  <div class="income-card">
    <div class="income-label">Salario neto (recibido)</div>
    <div class="income-amount">${sym}${num(payload.net_income)}</div>
    ${incomeNotes}
  </div>
  ${renderBody(payload)}
  ${renderPdfFooter(branding)}
</body>
</html>`;
}