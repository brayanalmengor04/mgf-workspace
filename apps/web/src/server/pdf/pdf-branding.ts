import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const GITHUB_ICON =
  'data:image/svg+xml;base64,' +
  Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="#24292f"><path fill-rule="evenodd" clip-rule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.531 1.032 1.531 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"/></svg>`,
  ).toString('base64');

function publicRoot(): string {
  const here = fileURLToPath(new URL('.', import.meta.url));
  return join(here, '..', '..', '..', 'public');
}

export function loadBrandPngBytes(): Uint8Array | null {
  const candidates = [
    'images/brand/quotix-icon-512.png',
    'images/brand/mgf-icon-512.png',
    'favicon-32x32.png',
    'apple-touch-icon.png',
  ];
  for (const relativePath of candidates) {
    const absolute = join(publicRoot(), relativePath.replace(/^\//, ''));
    if (existsSync(absolute)) return readFileSync(absolute);
  }
  return null;
}

function dataUriFromPublic(relativePath: string): string | null {
  const absolute = join(publicRoot(), relativePath.replace(/^\//, ''));
  if (!existsSync(absolute)) return null;
  const buf = readFileSync(absolute);
  const ext = absolute.split('.').pop()?.toLowerCase();
  const mime =
    ext === 'svg' ? 'image/svg+xml' : ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'application/octet-stream';
  return `data:${mime};base64,${buf.toString('base64')}`;
}

export function pdfBrandingViewData(documentType?: 'budget' | 'quote') {
  const env = import.meta.env ?? {};
  const brand = (env.PUBLIC_APP_BRAND as string | undefined) ?? 'QUOTIX';
  const segments = brand.trim().split(/\s+/);
  const appUrl = (env.PUBLIC_SITE_URL as string | undefined) ?? 'https://quotix.app';
  const displayHost = (() => {
    try {
      return new URL(appUrl).host || appUrl;
    } catch {
      return appUrl;
    }
  })();

  return {
    appBrand: brand,
    appBrandPrimary: segments[0] ?? brand,
    appBrandSecondary: segments[1] ?? null,
    appIconDataUri:
      dataUriFromPublic('images/brand/quotix-mark.svg') ?? dataUriFromPublic('images/brand/mgf-pdf-icon.svg'),
    appIconLightDataUri: dataUriFromPublic('images/brand/quotix-mark.svg') ?? dataUriFromPublic('images/brand/mgf-pdf-icon-light.svg'),
    appLogoDataUri:
      dataUriFromPublic('images/brand/quotix-logo.svg') ??
      dataUriFromPublic('images/brand/mgf-pdf-wordmark.svg') ??
      dataUriFromPublic('images/brand/mgf-logo.svg'),
    githubIconDataUri: GITHUB_ICON,
    developerName: 'Brayan Almengor',
    githubUrl: 'https://github.com/brayanalmengor04',
    pdfDocumentLabel: documentType === 'budget' ? 'Presupuesto' : documentType === 'quote' ? 'Cotización' : 'Documento',
    appUrl,
    appUrlDisplay: displayHost,
  };
}

export function renderPdfFooter(branding: ReturnType<typeof pdfBrandingViewData>): string {
  return `
<style>
  .pdf-developer-footer {
    margin-top: 28px;
    padding-top: 10px;
    border-top: 1px solid #e2e8f0;
    text-align: center;
    font-size: 8.5px;
    color: #64748b;
    line-height: 1.55;
  }
  .pdf-developer-footer img { display: inline-block; width: 12px; height: 12px; vertical-align: middle; }
  .pdf-developer-footer a { color: #475569; text-decoration: none; }
  .pdf-dev-name { font-weight: bold; color: #334155; }
</style>
<div class="pdf-developer-footer">
  <div style="margin-bottom: 4px;">
    ${esc(branding.pdfDocumentLabel)} generado en
    <a href="${esc(branding.appUrl)}">${esc(branding.appUrlDisplay)}</a>
  </div>
  <div>
    <img src="${branding.githubIconDataUri}" alt="" width="12" height="12" style="margin-right: 4px;">
    Desarrollado por <span class="pdf-dev-name">${esc(branding.developerName)}</span>
    · <a href="${esc(branding.githubUrl)}">github.com/brayanalmengor04</a>
  </div>
</div>`;
}

export function renderPdfHeaderBrand(branding: ReturnType<typeof pdfBrandingViewData>): string {
  const icon = branding.appIconDataUri ?? branding.appLogoDataUri;
  if (!icon) return '';
  const secondary = branding.appBrandSecondary
    ? `<div style="font-size: 10.5px; font-weight: normal; color: #475569; letter-spacing: 0.18em; margin-top: 3px;">${esc(branding.appBrandSecondary.toUpperCase())}</div>`
    : '';
  return `
<table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin-bottom: 14px;">
  <tr>
    <td style="vertical-align: middle; padding-right: 12px;">
      <img src="${icon}" alt="" width="44" height="44" style="display: block; width: 44px; height: 44px;">
    </td>
    <td style="vertical-align: middle;">
      <div style="font-size: 17px; font-weight: bold; color: #1e3347; letter-spacing: 0.04em; line-height: 1.1;">${esc(branding.appBrandPrimary)}</div>
      ${secondary}
    </td>
  </tr>
</table>`;
}

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}