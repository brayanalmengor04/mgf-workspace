import { useEffect, useState } from 'react';
import Pagination, { LIST_PAGE_SIZE } from '../ui/Pagination';
import { supabase } from '../../lib/supabase';
import { formatDate, formatMoney } from '../../lib/format';
import AppShell from './AppShell';
import AuthGate from './AuthGate';
import PageHeader from '../ui/PageHeader';
import StatusBadge from '../ui/StatusBadge';
import { downloadQuotePdf, viewQuotePdf } from '../../lib/open-document-pdf';
import type { Database } from '../../../../../types/supabase-database.types';

type Row = Database['public']['Tables']['quotes']['Row'];

export default function QuotesView() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);

  useEffect(() => {
    (async () => {
      const from = page * LIST_PAGE_SIZE;
      const to = from + LIST_PAGE_SIZE - 1;
      const { data, error: err, count } = await supabase
        .from('quotes')
        .select('id, quote_number, recipient_name, status, total, currency, quote_date, issuer_name', { count: 'exact' })
        .order('quote_date', { ascending: false, nullsFirst: false })
        .order('id', { ascending: false })
        .range(from, to);
      if (err) setError(err.message);
      else {
        setRows(data ?? []);
        setTotal(count ?? 0);
      }
    })();
  }, [page]);

  return (
    <AuthGate>
      <AppShell currentPath="/app/quotes">
        <div className="animate-fade-in-up space-y-6">
          <PageHeader
            title="Cotizaciones"
            subtitle="Clientes, totales y estados — mismo datos que en Filament."
            action={
              <a
                href="/app/quotes/new"
                className="crm-btn-primary px-4 py-2 text-xs uppercase tracking-wide"
              >
                + Nueva cotización
              </a>
            }
          />

          {error ? (
            <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200">
              {error}
            </div>
          ) : null}

          <div className="crm-card overflow-hidden">
            <table className="mgf-table w-full text-left text-sm">
              <thead>
                <tr>
                  <th>Cotización</th>
                  <th>Cliente</th>
                  <th>Estado</th>
                  <th className="text-right">Total</th>
                  <th>Fecha</th>
                  <th className="text-right">PDF</th>
                </tr>
              </thead>
              <tbody>
                {rows === null ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-[var(--crm-text-dim)]">
                      Cargando…
                    </td>
                  </tr>
                ) : rows.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-[var(--crm-text-dim)]">
                      Sin cotizaciones.
                    </td>
                  </tr>
                ) : (
                  rows.map((r) => (
                    <tr key={r.id} className="border-t border-[var(--crm-border)] hover:bg-[var(--color-mgf-primary)]/5">
                      <td>
                        <a href={`/app/quotes/${r.id}`} className="font-medium text-[var(--color-mgf-primary)] hover:underline">
                          {r.quote_number}
                        </a>
                        <p className="text-xs text-[var(--crm-text-dim)]">{r.issuer_name}</p>
                      </td>
                      <td className="text-[var(--crm-text)]">{r.recipient_name}</td>
                      <td>
                        <StatusBadge status={r.status} />
                      </td>
                      <td className="text-right font-semibold tabular-nums text-[var(--crm-text)]">
                        {formatMoney(Number(r.total), r.currency)}
                      </td>
                      <td className="text-[var(--crm-text-dim)]">{formatDate(r.quote_date)}</td>
                      <td className="text-right">
                        <button type="button" className="mr-3 text-xs font-bold text-[var(--crm-text-muted)] hover:text-[var(--crm-text)]" onClick={() => viewQuotePdf(r.id)}>
                          Ver
                        </button>
                        <button type="button" className="text-xs font-bold text-[var(--crm-text-muted)] hover:text-[var(--crm-text)]" onClick={() => downloadQuotePdf(r.id)}>
                          Descargar
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
            <Pagination page={page} pageSize={LIST_PAGE_SIZE} total={total} onPageChange={setPage} />
          </div>
        </div>
      </AppShell>
    </AuthGate>
  );
}