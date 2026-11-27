import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { getLegacyUserId } from '../../lib/session';
import { getUser } from '../../lib/auth';
import AppShell from './AppShell';
import AuthGate from './AuthGate';
import PageHeader from '../ui/PageHeader';

type ScanItem = { concept: string; amount: number; category_type: string };

export default function BudgetScanView() {
  const [phase, setPhase] = useState<'idle' | 'uploading' | 'analyzing' | 'review'>('idle');
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<{ title: string; period: string; net_income: number; items: ScanItem[]; warnings: string[] } | null>(null);

  useEffect(() => {
    try {
      const dataUrl = sessionStorage.getItem('quotix-scan-image');
      const mime = sessionStorage.getItem('quotix-scan-mime') || 'image/jpeg';
      if (!dataUrl) return;
      sessionStorage.removeItem('quotix-scan-image');
      sessionStorage.removeItem('quotix-scan-mime');
      const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
      void analyzeBase64(base64, mime);
    } catch {
      /* ignore */
    }
  }, []);

  const analyzeBase64 = async (base64: string, mimeType: string) => {
    setError(null);
    setPhase('analyzing');
    try {
      const res = await fetch('/api/budgets/scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageBase64: base64, mimeType }),
      });
      const json = (await res.json()) as { data?: Record<string, unknown>; error?: string };
      if (!res.ok) throw new Error(json.error ?? 'Error');
      const d = json.data ?? {};
      setPreview({
        title: String(d.title ?? 'Presupuesto escaneado'),
        period: String(d.period ?? ''),
        net_income: Number(d.net_income ?? 0),
        items: (d.items as ScanItem[]) ?? [],
        warnings: (d.warnings as string[]) ?? [],
      });
      setPhase('review');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Falló el análisis');
      setPhase('idle');
    }
  };

  const onFile = async (file: File) => {
    setError(null);
    setPhase('uploading');
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = reader.result as string;
      const base64 = dataUrl.split(',')[1];
      setPhase('analyzing');
      try {
        const res = await fetch('/api/budgets/scan', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ imageBase64: base64, mimeType: file.type || 'image/jpeg' }),
        });
        const json = (await res.json()) as { data?: Record<string, unknown>; error?: string };
        if (!res.ok) throw new Error(json.error ?? 'Error');
        const d = json.data ?? {};
        setPreview({
          title: String(d.title ?? 'Presupuesto escaneado'),
          period: String(d.period ?? ''),
          net_income: Number(d.net_income ?? 0),
          items: (d.items as ScanItem[]) ?? [],
          warnings: (d.warnings as string[]) ?? [],
        });
        setPhase('review');
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Falló el análisis');
        setPhase('idle');
      }
    };
    reader.readAsDataURL(file);
  };

  const importDraft = async () => {
    if (!preview) return;
    const user = await getUser();
    const legacyId = getLegacyUserId(user);
    const allocated = preview.items.reduce((s, i) => s + Number(i.amount), 0);
    const remaining = preview.net_income - allocated;
    const { data: plan, error } = await supabase
      .from('budget_plans')
      .insert({
        title: preview.title,
        period: preview.period,
        budget_number: `SCAN-${Date.now().toString(36).toUpperCase()}`,
        net_income: preview.net_income,
        total_allocated: allocated,
        remaining_balance: remaining,
        currency: 'USD',
        status: 'draft',
        created_by: legacyId,
        pdf_layout: 'default',
        primary_color: '#465fff',
        is_paid: false,
      })
      .select('id')
      .single();
    if (error || !plan) {
      setError(error?.message ?? 'No se guardó');
      return;
    }
    if (preview.items.length) {
      await supabase.from('budget_plan_items').insert(
        preview.items.map((it, i) => ({
          budget_plan_id: plan.id,
          concept: it.concept,
          amount: it.amount,
          category_type: it.category_type || 'other',
          sort_order: i,
          is_paid: false,
        })),
      );
    }
    window.location.href = `/app/budgets/${plan.id}`;
  };

  return (
    <AuthGate>
      <AppShell currentPath="/app/budgets">
        <div className="mx-auto max-w-2xl space-y-6">
          <PageHeader title="Escanear presupuesto" subtitle="Sube una foto — Gemini extrae partidas (como BudgetScanWidget)." />

          {phase === 'idle' && (
            <label className="crm-card flex cursor-pointer flex-col items-center justify-center border-dashed border-amber-500/40 p-12 text-center">
              <span className="text-4xl">📷</span>
              <p className="mt-2 font-medium text-[var(--crm-text)]">Seleccionar imagen</p>
              <p className="text-xs text-[var(--crm-text-muted)]">JPG/PNG · barra de progreso al analizar</p>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])}
              />
            </label>
          )}

          {(phase === 'uploading' || phase === 'analyzing') && (
            <div className="crm-card p-8 text-center">
              <motion className="mx-auto h-2 max-w-xs overflow-hidden rounded-full bg-[var(--crm-border)]">
                <div className="h-full animate-pulse bg-amber-500" style={{ width: phase === 'analyzing' ? '85%' : '40%' }} />
              </motion>
              <p className="mt-4 text-sm text-[var(--crm-text-muted)]">
                {phase === 'uploading' ? 'Subiendo…' : 'Análisis con IA…'}
              </p>
            </div>
          )}

          {error ? <p className="text-sm text-red-500">{error}</p> : null}

          {phase === 'review' && preview && (
            <div className="crm-card space-y-4 p-6">
              <h2 className="font-bold text-[var(--crm-text)]">{preview.title}</h2>
              <p className="text-sm text-[var(--crm-text-muted)]">
                {preview.period} · Ingreso {preview.net_income}
              </p>
              {preview.warnings.map((w, i) => (
                <p key={i} className="text-xs text-amber-500">
                  {w}
                </p>
              ))}
              <ul className="divide-y divide-[var(--crm-border)] text-sm">
                {preview.items.map((it, i) => (
                  <li key={i} className="flex justify-between py-2">
                    <span>{it.concept}</span>
                    <span className="tabular-nums">{it.amount}</span>
                  </li>
                ))}
              </ul>
              <button type="button" className="mgf-btn-primary" onClick={importDraft}>
                Importar como borrador
              </button>
            </div>
          )}
        </div>
      </AppShell>
    </AuthGate>
  );
}

function motion({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={className}>{children}</div>;
}