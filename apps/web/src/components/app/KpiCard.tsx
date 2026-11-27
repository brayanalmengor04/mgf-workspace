import MiniSparkline from './MiniSparkline';

export default function KpiCard({
  label,
  value,
  hint,
  tone = 'default',
  sparkline,
  sparkColor,
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: 'default' | 'success' | 'warning' | 'danger';
  sparkline?: number[];
  sparkColor?: string;
}) {
  const toneClass = {
    default: 'text-[var(--crm-text)]',
    success: 'text-emerald-500',
    warning: 'text-amber-500',
    danger: 'text-red-500',
  }[tone];

  return (
    <div className="crm-card p-5">
      <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--crm-text-dim)]">{label}</p>
      <p className={`mt-2 text-2xl font-extrabold tabular-nums ${toneClass}`}>{value}</p>
      {hint ? <p className="mt-1 text-xs text-[var(--crm-text-muted)]">{hint}</p> : null}
      {sparkline && sparkline.length > 1 ? (
        <div className="mt-3">
          <MiniSparkline data={sparkline} color={sparkColor} />
        </div>
      ) : null}
    </div>
  );
}