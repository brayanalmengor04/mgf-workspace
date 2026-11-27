type Item = { phase: string; title: string; done?: boolean };

const items: Item[] = [
  { phase: 'Fase 2', title: 'Auth + shell CRM', done: true },
  { phase: 'Fase 3', title: 'CRUD presupuestos + escaneo IA', done: true },
  { phase: 'Fase 4', title: 'Ahorros y cotizaciones completos', done: true },
  { phase: 'Fase 5', title: 'Chatbot + calendario', done: true },
  { phase: 'Fase 6', title: 'PDF firmados, email share, auditoría', done: false },
];

export default function RoadmapStrip({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`crm-card ${compact ? 'p-4' : 'p-6'}`}>
      <p className="text-xs font-bold uppercase tracking-wider text-[var(--crm-text-dim)]">Hoja de ruta</p>
      <ul className="mt-3 space-y-2">
        {items.map((i) => (
          <li key={i.phase} className="flex items-center gap-3 text-sm">
            <span className={`h-2 w-2 rounded-full ${i.done ? 'bg-emerald-400' : 'bg-amber-400'}`} aria-hidden />
            <span className="text-[var(--crm-text-dim)]">{i.phase}</span>
            <span className={i.done ? 'text-[var(--crm-text)]' : 'text-[var(--crm-text-muted)]'}>{i.title}</span>
            {i.done ? (
              <span className="ml-auto text-[10px] font-bold uppercase text-emerald-500">Listo</span>
            ) : (
              <span className="ml-auto text-[10px] text-[var(--crm-text-dim)]">Siguiente</span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}