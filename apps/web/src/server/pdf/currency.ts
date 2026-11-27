const symbols: Record<string, string> = {
  PAB: 'B:/',
  USD: '$',
  EUR: '€',
  CRC: '₡',
  COP: '$',
  MXN: '$',
  GTQ: 'Q',
  NIO: 'C$',
  HNL: 'L',
  DOP: 'RD$',
};

export function currencySymbol(code: string): string {
  return symbols[code.toUpperCase()] ?? code;
}

export function formatPdfAmount(n: number, currency: string): string {
  const sym = currencySymbol(currency);
  const formatted = new Intl.NumberFormat('es-PA', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n);
  return `${sym}${formatted}`;
}