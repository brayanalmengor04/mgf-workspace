import { useEffect, useState } from 'react';
import { getSession, updatePassword } from '../../lib/auth';
import { mapAuthError } from '../../lib/auth-errors';

export default function ResetPasswordForm() {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getSession().then((s) => setReady(Boolean(s)));
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (password !== confirm) {
      setError('Las contraseñas no coinciden.');
      return;
    }
    if (password.length < 6) {
      setError('Mínimo 6 caracteres (política Supabase).');
      return;
    }
    setLoading(true);
    setError(null);
    const result = await updatePassword(password);
    setLoading(false);
    if (result.error) {
      setError(mapAuthError(result.error.message));
      return;
    }
    window.location.href = '/app/dashboard';
  }

  if (!ready) {
    return (
      <div className="space-y-3 text-sm text-slate-600 dark:text-slate-400">
        <p>Abre el enlace del correo de Supabase (no copies solo el texto; debe traerte a esta página).</p>
        <p>
          En desarrollo, agrega en Supabase → Authentication → URL configuration:
          <br />
          <code className="text-xs">http://localhost:4321/app/reset-password</code>
        </p>
        <a href="/app/login" className="inline-block text-[#465fff] hover:underline">
          Volver al login
        </a>
      </div>
    );
  }

  return (
    <form className="flex flex-col gap-4" onSubmit={submit}>
      <h3 className="text-lg font-bold text-slate-900 dark:text-white">Nueva contraseña</h3>
      <input
        className="mgf-input"
        type="password"
        required
        minLength={6}
        placeholder="Nueva contraseña"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        autoComplete="new-password"
      />
      <input
        className="mgf-input"
        type="password"
        required
        minLength={6}
        placeholder="Repite la contraseña"
        value={confirm}
        onChange={(e) => setConfirm(e.target.value)}
        autoComplete="new-password"
      />
      {error && (
        <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-700 dark:text-red-200">
          {error}
        </p>
      )}
      <button type="submit" className="mgf-btn-primary" disabled={loading}>
        {loading ? 'Guardando…' : 'Actualizar y entrar'}
      </button>
    </form>
  );
}