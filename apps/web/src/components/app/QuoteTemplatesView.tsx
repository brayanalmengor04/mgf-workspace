import { useEffect, useState } from 'react';
import Pagination, { LIST_PAGE_SIZE } from '../ui/Pagination';
import { supabase } from '../../lib/supabase';
import { formatDate } from '../../lib/format';
import { quoteCurrencyLabel, quotePdfLayoutLabel } from '../../lib/quote-labels';
import AppShell from './AppShell';
import AuthGate from './AuthGate';
import PageHeader from '../ui/PageHeader';
import type { Database } from '../../../../../types/supabase-database.types';

type Row = Pick<
  Database['public']['Tables']['quote_templates']['Row'],
  'id' | 'name' | 'issuer_name' | 'currency' | 'pdf_layout' | 'is_default' | 'is_active' | 'updated_at' | 'primary_color'
>;

export default function QuoteTemplatesView() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);

  useEffect(() => {
    const from = page * LIST_PAGE_SIZE;
    const to = from + LIST_PAGE_SIZE - 1;
    supabase
      .from('quote_templates')
      .select('id, name, issuer_name, currency, pdf_layout, is_default, is_active, updated_at, primary_color', { count: 'exact' })
      .order('name')
      .range(from, to)
      .then(({ data, error: err, count }) => {
        if (err) setError(err.message);
        else {
          setRows(data ?? []);
          setTotal(count ?? 0);
        }
      });
  }, [page]);

  return (
    <AuthGate>
      <AppShell currentPath="/app/quote-templates">
        <div className="animate-fade-in-up space-y-6">
          <p className="text-xs text-[var(--crm-text-dim)]">
            Cotizaciones <span className="mx-1">/</span> Plantillas
          </p>
          <PageHeader
            title="Plantillas"
            subtitle="Modelos reutilizables para nuevas cotizaciones."
            action={
              <a href="/app/quote-templates/new" className="crm-btn-primary px-4 py-2 text-xs uppercase tracking-wide">
                + Nueva plantilla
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
                  <th>Nombre</th>
                  <th>Emisor</th>
                  <th>Moneda</th>
                  <th>Estilo PDF</th>
                  <th className="text-center">Predet.</th>
                  <th className="text-center">Activa</th>
                  <th>Actualizada</th>
                  <th className="text-right">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {rows === null ? (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-[var(--crm-text-dim)]">
                      Cargando…
                    </td>
                  </tr>
                ) : rows.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-[var(--crm-text-dim)]">
                      Sin plantillas.{' '}
                      <a href="/app/quote-templates/new" className="font-semibold text-[var(--color-mgf-primary)] hover:underline">
                        Crear la primera
                      </a>
                    </td>
                  </tr>
                ) : (
                  rows.map((r) => (
                    <tr key={r.id} className="hover:bg-[var(--color-mgf-primary)]/5">
                      <td>
                        <span className="inline-flex items-center gap-2 font-semibold text-[var(--crm-text)]">
                          {r.primary_color ? (
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-black/10"
                              style={{ backgroundColor: r.primary_color }}
                              aria-hidden
                            />
                          ) : null}
                          {r.name}
                        </span>
                      </td>
                      <td className="text-[var(--crm-text-muted)]">{r.issuer_name}</td>
                      <td className="text-[var(--crm-text-muted)]">{quoteCurrencyLabel(r.currency)}</td>
                      <td className="text-[var(--crm-text-muted)]">{quotePdfLayoutLabel(r.pdf_layout)}</td>
                      <td className="text-center text-lg leading-none">{r.is_default ? '✓' : '—'}</td>
                      <td className="text-center">
                        <span
                          className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ring-1 ring-inset ${
                            r.is_active === false
                              ? 'bg-slate-100 text-slate-500 ring-slate-200 dark:bg-slate-600/20 dark:text-slate-400'
                              : 'bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300'
                          }`}
                        >
                          {r.is_active === false ? 'No' : 'Sí'}
                        </span>
                      </td>
                      <td className="text-[var(--crm-text-dim)]">{formatDate(r.updated_at)}</td>
                      <td className="text-right">
                        <a
                          href={`/app/quotes/new?template_id=${r.id}`}
                          className="text-xs font-bold text-[var(--color-mgf-primary)] hover:underline"
                        >
                          Usar plantilla
                        </a>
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