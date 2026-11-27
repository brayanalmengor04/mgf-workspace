/** Mensajes claros (Supabase suele devolver "Invalid login credentials" para todo). */
export function mapAuthError(message: string): string {
  const m = message.toLowerCase();

  if (m.includes('invalid login credentials') || m.includes('invalid credentials')) {
    return [
      'Correo o contraseña incorrectos, o esta cuenta aún no existe en Supabase Auth.',
      'Si venías de Laravel: usa «Regístrate» con el mismo email o «Olvidé mi contraseña».',
      'No uses la contraseña de «Database» del dashboard — es otra cosa.',
    ].join(' ');
  }

  if (m.includes('email not confirmed')) {
    return 'Confirma tu correo (revisa bandeja de entrada) o desactiva «Confirm email» en Supabase Auth.';
  }

  if (m.includes('user already registered')) {
    return 'Ese correo ya está registrado. Inicia sesión o usa «Olvidé mi contraseña».';
  }

  if (m.includes('password should be at least')) {
    return 'La contraseña debe cumplir la política de Supabase (mínimo 6 caracteres; recomendamos 8+).';
  }

  if (m.includes('signup is disabled')) {
    return 'El registro está desactivado en Supabase. Pide a un admin que te invite.';
  }

  return message;
}