import {
  MARGIN,
  MUTED,
  PAGE_W,
  PdfWriter,
  parseColor,
  pdfSafe,
  type PdfColumn,
  type RGB,
  rgb,
} from './pdf-layout';
import { loadBrandPngBytes, pdfBrandingViewData } from './pdf-branding';

const INK_SLATE = parseColor('#0f172a');
const FILL_BAND = parseColor('#f4f6ff');
export async function drawPdfBrandHeader(
  writer: PdfWriter,
  primary: RGB,
  meta: {
    docLabel: string;
    docNumber: string;
    dateLabel: string;
    issuerLine?: string;
  },
): Promise<void> {
  const bandH = 62;
  writer.ensure(bandH + 14);
  const top = writer.y;
  const w = writer.contentWidth;

  writer.page.drawRectangle({
    x: MARGIN,
    y: top - bandH,
    width: w,
    height: bandH,
    color: FILL_BAND,
    borderColor: primary,
    borderWidth: 1.2,
  });
  writer.page.drawRectangle({
    x: MARGIN,
    y: top - bandH,
    width: 5,
    height: bandH,
    color: primary,
  });

  const logo = 44;
  const pngBytes = loadBrandPngBytes();
  const textX = MARGIN + 14 + (pngBytes ? logo + 10 : 0);
  if (pngBytes) {
    const img = await writer.doc.embedPng(pngBytes);
    writer.page.drawImage(img, {
      x: MARGIN + 12,
      y: top - bandH + 9,
      width: logo,
      height: logo,
    });
  }

  const brand = pdfBrandingViewData();
  writer.page.drawText(pdfSafe(brand.appBrandPrimary.toUpperCase()), {
    x: textX,
    y: top - 26,
    size: 11,
    font: writer.bold,
    color: INK_SLATE,
  });
  if (meta.issuerLine) {
    writer.page.drawText(pdfSafe(meta.issuerLine).slice(0, 48), {
      x: textX,
      y: top - 40,
      size: 8,
      font: writer.font,
      color: MUTED,
    });
  }

  const rightX = MARGIN + w - 8;
  const label = pdfSafe(meta.docLabel);
  const lw = writer.bold.widthOfTextAtSize(label, 16);
  writer.page.drawText(label, {
    x: rightX - lw,
    y: top - 26,
    size: 16,
    font: writer.bold,
    color: primary,
  });
  const num = pdfSafe(meta.docNumber);
  const nw = writer.bold.widthOfTextAtSize(num, 10);
  writer.page.drawText(num, {
    x: rightX - nw,
    y: top - 40,
    size: 10,
    font: writer.bold,
    color: INK_SLATE,
  });
  const date = pdfSafe(meta.dateLabel);
  const dw = writer.font.widthOfTextAtSize(date, 9);
  writer.page.drawText(date, {
    x: rightX - dw,
    y: top - 52,
    size: 9,
    font: writer.font,
    color: MUTED,
  });

  writer.y = top - bandH - 16;
}

export function drawRowBand(writer: PdfWriter, height: number, color: RGB = FILL_ROW) {
  writer.page.drawRectangle({
    x: MARGIN,
    y: writer.y - height,
    width: writer.contentWidth,
    height,
    color,
  });
}

export function drawTotalsCard(writer: PdfWriter, primary: RGB, lines: { label: string; value: string; strong?: boolean }[]) {
  const cardW = 220;
  const x = PAGE_W - MARGIN - cardW;
  let h = 12;
  for (const line of lines) h += line.strong ? 22 : 16;
  writer.ensure(h + 4);
  const top = writer.y;
  writer.page.drawRectangle({
    x,
    y: top - h,
    width: cardW,
    height: h,
    color: FILL_BAND,
    borderColor: primary,
    borderWidth: 1,
  });
  let y = top - 14;
  for (const line of lines) {
    const font = line.strong ? writer.bold : writer.font;
    const size = line.strong ? 12 : 10;
    writer.page.drawText(pdfSafe(line.label), { x: x + 10, y, size, font, color: MUTED });
    const val = pdfSafe(line.value);
    const vw = font.widthOfTextAtSize(val, size);
    writer.page.drawText(val, {
      x: x + cardW - 10 - vw,
      y,
      size,
      font,
      color: line.strong ? INK_SLATE : INK_SLATE,
    });
    y -= line.strong ? 22 : 16;
  }
  writer.y = top - h - 8;
}

export function drawTableHeader(writer: PdfWriter, cols: PdfColumn[], primary: RGB) {
  const padY = 6;
  const size = 8;
  const rowH = 20;
  writer.ensure(rowH + 2);
  const top = writer.y;
  writer.page.drawRectangle({
    x: MARGIN,
    y: top - rowH,
    width: writer.contentWidth,
    height: rowH,
    color: primary,
  });
  let x = MARGIN;
  const white = rgb(1, 1, 1);
  for (const col of cols) {
    const text = pdfSafe(col.text);
    const font = writer.bold;
    const tw = font.widthOfTextAtSize(text, size);
    const tx = col.align === 'right' ? x + col.width - 4 - tw : x + 4;
    writer.page.drawText(text, { x: tx, y: top - padY - size, size, font, color: white });
    x += col.width;
  }
  writer.y = top - rowH - 2;
}
