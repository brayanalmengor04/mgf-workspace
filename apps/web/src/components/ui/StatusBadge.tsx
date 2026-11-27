import { statusLabels } from '../../lib/format';

const tones: Record<string, string> = {
  issued:
    'bg-[#465fff]/12 text-[#3648f5] ring-[#465fff]/25 dark:bg-[#465fff]/20 dark:text-[#c7d2fe] dark:ring-[#465fff]/35',
  draft: 'bg-slate-100 text-slate-600 ring-slate-200 dark:bg-slate-500/20 dark:text-slate-300 dark:ring-slate-500/30',
  paid: 'bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/20 dark:text-emerald-200 dark:ring-emerald-500/30',
  sent: 'bg-amber-50 text-amber-800 ring-amber-200 dark:bg-amber-500/20 dark:text-amber-200 dark:ring-amber-500/30',
  accepted:
    'bg-emerald-50 text-emerald-700 ring-emerald-200/80 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/25',
  rejected: 'bg-red-50 text-red-700 ring-red-200 dark:bg-red-500/20 dark:text-red-200 dark:ring-red-500/30',
  archived: 'bg-slate-100 text-slate-500 ring-slate-200 dark:bg-slate-600/20 dark:text-slate-400 dark:ring-slate-600/30',
};

export default function StatusBadge({ status }: { status: string }) {
  const label = statusLabels[status] ?? status;
  const tone =
    tones[status] ??
    'bg-slate-100 text-slate-600 ring-slate-200 dark:bg-white/5 dark:text-slate-300 dark:ring-white/10';
  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ring-1 ring-inset ${tone}`}
    >
      {label}
    </span>
  );
}