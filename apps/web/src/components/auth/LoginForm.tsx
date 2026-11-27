import { useState } from 'react';
import { requestPasswordReset, signIn, signUp } from '../../lib/auth';
import { mapAuthError } from '../../lib/auth-errors';

type Mode = 'login' | 'signup' | 'reset';

export default function LoginForm() {
  const [mode, setMode] = useState<Mode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setMessage(null);

    try {
      if (mode === 'reset') {
        const result = await requestPasswordReset(email.trim());
        setLoading(false);
        if (result.error) {
          setError(mapAuthError(result.error.message));
          return;
        }
        setMessage('Te enviamos un enlace para restablecer la contraseña (revisa spam).');
        return;
      }

      const result =
        mode === 'login'
          ? await signIn(email.trim(), password)
          : await signUp(email.trim(), password, name.trim() || undefined);

      setLoading(false);

      if (result.error) {
        setError(mapAuthError(result.error.message));
        return;
      }

      if (mode === 'signup' && !result.data.session) {
        setMessage(
          'Cuenta creada. Si Supabase pide confirmar el correo, ábrelo antes de iniciar sesión (o desactiva confirmación en Auth).',
        );
        return;
      }

      window.location.href = '/app/dashboard';
    } catch (err) {
      setLoading(false);
      setError(err instanceof Error ? err.message : 'Error inesperado');
    }
  }

  const title =
    mode === 'login' ? 'Entrar al panel' : mode === 'signup' ? 'Crear cuenta' : 'Enviar enlace';

  return (
    <form className="flex flex-col gap-4" onSubmit={submit}>
      {mode === 'signup' && (
        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">Nombre</label>
          <input
            className="mgf-input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoComplete="name"
            placeholder="Tu nombre"
          />
        </div>
      )}
      <div>
        <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">Correo</label>
        <input
          className="mgf-input"
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
          placeholder="correo@empresa.com"
        />
      </div>
      {mode !== 'reset' && (
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">Contraseña</label>
            {mode === 'login' && (
              <button
                type="button"
                className="text-xs text-[#465fff] hover:underline"
                onClick={() => {
                  setMode('reset');
                  setError(null);
                  setMessage(null);
                }}
              >
                Olvidé mi contraseña
              </button>
            )}
          </div>
          <input
            className="mgf-input"
            type="password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            placeholder="Mínimo 6 caracteres"
          />
        </div>
      )}

      {error && (
        <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-700 dark:text-red-200">
          {error}
        </p>
      )}
      {message && (
        <p className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-800 dark:text-emerald-200">
          {message}
        </p>
      )}

      <button type="submit" className="mgf-btn-primary" disabled={loading}>
        {loading ? 'Un momento…' : title}
      </button>

      {mode === 'reset' ? (
        <button
          type="button"
          className="crm-link text-center text-sm text-slate-500"
          onClick={() => setMode('login')}
        >
          ← Volver al inicio de sesión
        </button>
      ) : (
        <button
          type="button"
          className="crm-link text-center text-sm text-slate-500 dark:text-slate-400"
          onClick={() => {
            setMode(mode === 'login' ? 'signup' : 'login');
            setError(null);
            setMessage(null);
          }}
        >
          {mode === 'login' ? '¿Primera vez? Regístrate' : '¿Ya tienes cuenta? Inicia sesión'}
        </button>
      )}

      <p className="text-center text-[11px] leading-relaxed text-slate-500">
        Los usuarios del MySQL/Laravel migrado aún no tienen sesión aquí hasta registrarse o restablecer con el mismo email.
      </p>
    </form>
  );
}