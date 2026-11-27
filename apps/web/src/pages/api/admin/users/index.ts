import type { APIRoute } from 'astro';
import { requireStaff } from '../../../../server/require-staff';
import { createCrmUser, type UserInput } from '../../../../server/user-admin';
import { mailConfigured } from '../../../../server/mail-brevo';

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  const gate = await requireStaff(request);
  if ('response' in gate) return gate.response;

  try {
    const body = (await request.json()) as UserInput;
    if (!body.name?.trim() || !body.email?.trim()) {
      return new Response(JSON.stringify({ error: 'Nombre y correo obligatorios' }), { status: 400 });
    }
    const result = await createCrmUser(body);
    return new Response(
      JSON.stringify({
        ok: true,
        id: result.id,
        mail_sent: mailConfigured() && body.send_invite !== false,
        ...(import.meta.env.DEV && result.tempPassword ? { temp_password: result.tempPassword } : {}),
      }),
      { headers: { 'Content-Type': 'application/json' } },
    );
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Error al crear usuario';
    return new Response(JSON.stringify({ error: msg }), { status: 400 });
  }
};