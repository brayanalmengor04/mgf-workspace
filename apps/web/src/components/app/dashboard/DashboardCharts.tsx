import { Cell, Pie, PieChart, RadialBar, RadialBarChart, ResponsiveContainer, Tooltip } from 'recharts';

const CAT_COLORS: Record<string, string> = {
  'Gastos fijos': '#64748b',
  Ahorros: '#0d9488',
  Otros: '#7c3aed',
};

export type CategorySlice = { label: string; amount: number; color?: string };
export type GaugeItem = { label: string; percent: number };

export function CategoryRoseChart({ data, currency }: { data: CategorySlice[]; currency: string }) {
  const filtered = data.filter((d) => d.amount > 0);
  if (!filtered.length) {
    return <p className="py-8 text-center text-sm text-[var(--crm-text-dim)]">Sin datos del último presupuesto emitido.</p>;
  }
  const chartData = filtered.map((d) => ({
    name: d.label,
    value: d.amount,
    fill: d.color ?? CAT_COLORS[d.label] ?? '#465fff',
  }));

  return (
    <div className="h-[17rem] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Tooltip
            formatter={(value: number) =>
              new Intl.NumberFormat('es-PA', { style: 'currency', currency }).format(value)
            }
          />
          <Pie
            data={chartData}
            dataKey="value"
            nameKey="name"
            cx="50%"
            cy="50%"
            outerRadius={95}
            label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
            labelLine={false}
          >
            {chartData.map((entry, i) => (
              <Cell key={i} fill={entry.fill} />
            ))}
          </Pie>
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ComplianceGauges({ items }: { items: GaugeItem[] }) {
  if (!items.length) {
    return <p className="py-6 text-center text-sm text-[var(--crm-text-dim)]">—</p>;
  }

  return (
    <div className="grid grid-cols-3 gap-2">
      {items.map((item) => (
        <GaugeRing key={item.label} label={item.label} percent={item.percent} />
      ))}
    </div>
  );
}

function GaugeRing({ label, percent }: { label: string; percent: number }) {
  const p = Math.min(100, Math.max(0, percent));
  const tone = p >= 70 ? '#10b981' : p >= 40 ? '#f59e0b' : '#ef4444';
  const data = [{ name: 'v', value: p, fill: tone }];

  return (
    <div className="flex flex-col items-center">
      <div className="h-[7.5rem] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <RadialBarChart
            cx="50%"
            cy="70%"
            innerRadius="68%"
            outerRadius="100%"
            barSize={10}
            data={data}
            startAngle={200}
            endAngle={-20}
          >
            <RadialBar dataKey="value" background={{ fill: 'var(--crm-border)' }} cornerRadius={8} />
          </RadialBarChart>
        </ResponsiveContainer>
      </div>
      <p className="text-lg font-extrabold tabular-nums" style={{ color: tone }}>
        {p.toFixed(0)}%
      </p>
      <p className="text-center text-[10px] font-medium leading-tight text-[var(--crm-text-dim)]">{label}</p>
    </div>
  );
}

export function PaymentSplitDonut({
  paid,
  pending,
  currency,
}: {
  paid: number;
  pending: number;
  currency: string;
}) {
  const total = paid + pending;
  if (total <= 0) {
    return <p className="py-6 text-center text-sm text-[var(--crm-text-dim)]">Sin pagos registrados en emitidos.</p>;
  }

  const data = [
    { name: 'Pagado', value: paid, fill: '#10b981' },
    { name: 'Pendiente', value: pending, fill: '#f59e0b' },
  ];

  return (
    <div className="flex h-[7rem] items-center gap-6">
      <div className="h-full w-40 shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={data} dataKey="value" innerRadius={38} outerRadius={56} paddingAngle={2}>
              {data.map((d, i) => (
                <Cell key={i} fill={d.fill} />
              ))}
            </Pie>
            <Tooltip
              formatter={(v: number) => new Intl.NumberFormat('es-PA', { style: 'currency', currency }).format(v)}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <div className="space-y-2 text-sm">
        <p className="text-[var(--crm-text-muted)]">
          <span className="mr-2 inline-block h-2 w-2 rounded-full bg-emerald-500" />
          Pagado:{' '}
          <strong className="text-[var(--crm-text)]">
            {new Intl.NumberFormat('es-PA', { style: 'currency', currency }).format(paid)}
          </strong>
        </p>
        <p className="text-[var(--crm-text-muted)]">
          <span className="mr-2 inline-block h-2 w-2 rounded-full bg-amber-500" />
          Pendiente:{' '}
          <strong className="text-[var(--crm-text)]">
            {new Intl.NumberFormat('es-PA', { style: 'currency', currency }).format(pending)}
          </strong>
        </p>
      </div>
    </div>
  );
}