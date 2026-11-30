export function formatMoney(value: number, currency = 'USD'): string {
  try {
    return new Intl.NumberFormat('es-PA', { style: 'currency', currency, maximumFractionDigits: 2 }).format(value);
  } catch {
    return `${currency} ${value.toFixed(2)}`;
  }
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return new Intl.DateTimeFormat('es-PA', { dateStyle: 'medium' }).format(d);
}

export const statusLabels: Record<string, string> = {
  draft: 'Iniciado',
  issued: 'Emitido',
  paid: 'Pagado',
  archived: 'Archivado',
  sent: 'Enviado',
  accepted: 'Aceptado',
  rejected: 'Rechazado',
};