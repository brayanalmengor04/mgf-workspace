import { getSession } from './auth';

async function downloadPdf(apiPath: string, fallbackName: string) {
  const session = await getSession();
  if (!session?.access_token) {
    alert('Sesión expirada. Vuelve a iniciar sesión.');
    return;
  }

  const res = await fetch(apiPath, {
    headers: { Authorization: `Bearer ${session.access_token}` },
  });

  if (!res.ok) {
    alert('No se pudo generar el PDF');
    return;
  }

  const type = res.headers.get('Content-Type') ?? '';
  if (type.includes('application/pdf')) {
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const opened = window.open(url, '_blank', 'noopener');
    if (!opened) {
      const a = document.createElement('a');
      a.href = url;
      a.download = fallbackName;
      a.click();
    }
    setTimeout(() => URL.revokeObjectURL(url), 120_000);
    return;
  }

  const html = await res.text();
  const w = window.open('', '_blank');
  if (w) {
    w.document.write(html);
    w.document.close();
  }
}

export function openBudgetPdf(id: number) {
  return downloadPdf(`/api/budgets/${id}/pdf`, `presupuesto-${id}.pdf`);
}

export function openQuotePdf(id: number) {
  return downloadPdf(`/api/quotes/${id}/pdf`, `cotizacion-${id}.pdf`);
}