import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { formatDate, formatMoney } from '../../lib/format';
import AppShell from './AppShell';
import AuthGate from './AuthGate';
import PageHeader from '../ui/PageHeader';
import type { Database } from '../../../../../types/supabase-database.types';

type Event = Database['public']['Tables']['calendar_events']['Row'];

export default function CalendarView() {
  const [events, setEvents] = useState<Event[]>([]);

  useEffect(() => {
    supabase
      .from('calendar_events')
      .select('*')
      .order('start_date', { ascending: true })
      .then(({ data }) => setEvents(data ?? []));
  }, []);

  return (
    <AuthGate>
      <AppShell currentPath="/app/calendar">
        <motion className="space-y-6">
          <PageHeader title="Calendario financiero" subtitle="Eventos migrados — misma data que FinancialCalendar en Filament." />
          <div className="grid gap-3 md:grid-cols-2">
            {events.length === 0 ? (
              <p className="text-[var(--crm-text-muted)]">Sin eventos.</p>
            ) : (
              events.map((ev) => (
                <article key={ev.id} className="crm-card border-l-4 border-l-amber-500 p-4">
                  <h2 className="font-semibold text-[var(--crm-text)]">{ev.title}</h2>
                  <p className="text-xs text-[var(--crm-text-dim)]">
                    {formatDate(ev.start_date)}
                    {ev.end_date ? ` → ${formatDate(ev.end_date)}` : ''}
                  </p>
                  {ev.description ? <p className="mt-2 text-sm text-[var(--crm-text-muted)]">{ev.description}</p> : null}
                  {ev.amount != null && Number(ev.amount) !== 0 ? (
                    <p className="mt-2 text-sm font-bold text-amber-500 tabular-nums">{formatMoney(Number(ev.amount))}</p>
                  ) : null}
                </article>
              ))
            )}
          </div>
        </motion>
      </AppShell>
    </AuthGate>
  );
}

function motion({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={className}>{children}</div>;
}