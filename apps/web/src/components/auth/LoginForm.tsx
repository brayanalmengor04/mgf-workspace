import { useState } from 'react';
import { requestPasswordReset, signIn } from '../../lib/auth';
import { mapAuthError } from '../../lib/auth-errors';

type Mode = 'login' | 'reset';

export default function LoginForm() {
  const [mode, setMode] = useState<Mode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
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

      const result = await signIn(email.trim(), password);
      setLoading(false);

      if (result.error) {
        setError(mapAuthError(result.error.message));
        return;
      }

      window.location.href = '/app/dashboard';
    } catch (err) {
      setLoading(false);
      setError(err instanceof Error ? err.message : 'Error inesperado');
    }
  }

  const title = mode === 'login' ? 'Entrar al panel' : 'Enviar enlace';

  return (
    <form className="flex flex-col gap-4" onSubmit={submit}>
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
            autoComplete="current-password"
            placeholder="Tu contraseña"
          />
        </div>
      )}

      {error ? (
        <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-700 dark:text-red-200">{error}</p>
      ) : null}
      {message ? (
        <p className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-800 dark:text-emerald-200">{message}</p>
      ) : null}

      <button type="submit" className="mgf-btn-primary" disabled={loading}>
        {loading ? 'Un momento…' : title}
      </button>

      {mode === 'reset' ? (
        <button type="button" className="crm-link text-center text-sm text-slate-500" onClick={() => setMode('login')}>
          ← Volver al inicio de sesión
        </button>
      ) : null}

      <p className="rounded-xl border border-slate-200/80 bg-slate-50 px-3 py-2.5 text-center text-[11px] leading-relaxed text-slate-600 dark:border-slate-700 dark:bg-slate-800/50 dark:text-slate-400">
        El registro público está deshabilitado. Un administrador te invita o crea tu cuenta desde{' '}
        <span className="font-semibold text-[#465fff]">Usuarios</span> en el panel.
      </p>
    </form>
  );
}