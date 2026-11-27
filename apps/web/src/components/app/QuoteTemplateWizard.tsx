import { useMemo, useState, type ReactNode } from 'react';
import { supabase } from '../../lib/supabase';
import { getUser } from '../../lib/auth';
import { getLegacyUserId } from '../../lib/session';
import { QUOTE_CURRENCIES, QUOTE_PDF_LAYOUTS } from '../../lib/quote-labels';
import AppShell from './AppShell';
import AuthGate from './AuthGate';

const STEPS = [
  { title: 'General', description: 'Nombre, estado y moneda' },
  { title: 'Diseño PDF', description: 'Estilo y color' },
  { title: 'Emisor', description: 'Datos fijos en el PDF' },
  { title: 'Pago y notas', description: 'Banco y pie de página' },
] as const;

export default function QuoteTemplateWizard() {
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [isDefault, setIsDefault] = useState(false);
  const [isActive, setIsActive] = useState(true);
  const [currency, setCurrency] = useState('PAB');
  const [pdfLayout, setPdfLayout] = useState('classic');
  const [primaryColor, setPrimaryColor] = useState('#d97706');
  const [issuerName, setIssuerName] = useState('');
  const [issuerRuc, setIssuerRuc] = useState('');
  const [issuerHasDv, setIssuerHasDv] = useState(false);
  const [issuerDv, setIssuerDv] = useState('');
  const [issuerAddress, setIssuerAddress] = useState('');
  const [issuerPhone, setIssuerPhone] = useState('');
  const [issuerEmail, setIssuerEmail] = useState('');
  const [bankName, setBankName] = useState('');
  const [bankAccount, setBankAccount] = useState('');
  const [yappyId, setYappyId] = useState('');
  const [footerNotes, setFooterNotes] = useState('');

  const layoutHint = useMemo(
    () => QUOTE_PDF_LAYOUTS.find((l) => l.value === pdfLayout)?.hint ?? '',
    [pdfLayout],
  );

  const next = () => {
    if (step === 0 && !name.trim()) {
      setError('El nombre de la plantilla es obligatorio');
      return;
    }
    if (step === 2 && !issuerName.trim()) {
      setError('El nombre del emisor es obligatorio');
      return;
    }
    setError(null);
    setStep((s) => Math.min(s + 1, STEPS.length - 1));
  };

  const back = () => {
    setError(null);
    setStep((s) => Math.max(s - 1, 0));
  };

  const save = async () => {
    if (!name.trim() || !issuerName.trim()) {
      setError('Completa nombre de plantilla y emisor');
      return;
    }
    setSaving(true);
    setError(null);
    const user = await getUser();
    const legacyId = getLegacyUserId(user);

    try {
      if (isDefault && legacyId != null) {
        await supabase.from('quote_templates').update({ is_default: false }).eq('user_id', legacyId);
      }

      const { data, error: err } = await supabase
        .from('quote_templates')
        .insert({
          name: name.trim(),
          user_id: legacyId,
          is_default: isDefault,
          is_active: isActive,
          currency,
          pdf_layout: pdfLayout,
          primary_color: primaryColor,
          issuer_name: issuerName.trim(),
          issuer_ruc: issuerRuc.trim() || null,
          issuer_dv: issuerHasDv ? issuerDv.trim() || null : null,
          issuer_has_dv: issuerHasDv,
          issuer_address: issuerAddress.trim() || null,
          issuer_phone: issuerPhone.trim() || null,
          issuer_email: issuerEmail.trim() || null,
          bank_name: bankName.trim() || null,
          bank_account_number: bankAccount.trim() || null,
          yappy_id: yappyId.trim() || null,
          footer_notes: footerNotes.trim() || null,
        })
        .select('id')
        .single();

      if (err || !data) {
        setError(
          err?.message?.includes('policy') || err?.code === '42501'
            ? `${err.message} — Ejecuta en la raíz: just supabase-apply-crm-rls-cud`
            : err?.message ?? 'No se pudo guardar',
        );
        setSaving(false);
        return;
      }

      window.location.href = '/app/quote-templates';
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al guardar');
      setSaving(false);
    }
  };

  return (
    <AuthGate>
      <AppShell currentPath="/app/quote-templates">
        <div className="mx-auto max-w-4xl pb-28">
          <a href="/app/quote-templates" className="text-xs text-[var(--crm-text-dim)]">
            ← Plantillas
          </a>
          <h1 className="mt-1 text-2xl font-bold text-[var(--crm-text)]">Nueva plantilla</h1>
          <p className="mb-6 text-sm text-[var(--crm-text-muted)]">Mismo flujo por pasos que en Filament.</p>

          <ol className="crm-card mb-6 flex gap-2 overflow-x-auto p-4">
            {STEPS.map((s, i) => (
              <li key={s.title} className="flex min-w-[120px] flex-1 items-center gap-2">
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                    i < step
                      ? 'bg-emerald-500 text-white'
                      : i === step
                        ? 'bg-[var(--color-mgf-primary)] text-white'
                        : 'bg-[var(--crm-border)] text-[var(--crm-text-dim)]'
                  }`}
                >
                  {i < step ? '✓' : i + 1}
                </span>
                <div className="hidden sm:block">
                  <p className="text-xs font-semibold text-[var(--crm-text)]">{s.title}</p>
                  <p className="text-[10px] text-[var(--crm-text-dim)]">{s.description}</p>
                </div>
              </li>
            ))}
          </ol>

          {error ? (
            <div className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200">
              {error}
            </div>
          ) : null}

          <div className="crm-card space-y-4 p-6">
            {step === 0 ? (
              <>
                <Field label="Nombre de plantilla" required>
                  <input className="mgf-input" value={name} onChange={(e) => setName(e.target.value)} maxLength={255} />
                </Field>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Toggle label="Plantilla predeterminada" checked={isDefault} onChange={setIsDefault} hint="Se usará al crear nuevas cotizaciones." />
                  <Toggle label="Activa" checked={isActive} onChange={setIsActive} />
                </div>
                <Field label="Moneda predeterminada" required>
                  <select className="mgf-input" value={currency} onChange={(e) => setCurrency(e.target.value)}>
                    {QUOTE_CURRENCIES.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </Field>
              </>
            ) : null}

            {step === 1 ? (
              <>
                <Field label="Estilo de PDF" required>
                  <select className="mgf-input" value={pdfLayout} onChange={(e) => setPdfLayout(e.target.value)}>
                    {QUOTE_PDF_LAYOUTS.map((l) => (
                      <option key={l.value} value={l.value}>
                        {l.label}
                      </option>
                    ))}
                  </select>
                  {layoutHint ? <p className="mt-1 text-xs text-[var(--crm-text-dim)]">{layoutHint}</p> : null}
                </Field>
                <Field label="Color principal">
                  <div className="flex items-center gap-3">
                    <input
                      type="color"
                      className="h-10 w-14 cursor-pointer rounded border border-[var(--crm-border)] bg-transparent"
                      value={primaryColor}
                      onChange={(e) => setPrimaryColor(e.target.value)}
                    />
                    <input className="mgf-input max-w-[8rem]" value={primaryColor} onChange={(e) => setPrimaryColor(e.target.value)} />
                  </div>
                </Field>
                <p className="text-xs text-[var(--crm-text-dim)]">
                  El logo se puede añadir después desde Filament o en una próxima versión; el PDF usará la marca QUOTIX por defecto.
                </p>
              </>
            ) : null}

            {step === 2 ? (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Nombre empresa / persona" required className="sm:col-span-2">
                  <input className="mgf-input" value={issuerName} onChange={(e) => setIssuerName(e.target.value)} />
                </Field>
                <Field label="RUC / Cédula">
                  <input className="mgf-input" value={issuerRuc} onChange={(e) => setIssuerRuc(e.target.value)} />
                </Field>
                <Toggle label="¿Aplica DV?" checked={issuerHasDv} onChange={setIssuerHasDv} />
                {issuerHasDv ? (
                  <Field label="DV">
                    <input className="mgf-input" value={issuerDv} onChange={(e) => setIssuerDv(e.target.value)} maxLength={2} />
                  </Field>
                ) : null}
                <Field label="Dirección" className="sm:col-span-2">
                  <input className="mgf-input" value={issuerAddress} onChange={(e) => setIssuerAddress(e.target.value)} />
                </Field>
                <Field label="Teléfono">
                  <input className="mgf-input" type="tel" value={issuerPhone} onChange={(e) => setIssuerPhone(e.target.value)} />
                </Field>
                <Field label="Correo electrónico">
                  <input className="mgf-input" type="email" value={issuerEmail} onChange={(e) => setIssuerEmail(e.target.value)} />
                </Field>
              </div>
            ) : null}

            {step === 3 ? (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Nombre del banco">
                  <input className="mgf-input" value={bankName} onChange={(e) => setBankName(e.target.value)} />
                </Field>
                <Field label="Número de cuenta">
                  <input className="mgf-input" value={bankAccount} onChange={(e) => setBankAccount(e.target.value)} />
                </Field>
                <Field label="Yappy">
                  <input className="mgf-input" value={yappyId} onChange={(e) => setYappyId(e.target.value)} />
                </Field>
                <Field label="Notas al pie" className="sm:col-span-2">
                  <textarea className="mgf-input min-h-[96px]" value={footerNotes} onChange={(e) => setFooterNotes(e.target.value)} />
                </Field>
              </div>
            ) : null}
          </div>

          <div className="crm-card fixed bottom-0 left-0 right-0 z-30 flex items-center justify-between gap-3 border-t border-[var(--crm-border)] p-4 lg:left-[17.5rem]">
            <button type="button" className="rounded-lg border border-[var(--crm-border)] px-4 py-2 text-sm font-semibold text-[var(--crm-text)]" onClick={back} disabled={step === 0 || saving}>
              Atrás
            </button>
            {step < STEPS.length - 1 ? (
              <button type="button" className="crm-btn-primary px-6 py-2 text-sm" onClick={next}>
                Siguiente
              </button>
            ) : (
              <button type="button" className="crm-btn-primary px-6 py-2 text-sm" onClick={save} disabled={saving}>
                {saving ? 'Guardando…' : 'Crear plantilla'}
              </button>
            )}
          </div>
        </div>
      </AppShell>
    </AuthGate>
  );
}

function Field({
  label,
  required,
  className,
  children,
}: {
  label: string;
  required?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <label className={`block ${className ?? ''}`}>
      <span className="mb-1 block text-xs font-semibold text-[var(--crm-text-muted)]">
        {label}
        {required ? <span className="text-red-500"> *</span> : null}
      </span>
      {children}
    </label>
  );
}

function Toggle({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[var(--crm-border)] p-3">
      <input type="checkbox" className="mt-1" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>
        <span className="block text-sm font-medium text-[var(--crm-text)]">{label}</span>
        {hint ? <span className="mt-0.5 block text-[10px] text-[var(--crm-text-dim)]">{hint}</span> : null}
      </span>
    </label>
  );
}