import { getSession } from './auth';

export type PdfMode = 'view' | 'download';

function filenameFrom(res: Response, fallback: string): string {
  const cd = res.headers.get('Content-Disposition') ?? '';
  const match = /filename="([^"]+)"/.exec(cd);
  const name = match?.[1]?.trim();
  return name && name.toLowerCase().endsWith('.pdf') ? name : fallback;
}

async function openDocumentPdf(apiPath: string, fallbackName: string, mode: PdfMode) {
  const session = await getSession();
  if (!session?.access_token) {
    alert('Sesión expirada. Vuelve a iniciar sesión.');
    return;
  }

  const path = `${apiPath}${apiPath.includes('?') ? '&' : '?'}disposition=${mode === 'view' ? 'inline' : 'attachment'}`;
  const res = await fetch(path, {
    headers: { Authorization: `Bearer ${session.access_token}` },
  });

  const bytes = await res.arrayBuffer();
  const head = new TextDecoder().decode(bytes.slice(0, 5));
  if (!res.ok || !head.startsWith('%PDF')) {
    alert('No se pudo generar el PDF. Intenta de nuevo.');
    return;
  }

  const blob = new Blob([bytes], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const filename = filenameFrom(res, fallbackName);

  if (mode === 'download') {
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.rel = 'noopener';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    return;
  }

  const opened = window.open(url, '_blank', 'noopener,noreferrer');
  if (!opened) {
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
  }
  setTimeout(() => URL.revokeObjectURL(url), 180_000);
}

export function viewBudgetPdf(id: number) {
  return openDocumentPdf(`/api/budgets/${id}/pdf`, `presupuesto-${id}.pdf`, 'view');
}

export function downloadBudgetPdf(id: number) {
  return openDocumentPdf(`/api/budgets/${id}/pdf`, `presupuesto-${id}.pdf`, 'download');
}

export function viewQuotePdf(id: number) {
  return openDocumentPdf(`/api/quotes/${id}/pdf`, `cotizacion-${id}.pdf`, 'view');
}

export function downloadQuotePdf(id: number) {
  return openDocumentPdf(`/api/quotes/${id}/pdf`, `cotizacion-${id}.pdf`, 'download');
}
