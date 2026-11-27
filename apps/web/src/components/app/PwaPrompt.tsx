import { useEffect, useState } from 'react';

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};

export default function PwaPrompt() {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [hidden, setHidden] = useState(true);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.matchMedia('(display-mode: standalone)').matches) return;
    if (localStorage.getItem('quotix-pwa-dismiss') === '1') return;

    const onBefore = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
      setHidden(false);
    };

    window.addEventListener('beforeinstallprompt', onBefore);

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => undefined);
    }

    return () => window.removeEventListener('beforeinstallprompt', onBefore);
  }, []);

  if (hidden || !deferred) return null;

  return (
    <div className="fixed bottom-24 left-4 right-4 z-30 mx-auto max-w-md rounded-2xl border border-[var(--crm-border)] bg-[var(--crm-surface-elevated)] p-4 shadow-xl lg:left-auto lg:right-24">
      <div className="flex gap-3">
        <img src="/images/brand/quotix-mark.svg" alt="" className="h-11 w-11 shrink-0 rounded-xl" width={44} height={44} />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-[var(--crm-text)]">Instalar QUOTIX</p>
          <p className="mt-0.5 text-xs text-[var(--crm-text-muted)]">Acceso rápido desde tu escritorio o inicio.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              className="crm-btn-primary px-4 py-2 text-xs"
              onClick={async () => {
                await deferred.prompt();
                setHidden(true);
                setDeferred(null);
              }}
            >
              Instalar app
            </button>
            <button
              type="button"
              className="rounded-xl px-3 py-2 text-xs text-[var(--crm-text-muted)] hover:bg-slate-100 dark:hover:bg-white/5"
              onClick={() => {
                localStorage.setItem('quotix-pwa-dismiss', '1');
                setHidden(true);
              }}
            >
              Ahora no
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}