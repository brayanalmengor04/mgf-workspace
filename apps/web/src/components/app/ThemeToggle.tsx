import { useTheme } from '../../lib/theme';

export default function ThemeToggle() {
  const { theme, toggle } = useTheme();
  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isDark}
      onClick={toggle}
      className="flex items-center gap-2 rounded-lg border border-[var(--crm-border)] bg-[var(--crm-surface)] px-2.5 py-1.5 text-xs font-semibold text-[var(--crm-text-muted)] transition hover:border-[var(--color-mgf-primary)]/30 hover:text-[var(--crm-text)]"
      aria-label={isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
    >
      <span
        className={`relative h-5 w-9 rounded-full transition ${isDark ? 'bg-[var(--color-mgf-primary)]' : 'bg-slate-300'}`}
        aria-hidden
      >
        <span
          className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition ${isDark ? 'left-[18px]' : 'left-0.5'}`}
        />
      </span>
      <span>{isDark ? 'Modo oscuro' : 'Modo claro'}</span>
    </button>
  );
}