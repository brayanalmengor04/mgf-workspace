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
      text: 'Hola, soy tu asistente QUOTIX. Puedo ayudarte con presupuestos, ahorros y cotizaciones.',
    },
  ]);
  const listRef = useRef<HTMLDivElement>(null);

  const send = useCallback(
    async (text: string) => {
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
        setHistory((h) => [...h, { role: 'assistant', text: data.reply ?? data.error ?? 'Sin respuesta' }]);
      } catch {
        setHistory((h) => [...h, { role: 'assistant', text: 'Error de red. Intenta de nuevo.' }]);
      } finally {
        setLoading(false);
        requestAnimationFrame(() => listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' }));
      }
    },
    [loading],
  );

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
        className={`quotix-chat-fab fixed bottom-6 right-6 z-40 flex h-14 w-14 items-center justify-center rounded-2xl text-lg font-bold text-white transition hover:scale-[1.03] ${open ? 'ring-2 ring-white/40' : ''}`}
        aria-label="Asistente IA"
        aria-expanded={open}
      >
        {open ? '×' : '✦'}
      </button>

      {open ? (
        <div className="quotix-chat-panel fixed bottom-24 right-4 z-40 flex h-[min(560px,72vh)] w-[min(420px,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-2xl lg:right-6">
          <header className="quotix-chat-header flex items-center gap-3 px-4 py-3.5">
            <img src="/images/brand/quotix-mark.svg" alt="" className="h-10 w-10 rounded-xl bg-white/15 p-1.5 ring-1 ring-white/25" width={40} height={40} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold">Asistente QUOTIX</p>
              <p className="text-[10px] text-white/80">Gemini · contexto financiero en tiempo real</p>
            </div>
            <button type="button" className="rounded-lg px-2 py-1 text-white/90 hover:bg-white/10" onClick={() => setOpen(false)} aria-label="Cerrar">
              ✕
            </button>
          </header>

          <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto bg-[var(--crm-bg)]/40 p-4">
            {history.map((m, i) => (
              <div key={i} className={`flex gap-2 ${m.role === 'user' ? 'flex-row-reverse' : ''}`}>
                {m.role === 'assistant' ? (
                  <img src="/images/brand/quotix-mark.svg" alt="" className="mt-0.5 h-7 w-7 shrink-0 rounded-lg" width={28} height={28} />
                ) : (
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--color-mgf-primary)]/20 text-[10px] font-bold text-[var(--color-mgf-primary)]">Tú</span>
                )}
                <p
                  className={`max-w-[82%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                    m.role === 'user' ? 'quotix-chat-bubble-user' : 'quotix-chat-bubble-bot'
                  }`}
                >
                  {m.text}
                </p>
              </div>
            ))}
            {loading ? (
              <p className="px-2 text-xs text-[var(--crm-text-dim)]">
                <span className="inline-flex gap-1">
                  Pensando
                  <span className="animate-pulse">…</span>
                </span>
              </p>
            ) : null}
          </div>

          <div className="flex flex-wrap gap-1.5 border-t border-[var(--crm-border)] bg-[var(--crm-surface)]/80 px-3 py-2">
            {SUGGESTIONS.map((s) => (
              <button key={s} type="button" className="quotix-chat-suggestion rounded-full px-2.5 py-1 text-[10px]" onClick={() => send(s)}>
                {s}
              </button>
            ))}
          </div>

          <div className="quotix-chat-compose p-3">
            <textarea
              rows={2}
              className="mgf-input resize-none text-sm"
              placeholder="Escribe aquí… (Enter envía, Shift+Enter nueva línea)"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={onKeyDown}
              disabled={loading}
            />
            <button
              type="button"
              disabled={loading || !input.trim()}
              className="crm-btn-primary mt-2 w-full px-6 py-2.5 text-sm"
              onClick={() => send(input)}
            >
              Enviar mensaje
            </button>
          </div>
        </div>
      ) : null}
    </>
  );
}