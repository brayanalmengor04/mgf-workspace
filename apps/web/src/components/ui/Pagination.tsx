export default function Pagination({
  page,
  pageSize,
  total,
  onPageChange,
}: {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (total <= pageSize) return null;

  const from = page * pageSize + 1;
  const to = Math.min(total, (page + 1) * pageSize);

  return (
    <nav className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--crm-border)] px-4 py-3 text-sm" aria-label="Paginación">
      <p className="text-xs text-[var(--crm-text-muted)]">
        {from}–{to} de {total}
      </p>
      <div className="flex gap-1">
        <button
          type="button"
          disabled={page <= 0}
          className="rounded-lg border border-[var(--crm-border)] px-3 py-1.5 text-xs font-semibold disabled:opacity-40"
          onClick={() => onPageChange(page - 1)}
        >
          Anterior
        </button>
        <span className="flex items-center px-2 text-xs text-[var(--crm-text-dim)]">
          {page + 1} / {pages}
        </span>
        <button
          type="button"
          disabled={page >= pages - 1}
          className="rounded-lg border border-[var(--crm-border)] px-3 py-1.5 text-xs font-semibold disabled:opacity-40"
          onClick={() => onPageChange(page + 1)}
        >
          Siguiente
        </button>
      </div>
    </nav>
  );
}

export const LIST_PAGE_SIZE = 15;