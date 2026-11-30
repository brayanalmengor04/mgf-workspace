export function pdfResponse(pdf: Uint8Array, filename: string, disposition: 'inline' | 'attachment'): Response {
  const safeName = filename.replace(/["\r\n]/g, '');
  const body = Uint8Array.from(pdf);
  return new Response(body, {
    status: 200,
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `${disposition}; filename="${safeName}"`,
      'Cache-Control': 'private, no-store',
    },
  });
}

export function pdfError(message: string, status = 500): Response {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}
