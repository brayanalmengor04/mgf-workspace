import type { Browser } from 'playwright';

let browserInstance: Browser | null = null;

async function getBrowser(): Promise<Browser> {
  if (browserInstance?.isConnected()) return browserInstance;
  const { chromium } = await import('playwright');
  browserInstance = await chromium.launch({
    headless: true,
    args: ['--font-render-hinting=none'],
  });
  return browserInstance;
}

export async function htmlToPdfBuffer(html: string): Promise<Uint8Array> {
  const browser = await getBrowser();
  const page = await browser.newPage();
  try {
    await page.setContent(html, { waitUntil: 'networkidle' });
    const pdf = await page.pdf({
      format: 'Letter',
      printBackground: true,
      margin: { top: '12mm', right: '12mm', bottom: '16mm', left: '12mm' },
    });
    return pdf;
  } finally {
    await page.close();
  }
}

export function pdfResponse(pdf: Uint8Array, filename: string): Response {
  return new Response(pdf, {
    status: 200,
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="${filename.replace(/"/g, '')}"`,
      'Cache-Control': 'private, no-store',
    },
  });
}