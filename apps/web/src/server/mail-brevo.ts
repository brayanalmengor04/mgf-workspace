import { serverEnv } from './runtime-env';

export type MailPayload = {
  to: string;
  subject: string;
  html: string;
  text?: string;
};

export function mailConfigured(): boolean {
  return Boolean(serverEnv('BREVO_API_KEY') && serverEnv('MAIL_FROM_ADDRESS'));
}

export async function sendBrevoMail(payload: MailPayload): Promise<void> {
  const apiKey = serverEnv('BREVO_API_KEY');
  const fromEmail = serverEnv('MAIL_FROM_ADDRESS');
  const fromName = serverEnv('MAIL_FROM_NAME') ?? serverEnv('PUBLIC_APP_BRAND') ?? 'QUOTIX';

  if (!apiKey || !fromEmail) {
    throw new Error('Correo no configurado (BREVO_API_KEY y MAIL_FROM_ADDRESS en Netlify o .env).');
  }

  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      accept: 'application/json',
      'content-type': 'application/json',
      'api-key': apiKey,
    },
    body: JSON.stringify({
      sender: { email: fromEmail, name: fromName },
      to: [{ email: payload.to }],
      subject: payload.subject,
      htmlContent: payload.html,
      textContent: payload.text ?? payload.html.replace(/<[^>]+>/g, ' '),
    }),
  });

  if (!res.ok) {
    const detail = await res.text();
    throw new Error(`Brevo ${res.status}: ${detail.slice(0, 200)}`);
  }
}

export function inviteEmailHtml(opts: { name: string; email: string; password: string; loginUrl: string; brand: string }): string {
  return `<!DOCTYPE html><html lang="es"><body style="font-family:system-ui,sans-serif;line-height:1.5;color:#0f172a">
  <h2 style="color:#465fff">${opts.brand}</h2>
  <p>Hola ${opts.name},</p>
  <p>Un administrador creó tu cuenta. Entra con:</p>
  <ul>
    <li><strong>Correo:</strong> ${opts.email}</li>
    <li><strong>Contraseña temporal:</strong> ${opts.password}</li>
  </ul>
  <p><a href="${opts.loginUrl}" style="display:inline-block;background:#465fff;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none">Iniciar sesión</a></p>
  <p style="font-size:12px;color:#64748b">Cámbiala en Ajustes → restablecer contraseña cuando quieras.</p>
</body></html>`;
}