import { useCallback, useRef, useState } from 'react';
import { getSession } from '../../lib/auth';

type Msg = { role: 'user' | 'assistant'; text: string };

const SUGGESTIONS = [
  '¿Cómo va mi saldo disponible?',
  'Resume mis últimas cotizaciones',
  '¿Qué porcentaje de ítems pagados tengo?',
];

export default function ChatbotWidget() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState<Msg[]>([
    {
      role: 'assistant',
      text: 'Hola, soy tu asistente QUOTIX. Puedo ayudarte con presupuestos, ahorros y cotizaciones. Usa Shift+Enter para saltos de línea.',
    },
  ]);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const send = useCallback(async (text: string) => {
    const msg = text.trim();
    if (!msg || loading) return;
    setHistory((h) => [...h, { role: 'user', text: msg }]);
    setInput('');
    setLoading(true);
    try {
      const session = await getSession();
      const res = await fetch('/api/assistant/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}),
        },
        body: JSON.stringify({ message: msg }),
      });
      const data = (await res.json()) as { reply?: string; error?: string };
      setHistory((h) => [
        ...h,
        { role: 'assistant', text: data.reply ?? data.error ?? 'Sin respuesta' },
      ]);
    } catch {
      setHistory((h) => [...h, { role: 'assistant', text: 'Error de red. Intenta de nuevo.' }]);
    } finally {
      setLoading(false);
    }
  }, [loading]);

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      send(input);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="crm-btn-primary fixed bottom-6 right-6 z-40 flex h-14 w-14 items-center justify-center rounded-full px-0 py-0 text-xl shadow-lg transition hover:scale-105"
        aria-label="Asistente IA"
      >
        ✦
      </button>

      {open ? (
        <div className="fixed bottom-24 right-6 z-40 flex h-[min(520px,70vh)] w-[min(400px,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-[var(--crm-border)] bg-[var(--crm-surface-elevated)] shadow-2xl">
          <header className="flex items-center justify-between border-b border-[var(--crm-border)] px-4 py-3">
            <div>
              <p className="text-sm font-bold text-[var(--crm-text)]">Asistente QUOTIX</p>
              <p className="text-[10px] text-[var(--crm-text-dim)]">Gemini · contexto financiero</p>
            </div>
            <button type="button" className="text-[var(--crm-text-muted)]" onClick={() => setOpen(false)}>
              ✕
            </button>
          </header>

          <div className="flex-1 space-y-3 overflow-y-auto p-4">
            {history.map((m, i) => (
              <div
                key={i}
                className={`max-w-[90%] rounded-2xl px-3 py-2 text-sm ${
                  m.role === 'user'
                    ? 'ml-auto bg-[var(--color-mgf-primary)]/20 text-[var(--crm-text)]'
                    : 'bg-[var(--crm-surface)] text-[var(--crm-text-muted)]'
                }`}
              >
                {m.text}
              </div>
            ))}
            {loading ? <p className="text-xs text-[var(--crm-text-dim)]">Pensando…</p> : null}
          </div>

          <div className="flex flex-wrap gap-1 border-t border-[var(--crm-border)] p-2">
            {SUGGESTIONS.map((s) => (
              <button
                key={s}
                type="button"
                className="rounded-lg bg-[var(--crm-surface)] px-2 py-1 text-[10px] text-[var(--crm-text-muted)] hover:text-amber-500"
                onClick={() => send(s)}
              >
                {s}
              </button>
            ))}
          </div>

          <div className="border-t border-[var(--crm-border)] p-3">
            <textarea
              ref={textareaRef}
              rows={2}
              className="mgf-input resize-none text-sm"
              placeholder="Escribe tu mensaje… (Enter envía, Shift+Enter nueva línea)"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={onKeyDown}
              disabled={loading}
            />
            <button
              type="button"
              disabled={loading || !input.trim()}
              className="mgf-btn-primary mt-2 !w-auto px-6"
              onClick={() => send(input)}
            >
              Enviar
            </button>
          </div>
        </div>
      ) : null}
    </>
  );
}