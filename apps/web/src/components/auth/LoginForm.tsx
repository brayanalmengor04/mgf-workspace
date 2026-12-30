import { useEffect, useState } from 'react';
import { getSession, requestPasswordReset, signIn, signInWithGoogle } from '../../lib/auth';
import { mapAuthError } from '../../lib/auth-errors';
import GoogleIcon from './GoogleIcon';

type Mode = 'login' | 'reset';

function oauthErrorFromUrl(): string | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const raw = params.get('error_description') ?? params.get('error');
  if (!raw) return null;
  return decodeURIComponent(raw.replace(/\+/g, ' '));
}

export default function LoginForm() {
  const [mode, setMode] = useState<Mode>('login');
  const [showEmailLogin, setShowEmailLogin] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    const oauthErr = oauthErrorFromUrl();
    if (oauthErr) {
      setError(oauthErr);
      window.history.replaceState({}, '', '/app/login');
    }
    getSession().then((session) => {
      if (session) window.location.href = '/app/dashboard';
    });
  }, []);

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

  async function continueWithGoogle() {
    setGoogleLoading(true);
    setError(null);
    setMessage(null);
    const result = await signInWithGoogle();
    if (result.error) {
      setGoogleLoading(false);
      setError(mapAuthError(result.error.message));
    }
  }

  const busy = loading || googleLoading;
  const title = mode === 'reset' ? 'Enviar enlace' : 'Entrar con correo';

  return (
    <div className="flex flex-col gap-4">
      {mode === 'login' ? (
        <>
          <button
            type="button"
            className="mgf-btn-google"
            onClick={continueWithGoogle}
            disabled={busy}
          >
            <GoogleIcon />
            {googleLoading ? 'Redirigiendo a Google…' : 'Continuar con Google'}
          </button>

          {!showEmailLogin ? (
            <button
              type="button"
              className="text-center text-sm font-medium text-slate-500 transition hover:text-[#465fff] dark:text-slate-400"
              onClick={() => setShowEmailLogin(true)}
              disabled={busy}
            >
              Usar correo y contraseña
            </button>
          ) : (
            <>
              <div className="relative flex items-center gap-3 py-0.5">
                <span className="h-px flex-1 bg-slate-200 dark:bg-slate-700" />
                <span className="text-[10px] font-semibold uppercase tracking-widest text-slate-400">o correo</span>
                <span className="h-px flex-1 bg-slate-200 dark:bg-slate-700" />
              </div>
              <form className="flex flex-col gap-4" onSubmit={submit}>
                <EmailFields
                  mode={mode}
                  email={email}
                  password={password}
                  setEmail={setEmail}
                  setPassword={setPassword}
                  setMode={setMode}
                  setError={setError}
                  setMessage={setMessage}
                />
                {error ? <AuthAlert kind="error" message={error} /> : null}
                {message ? <AuthAlert kind="success" message={message} /> : null}
                <button type="submit" className="mgf-btn-secondary" disabled={busy}>
                  {loading ? 'Un momento…' : title}
                </button>
              </form>
            </>
          )}
        </>
      ) : (
        <form className="flex flex-col gap-4" onSubmit={submit}>
          <EmailFields
            mode={mode}
            email={email}
            password={password}
            setEmail={setEmail}
            setPassword={setPassword}
            setMode={setMode}
            setError={setError}
            setMessage={setMessage}
          />
          {error ? <AuthAlert kind="error" message={error} /> : null}
          {message ? <AuthAlert kind="success" message={message} /> : null}
          <button type="submit" className="mgf-btn-primary" disabled={busy}>
            {loading ? 'Un momento…' : title}
          </button>
          <button
            type="button"
            className="crm-link text-center text-sm text-slate-500"
            onClick={() => setMode('login')}
          >
            ← Volver al inicio de sesión
          </button>
        </form>
      )}

      {mode === 'login' && !showEmailLogin && error ? <AuthAlert kind="error" message={error} /> : null}

      <p className="rounded-xl border border-slate-200/80 bg-slate-50 px-3 py-2.5 text-center text-[11px] leading-relaxed text-slate-600 dark:border-slate-700 dark:bg-slate-800/50 dark:text-slate-400">
        Solo ingresan correos activos en{' '}
        <span className="font-semibold text-[#465fff]">Usuarios</span>.
      </p>
    </div>
  );
}

function AuthAlert({ kind, message }: { kind: 'error' | 'success'; message: string }) {
  if (kind === 'error') {
    return (
      <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-700 dark:text-red-200">
        {message}
      </p>
    );
  }
  return (
    <p className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-800 dark:text-emerald-200">
      {message}
    </p>
  );
}

function EmailFields(props: {
  mode: Mode;
  email: string;
  password: string;
  setEmail: (v: string) => void;
  setPassword: (v: string) => void;
  setMode: (m: Mode) => void;
  setError: (v: string | null) => void;
  setMessage: (v: string | null) => void;
}) {
  const { mode, email, password, setEmail, setPassword, setMode, setError, setMessage } = props;
  return (
    <>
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
    </>
  );
}