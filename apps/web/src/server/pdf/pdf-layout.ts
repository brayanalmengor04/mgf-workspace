import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage, type RGB } from 'pdf-lib';

export { rgb };

export const PAGE_W = 612;
export const PAGE_H = 792;
export const MARGIN = 42;

export const INK = rgb(0.1, 0.1, 0.1);
export const MUTED = rgb(0.39, 0.45, 0.55);
export const DIM = rgb(0.58, 0.64, 0.72);
export const LINE = rgb(0.89, 0.91, 0.94);
export const LINE_STRONG = rgb(0.8, 0.84, 0.88);
export const OK = rgb(0.02, 0.59, 0.41);
export const BAD = rgb(0.86, 0.15, 0.15);

export function pdfSafe(input: string): string {
  let out = '';
  for (const ch of input) {
    const c = ch.codePointAt(0) ?? 0;
    if (c === 0x20ac || (c >= 0x20 && c <= 0x7e) || (c >= 0xa1 && c <= 0xff)) out += ch;
    else if (c === 0x20a1) out += 'C';
  }
  return out;
}

export function parseColor(hex: string | null | undefined): RGB {
  const raw = (hex ?? '').trim().replace('#', '');
  const full = raw.length === 3 ? raw.split('').map((c) => c + c).join('') : raw;
  const n = Number.parseInt(full, 16);
  if (!Number.isFinite(n) || full.length !== 6) return rgb(0.275, 0.373, 1);
  return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
}

export function wrapText(font: PDFFont, text: string, size: number, maxWidth: number): string[] {
  const clean = pdfSafe(text).replace(/\s+/g, ' ').trim();
  if (!clean) return [''];
  const words = clean.split(' ');
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(next, size) <= maxWidth) {
      current = next;
      continue;
    }
    if (current) lines.push(current);
    if (font.widthOfTextAtSize(word, size) <= maxWidth) {
      current = word;
      continue;
    }
    let chunk = '';
    for (const ch of word) {
      const trial = chunk + ch;
      if (font.widthOfTextAtSize(trial, size) <= maxWidth) chunk = trial;
      else {
        if (chunk) lines.push(chunk);
        chunk = ch;
      }
    }
    current = chunk;
  }
  if (current) lines.push(current);
  return lines.length ? lines : [''];
}

export class PdfWriter {
  readonly contentWidth = PAGE_W - MARGIN * 2;
  page!: PDFPage;
  y = 0;

  private constructor(
    readonly doc: PDFDocument,
    readonly font: PDFFont,
    readonly bold: PDFFont,
  ) {}

  static async create(title: string): Promise<PdfWriter> {
    const doc = await PDFDocument.create();
    doc.setTitle(pdfSafe(title));
    doc.setCreator('QUOTIX');
    doc.setProducer('QUOTIX');
    const writer = new PdfWriter(
      doc,
      await doc.embedFont(StandardFonts.Helvetica),
      await doc.embedFont(StandardFonts.HelveticaBold),
    );
    writer.addPage();
    return writer;
  }

  addPage() {
    this.page = this.doc.addPage([PAGE_W, PAGE_H]);
    this.y = PAGE_H - MARGIN;
  }

  ensure(height: number) {
    if (this.y - height < MARGIN) this.addPage();
  }

  gap(n: number) {
    this.y -= n;
  }

  text(
    value: string,
    opts?: {
      size?: number;
      bold?: boolean;
      color?: RGB;
      x?: number;
      width?: number;
      align?: 'left' | 'right';
    },
  ) {
    const size = opts?.size ?? 10;
    const font = opts?.bold ? this.bold : this.font;
    const x0 = opts?.x ?? MARGIN;
    const width = opts?.width ?? this.contentWidth;
    const lines = wrapText(font, value, size, width);
    const lineH = size + 3;
    this.ensure(lines.length * lineH);
    for (const line of lines) {
      const w = font.widthOfTextAtSize(line, size);
      const x = opts?.align === 'right' ? x0 + width - w : x0;
      this.page.drawText(line, {
        x,
        y: this.y - size,
        size,
        font,
        color: opts?.color ?? INK,
      });
      this.y -= lineH;
    }
  }

  hLine(color: RGB = LINE, thickness = 1) {
    this.ensure(6);
    this.page.drawLine({
      start: { x: MARGIN, y: this.y },
      end: { x: PAGE_W - MARGIN, y: this.y },
      thickness,
      color,
    });
    this.y -= 8;
  }

  async bytes(): Promise<Uint8Array> {
    return this.doc.save();
  }
}

export type PdfColumn = {
  text: string;
  width: number;
  align?: 'left' | 'right';
  bold?: boolean;
  color?: RGB;
  size?: number;
  extra?: string;
  extraColor?: RGB;
};

export function drawColumns(
  writer: PdfWriter,
  cols: PdfColumn[],
  opts?: { rule?: boolean; padY?: number; ruleColor?: RGB; rowFill?: RGB },
) {
  const padY = opts?.padY ?? 5;
  const prepared = cols.map((col) => {
    const size = col.size ?? 9;
    const font = col.bold ? writer.bold : writer.font;
    return {
      ...col,
      size,
      font,
      lines: wrapText(font, col.text, size, Math.max(8, col.width - 8)),
    };
  });
  const lineH = 12;
  const textH = Math.max(
    ...prepared.map((col) => col.lines.length * lineH + (col.extra ? 11 : 0)),
  );
  const rowH = textH + padY * 2;
  writer.ensure(rowH + 1);
  const top = writer.y;
  if (opts?.rowFill) {
    writer.page.drawRectangle({
      x: MARGIN,
      y: top - rowH,
      width: writer.contentWidth,
      height: rowH,
      color: opts.rowFill,
    });
  }
  let x = MARGIN;
  for (const col of prepared) {
    let ty = top - padY - col.size;
    for (const line of col.lines) {
      const tw = col.font.widthOfTextAtSize(line, col.size);
      const tx = col.align === 'right' ? x + col.width - 4 - tw : x + 4;
      writer.page.drawText(line, {
        x: tx,
        y: ty,
        size: col.size,
        font: col.font,
        color: col.color ?? INK,
      });
      ty -= lineH;
    }
    if (col.extra) {
      writer.page.drawText(pdfSafe(col.extra), {
        x: x + 4,
        y: ty,
        size: 7,
        font: writer.bold,
        color: col.extraColor ?? OK,
      });
    }
    x += col.width;
  }
  writer.y = top - rowH;
  if (opts?.rule !== false) {
    writer.page.drawLine({
      start: { x: MARGIN, y: writer.y },
      end: { x: PAGE_W - MARGIN, y: writer.y },
      thickness: 0.4,
      color: opts?.ruleColor ?? LINE,
    });
  }
}
