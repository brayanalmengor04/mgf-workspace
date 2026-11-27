const currencyLabels: Record<string, string> = {
  PAB: 'Balboa (PAB)',
  USD: 'Dólar (USD)',
  EUR: 'Euro (EUR)',
};

export const QUOTE_CURRENCIES = [
  { value: 'PAB', label: 'Balboa (PAB)' },
  { value: 'USD', label: 'Dólar (USD)' },
  { value: 'EUR', label: 'Euro (EUR)' },
  { value: 'CRC', label: 'Colón (CRC)' },
  { value: 'COP', label: 'Peso colombiano (COP)' },
  { value: 'MXN', label: 'Peso mexicano (MXN)' },
] as const;

export const QUOTE_PDF_LAYOUTS = [
  { value: 'classic', label: 'Clásico', hint: 'Encabezado con acento de color y bloques De/Para.' },
  { value: 'modern', label: 'Moderno', hint: 'Barra superior con logo y datos de la cotización.' },
  { value: 'minimal', label: 'Minimalista', hint: 'Diseño limpio en blanco y negro.' },
  { value: 'professional', label: 'Profesional', hint: 'Encabezado corporativo con secciones definidas.' },
  { value: 'compact', label: 'Compacto', hint: 'Formato denso, ideal para muchos ítems.' },
  { value: 'elegant', label: 'Elegante', hint: 'Tipografía refinada con bordes dobles.' },
] as const;

const pdfLayoutLabels: Record<string, string> = Object.fromEntries(QUOTE_PDF_LAYOUTS.map((l) => [l.value, l.label]));

export function quoteCurrencyLabel(code: string): string {
  return currencyLabels[code.toUpperCase()] ?? code;
}

export function quotePdfLayoutLabel(layout: string | null | undefined): string {
  if (!layout) return 'Clásico';
  return pdfLayoutLabels[layout.toLowerCase()] ?? layout;
}