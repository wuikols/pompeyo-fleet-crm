import {
  ResponsiveContainer,
  BarChart,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  Bar,
} from "recharts";

export default function PipelineChart({ data }: { data: any[] }) {
  return (
    <ResponsiveContainer width="100%" height="99%" minHeight={300}>
      <BarChart data={data} margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="rgba(148, 163, 184, 0.12)" />
        <XAxis dataKey="label" stroke="#94a3b8" fontSize={11} interval="preserveStartEnd" />
        <YAxis stroke="#94a3b8" fontSize={11} allowDecimals={false} width={30} />
        <Tooltip
          contentStyle={{ background: "var(--dropdown-bg)", border: "1px solid var(--card-border)", borderRadius: 8, color: "var(--heading-text)", fontSize: 12 }}
          cursor={{ fill: "rgba(148,163,184,0.05)" }}
        />
        <Legend wrapperStyle={{ color: "var(--muted-text)", fontSize: 12 }} />
        <Bar dataKey="Nuevos Clientes"        fill="#004de6" radius={[3, 3, 0, 0]} maxBarSize={24} />
        <Bar dataKey="Contactados"            fill="#22c55e" radius={[3, 3, 0, 0]} maxBarSize={24} />
        <Bar dataKey="Reuniones"              fill="#ff5c00" radius={[3, 3, 0, 0]} maxBarSize={24} />
        <Bar dataKey="Cotizaciones Generadas" fill="#a855f7" radius={[3, 3, 0, 0]} maxBarSize={24} />
      </BarChart>
    </ResponsiveContainer>
  );
}
