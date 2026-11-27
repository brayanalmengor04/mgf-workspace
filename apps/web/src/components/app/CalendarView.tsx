import { useEffect, useMemo, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { formatDate, formatMoney } from '../../lib/format';
import AppShell from './AppShell';
import AuthGate from './AuthGate';
import PageHeader from '../ui/PageHeader';
import KpiCard from './KpiCard';
import type { Database } from '../../../../../types/supabase-database.types';

type Event = Database['public']['Tables']['calendar_events']['Row'];

const WEEKDAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

function toYmd(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function parseYmd(iso: string | null): Date | null {
  if (!iso) return null;
  const d = new Date(iso.length <= 10 ? `${iso}T12:00:00` : iso);
  return Number.isNaN(d.getTime()) ? null : d;
}

function monthLabel(d: Date): string {
  return d.toLocaleDateString('es-PA', { month: 'long', year: 'numeric' });
}

export default function CalendarView() {
  const [events, setEvents] = useState<Event[]>([]);
  const [cursor, setCursor] = useState(() => {
    const n = new Date();
    return new Date(n.getFullYear(), n.getMonth(), 1);
  });
  const [selected, setSelected] = useState<string>(() => toYmd(new Date()));

  useEffect(() => {
    supabase
      .from('calendar_events')
      .select('*')
      .order('start_date', { ascending: true })
      .then(({ data }) => setEvents(data ?? []));
  }, []);

  const byDay = useMemo(() => {
    const map = new Map<string, Event[]>();
    for (const ev of events) {
      const d = parseYmd(ev.start_date);
      if (!d) continue;
      const key = toYmd(d);
      const list = map.get(key) ?? [];
      list.push(ev);
      map.set(key, list);
    }
    return map;
  }, [events]);

  const monthEvents = useMemo(() => {
    const y = cursor.getFullYear();
    const m = cursor.getMonth();
    return events.filter((ev) => {
      const d = parseYmd(ev.start_date);
      return d && d.getFullYear() === y && d.getMonth() === m;
    });
  }, [events, cursor]);

  const monthTotal = monthEvents.reduce((s, ev) => s + (ev.amount != null ? Number(ev.amount) : 0), 0);

  const cells = useMemo(() => {
    const y = cursor.getFullYear();
    const m = cursor.getMonth();
    const first = new Date(y, m, 1);
    const startPad = (first.getDay() + 6) % 7;
    const days = new Date(y, m + 1, 0).getDate();
    const out: { key: string; day: number | null }[] = [];
    for (let i = 0; i < startPad; i++) out.push({ key: `pad-${i}`, day: null });
    for (let d = 1; d <= days; d++) {
      const date = new Date(y, m, d);
      out.push({ key: toYmd(date), day: d });
    }
    return out;
  }, [cursor]);

  const selectedEvents = byDay.get(selected) ?? [];

  return (
    <AuthGate>
      <AppShell currentPath="/app/calendar">
        <div className="animate-fade-in-up space-y-6">
          <PageHeader
            title="Calendario financiero"
            subtitle="Vencimientos, metas y recordatorios — datos migrados desde FinancialCalendar."
          />

          <div className="grid gap-4 sm:grid-cols-3">
            <KpiCard label="Eventos este mes" value={String(monthEvents.length)} tone="default" />
            <KpiCard label="Monto en el mes" value={formatMoney(monthTotal)} tone="warning" />
            <KpiCard label="Próximo seleccionado" value={String(selectedEvents.length)} hint={formatDate(selected)} />
          </div>

          <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
            <section className="crm-card overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--crm-border)] px-4 py-3">
                <h2 className="text-sm font-bold capitalize text-[var(--crm-text)]">{monthLabel(cursor)}</h2>
                <div className="flex gap-2">
                  <button
                    type="button"
                    className="rounded-lg border border-[var(--crm-border)] px-3 py-1.5 text-xs font-semibold text-[var(--crm-text-muted)] hover:bg-slate-50 dark:hover:bg-white/5"
                    onClick={() => setCursor((c) => new Date(c.getFullYear(), c.getMonth() - 1, 1))}
                  >
                    ← Anterior
                  </button>
                  <button
                    type="button"
                    className="rounded-lg border border-[var(--crm-border)] px-3 py-1.5 text-xs font-semibold text-[var(--crm-text-muted)] hover:bg-slate-50 dark:hover:bg-white/5"
                    onClick={() => {
                      const n = new Date();
                      setCursor(new Date(n.getFullYear(), n.getMonth(), 1));
                      setSelected(toYmd(n));
                    }}
                  >
                    Hoy
                  </button>
                  <button
                    type="button"
                    className="rounded-lg border border-[var(--crm-border)] px-3 py-1.5 text-xs font-semibold text-[var(--crm-text-muted)] hover:bg-slate-50 dark:hover:bg-white/5"
                    onClick={() => setCursor((c) => new Date(c.getFullYear(), c.getMonth() + 1, 1))}
                  >
                    Siguiente →
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-7 border-b border-[var(--crm-border)] bg-slate-50/80 text-center text-[10px] font-bold uppercase tracking-wide text-[var(--crm-text-dim)] dark:bg-white/[0.03]">
                {WEEKDAYS.map((w) => (
                  <div key={w} className="px-1 py-2">
                    {w}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-px bg-[var(--crm-border)]">
                {cells.map((cell) => {
                  if (cell.day === null) {
                    return <div key={cell.key} className="min-h-[4.5rem] bg-[var(--crm-surface)]" />;
                  }
                  const dayEvents = byDay.get(cell.key) ?? [];
                  const isSelected = cell.key === selected;
                  const isToday = cell.key === toYmd(new Date());
                  return (
                    <button
                      key={cell.key}
                      type="button"
                      onClick={() => setSelected(cell.key)}
                      className={`min-h-[4.5rem] bg-[var(--crm-surface)] p-2 text-left transition hover:bg-[var(--color-mgf-primary)]/5 ${
                        isSelected ? 'ring-2 ring-inset ring-[var(--color-mgf-primary)]/40' : ''
                      }`}
                    >
                      <span
                        className={`inline-flex h-7 w-7 items-center justify-center rounded-full text-sm font-semibold ${
                          isToday ? 'bg-[var(--color-mgf-primary)] text-white' : 'text-[var(--crm-text)]'
                        }`}
                      >
                        {cell.day}
                      </span>
                      {dayEvents.length > 0 ? (
                        <div className="mt-1 space-y-0.5">
                          {dayEvents.slice(0, 2).map((ev) => (
                            <p key={ev.id} className="truncate text-[10px] font-medium text-[var(--color-mgf-primary)]">
                              {ev.title}
                            </p>
                          ))}
                          {dayEvents.length > 2 ? (
                            <p className="text-[9px] text-[var(--crm-text-dim)]">+{dayEvents.length - 2} más</p>
                          ) : null}
                        </div>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </section>

            <aside className="crm-card flex flex-col p-4">
              <h2 className="text-sm font-bold text-[var(--crm-text)]">{formatDate(selected)}</h2>
              <p className="mt-1 text-xs text-[var(--crm-text-muted)]">
                {selectedEvents.length === 0 ? 'Sin eventos este día.' : `${selectedEvents.length} evento(s)`}
              </p>
              <ul className="mt-4 flex-1 space-y-3 overflow-y-auto">
                {selectedEvents.map((ev) => (
                  <li key={ev.id} className="rounded-xl border border-[var(--crm-border)] border-l-4 border-l-amber-500 bg-[var(--crm-surface)] p-3">
                    <p className="font-semibold text-[var(--crm-text)]">{ev.title}</p>
                    {ev.end_date ? (
                      <p className="text-[10px] text-[var(--crm-text-dim)]">
                        Hasta {formatDate(ev.end_date)}
                      </p>
                    ) : null}
                    {ev.description ? <p className="mt-1 text-xs text-[var(--crm-text-muted)]">{ev.description}</p> : null}
                    {ev.amount != null && Number(ev.amount) !== 0 ? (
                      <p className="mt-2 text-sm font-bold tabular-nums text-amber-600 dark:text-amber-400">{formatMoney(Number(ev.amount))}</p>
                    ) : null}
                  </li>
                ))}
              </ul>
            </aside>
          </div>
        </div>
      </AppShell>
    </AuthGate>
  );
}