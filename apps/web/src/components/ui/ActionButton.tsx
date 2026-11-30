import type { ButtonHTMLAttributes, ReactNode } from 'react';

type Variant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'success' | 'danger';

const styles: Record<Variant, string> = {
  primary:
    'bg-[var(--color-mgf-primary)] text-white shadow-lg shadow-[var(--color-mgf-primary)]/25 hover:bg-[var(--color-mgf-primary-hover)] hover:-translate-y-px',
  secondary:
    'border border-[var(--crm-border)] bg-[var(--crm-surface)] text-[var(--crm-text)] shadow-sm hover:border-[var(--color-mgf-primary)]/35 hover:shadow-md hover:-translate-y-px',
  outline:
    'border-2 border-[var(--color-mgf-primary)]/35 bg-[var(--color-mgf-primary)]/8 text-[var(--color-mgf-primary)] hover:border-[var(--color-mgf-primary)] hover:bg-[var(--color-mgf-primary)]/14',
  ghost:
    'border border-transparent bg-transparent text-[var(--crm-text-muted)] hover:bg-slate-100 hover:text-[var(--crm-text)] dark:hover:bg-white/5',
  success:
    'border border-emerald-500/30 bg-gradient-to-b from-emerald-500 to-emerald-600 text-white shadow-lg shadow-emerald-600/25 hover:from-emerald-400 hover:to-emerald-500',
  danger: 'border border-red-400/30 bg-red-500/10 text-red-600 hover:bg-red-500/20 dark:text-red-300',
};

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  size?: 'sm' | 'md';
  children: ReactNode;
};

export default function ActionButton({
  variant = 'secondary',
  size = 'sm',
  className = '',
  children,
  ...rest
}: Props) {
  const pad = size === 'md' ? 'px-5 py-2.5 text-sm' : 'px-3.5 py-2 text-xs';
  return (
    <button
      type="button"
      className={`inline-flex items-center justify-center gap-1.5 rounded-xl font-bold tracking-wide transition disabled:opacity-45 disabled:translate-y-0 disabled:shadow-none ${pad} ${styles[variant]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}