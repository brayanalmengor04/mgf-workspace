import type { APIRoute } from 'astro';
import { requireStaff } from '../../../../server/require-staff';
import { updateCrmUser } from '../../../../server/user-admin';

export const prerender = false;

export const PATCH: APIRoute = async ({ request, params }) => {
  const gate = await requireStaff(request);
  if ('response' in gate) return gate.response;

  const id = parseInt(params.id ?? '', 10);
  if (!Number.isFinite(id)) {
    return new Response(JSON.stringify({ error: 'ID inválido' }), { status: 400 });
  }

  try {
    const body = (await request.json()) as Record<string, unknown>;
    await updateCrmUser(id, {
      name: typeof body.name === 'string' ? body.name : undefined,
      email: typeof body.email === 'string' ? body.email : undefined,
      role: typeof body.role === 'string' ? body.role : undefined,
      is_active: typeof body.is_active === 'boolean' ? body.is_active : undefined,
      reset_password: body.reset_password === true,
      send_invite: body.send_invite !== false,
      password: typeof body.password === 'string' ? body.password : undefined,
    });
    return new Response(JSON.stringify({ ok: true }), { headers: { 'Content-Type': 'application/json' } });
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Error al actualizar';
    return new Response(JSON.stringify({ error: msg }), { status: 400 });
  }
};