"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { RefreshCw, TrendingUp, Target, ShoppingCart, BarChart2 } from "lucide-react";

type Period = "dia" | "semana" | "mes" | "trimestre" | "rango";

type Quote = {
  id: string;
  kind: string;
  status: string;
  vehicleCount: number;
};

type Project = {
  id: string;
  name: string;
  stage: string;
  dateISO: string;
  projectedUnits: number | null;
  client: {
    id: string;
    name: string;
    creatorId?: string | null;
    ownerId?: string | null;
    creator?: { id: string; name: string } | null;
  };
  quotes: Quote[];
};

const toInputDate = (d: Date) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};

const startOf = {
  dia: () => { const d = new Date(); d.setHours(0,0,0,0); return d; },
  semana: () => {
    const d = new Date(); const day = d.getDay();
    d.setDate(d.getDate() - (day === 0 ? 6 : day - 1));
    d.setHours(0,0,0,0); return d;
  },
  mes: () => { const d = new Date(); d.setDate(1); d.setHours(0,0,0,0); return d; },
  trimestre: () => {
    const d = new Date();
    const q = Math.floor(d.getMonth() / 3);
    return new Date(d.getFullYear(), q * 3, 1);
  },
};

export default function ProyeccionTab() {
  const { user } = useAuth();
  const isAdminOrJefatura = user?.role === "Administrador" || user?.role === "Jefatura";

  const [projects, setProjects]   = useState<Project[]>([]);
  const [sellers,  setSellers]    = useState<{ id: string; name: string }[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  const [period,       setPeriod]       = useState<Period>("mes");
  const [sellerFilter, setSellerFilter] = useState<string>("");
  const [rangeStart,   setRangeStart]   = useState<string>(toInputDate(new Date(new Date().getFullYear(), new Date().getMonth(), 1)));
  const [rangeEnd,     setRangeEnd]     = useState<string>(toInputDate(new Date()));

  // Load sellers list (admin/jefatura only)
  useEffect(() => {
    if (!isAdminOrJefatura) return;
    fetch("/api/users")
      .then(r => r.ok ? r.json() : [])
      .then(data => { if (Array.isArray(data)) setSellers(data); });
  }, [isAdminOrJefatura]);

  const fetchData = useCallback(async () => {
    if (!user) return;
    setIsLoading(true);
    try {
      const url = isAdminOrJefatura ? "/api/quote-projects" : `/api/quote-projects?ownerId=${user.id}`;
      const res = await fetch(url);
      const data = res.ok ? await res.json() : [];
      setProjects(Array.isArray(data) ? data : []);
      setLastUpdated(new Date());
    } catch { /* ignore */ } finally {
      setIsLoading(false);
    }
  }, [user, isAdminOrJefatura]);

  useEffect(() => { fetchData(); }, [fetchData]);

  // Date range for current period
  const [dateFrom, dateTo] = useMemo(() => {
    if (period === "rango") return [new Date(rangeStart + "T00:00:00"), new Date(rangeEnd + "T23:59:59")];
    const from = startOf[period === "trimestre" ? "trimestre" : period === "semana" ? "semana" : period === "mes" ? "mes" : "dia"]();
    return [from, new Date()];
  }, [period, rangeStart, rangeEnd]);

  // Filter projects
  const filtered = useMemo(() => {
    return projects.filter(p => {
      const date = new Date(p.dateISO);
      if (date < dateFrom || date > dateTo) return false;
      if (sellerFilter) {
        const sellerId = p.client?.ownerId || p.client?.creatorId;
        if (sellerId !== sellerFilter) return false;
      }
      return true;
    });
  }, [projects, dateFrom, dateTo, sellerFilter]);

  // KPI calculations
  const kpis = useMemo(() => {
    let cotizados = 0;
    let proyectados = 0;
    let reales = 0;
    let proyConReal = 0; // proyectos con dato real y proyectado (para precisión)
    let sumPrecision = 0;

    for (const p of filtered) {
      const prelim = p.quotes.find(q => q.kind === "PRELIMINAR");
      const final  = p.quotes.find(q => q.kind === "FINAL");

      cotizados   += prelim?.vehicleCount ?? 0;
      proyectados += p.projectedUnits ?? 0;
      reales      += final?.vehicleCount ?? 0;

      if (p.projectedUnits && final?.vehicleCount !== undefined) {
        proyConReal++;
        // Precisión: min(real,proyectado)/max(real,proyectado)
        const max = Math.max(p.projectedUnits, final.vehicleCount);
        const min = Math.min(p.projectedUnits, final.vehicleCount);
        sumPrecision += max > 0 ? (min / max) * 100 : 100;
      }
    }

    const precision = proyConReal > 0 ? Math.round(sumPrecision / proyConReal) : null;
    return { cotizados, proyectados, reales, precision, proyConReal };
  }, [filtered]);

  // Seller ranking (only for admin/jefatura)
  const sellerRanking = useMemo(() => {
    if (!isAdminOrJefatura) return [];
    const map = new Map<string, { name: string; proyectados: number; reales: number; proyConReal: number; sumPrecision: number }>();

    for (const p of filtered) {
      const sellerId = p.client?.ownerId || p.client?.creatorId || "sin-asignar";
      const sellerName = p.client?.creator?.name || "Sin asignar";
      const final = p.quotes.find(q => q.kind === "FINAL");

      if (!map.has(sellerId)) map.set(sellerId, { name: sellerName, proyectados: 0, reales: 0, proyConReal: 0, sumPrecision: 0 });
      const row = map.get(sellerId)!;
      row.proyectados += p.projectedUnits ?? 0;
      row.reales      += final?.vehicleCount ?? 0;
      if (p.projectedUnits && final?.vehicleCount !== undefined) {
        row.proyConReal++;
        const max = Math.max(p.projectedUnits, final.vehicleCount);
        const min = Math.min(p.projectedUnits, final.vehicleCount);
        row.sumPrecision += max > 0 ? (min / max) * 100 : 100;
      }
    }

    return Array.from(map.values())
      .map(r => ({ ...r, precision: r.proyConReal > 0 ? Math.round(r.sumPrecision / r.proyConReal) : null }))
      .sort((a, b) => (b.precision ?? -1) - (a.precision ?? -1));
  }, [filtered, isAdminOrJefatura]);

  const periodLabel: Record<Period, string> = {
    dia: "Hoy", semana: "Semana en curso", mes: "Mes en curso",
    trimestre: "Trimestre en curso", rango: `${rangeStart} a ${rangeEnd}`,
  };

  const precisionColor = (p: number | null) => {
    if (p === null) return "text-slate-400";
    if (p >= 80) return "text-green-400";
    if (p >= 60) return "text-yellow-400";
    return "text-red-400";
  };

  return (
    <div className="space-y-6">

      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h2 className="text-2xl font-semibold text-white tracking-tight flex items-center gap-2">
            <TrendingUp className="w-6 h-6 text-corporate-blue" />
            Proyección de Ventas
          </h2>
          <p className="text-slate-400 mt-0.5 text-sm capitalize">{periodLabel[period]}</p>
        </div>
        <div className="flex items-center gap-2">
          {lastUpdated && (
            <span className="text-xs text-slate-500 hidden md:inline-flex items-center gap-1.5">
              <RefreshCw className="w-3 h-3" />
              {lastUpdated.toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" })}
            </span>
          )}
          <button
            onClick={fetchData}
            className="p-2 rounded-lg border border-dark-border text-slate-400 hover:text-white hover:border-corporate-blue transition-colors"
            title="Actualizar"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* Filtros */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex rounded-lg overflow-hidden border" style={{ borderColor: "var(--card-border)" }}>
          {(["dia", "semana", "mes", "trimestre", "rango"] as Period[]).map(p => (
            <button key={p} onClick={() => setPeriod(p)}
              className="px-3 py-1.5 text-xs font-semibold transition-all"
              style={{ background: period === p ? "#004de6" : "var(--card-bg)", color: period === p ? "#fff" : "var(--muted-text)" }}
            >
              {p === "dia" ? "Día" : p === "semana" ? "Semana" : p === "mes" ? "Mes" : p === "trimestre" ? "Trimestre" : "Rango"}
            </button>
          ))}
        </div>

        {period === "rango" && (
          <div className="flex items-center gap-1.5">
            <input type="date" value={rangeStart} onChange={e => setRangeStart(e.target.value)}
              className="text-xs rounded-lg px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-corporate-blue"
              style={{ background: "var(--input-bg)", border: "1px solid var(--card-border)", color: "var(--heading-text)" }}
            />
            <span className="text-xs" style={{ color: "var(--muted-text)" }}>—</span>
            <input type="date" value={rangeEnd} onChange={e => setRangeEnd(e.target.value)}
              className="text-xs rounded-lg px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-corporate-blue"
              style={{ background: "var(--input-bg)", border: "1px solid var(--card-border)", color: "var(--heading-text)" }}
            />
          </div>
        )}

        {isAdminOrJefatura && sellers.length > 0 && (
          <select value={sellerFilter} onChange={e => setSellerFilter(e.target.value)}
            className="text-xs rounded-lg px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-corporate-blue"
            style={{ background: "var(--input-bg)", border: "1px solid var(--card-border)", color: "var(--heading-text)" }}
          >
            <option value="">Todos los vendedores</option>
            {sellers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        )}
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        {[
          { label: "Pipeline Bruto", value: kpis.cotizados, sub: "unidades cotizadas", icon: BarChart2, color: "text-blue-400", bg: "bg-blue-500/10" },
          { label: "Proyectado Vendedor", value: kpis.proyectados, sub: "unidades esperadas", icon: Target, color: "text-indigo-400", bg: "bg-indigo-500/10" },
          { label: "Compra Real", value: kpis.reales, sub: "unidades vendidas", icon: ShoppingCart, color: "text-green-400", bg: "bg-green-500/10" },
          { label: "Precisión Promedio", value: kpis.precision !== null ? `${kpis.precision}%` : "—", sub: kpis.proyConReal > 0 ? `${kpis.proyConReal} proyecto(s) con cierre` : "Sin datos aún", icon: TrendingUp, color: precisionColor(kpis.precision), bg: "bg-amber-500/10" },
        ].map((kpi, i) => (
          <div key={i} className="bg-glass-gradient backdrop-blur-xl border border-dark-border rounded-2xl p-5 shadow-glass">
            <div className="flex items-center justify-between mb-3">
              <div className={`p-2.5 rounded-xl ${kpi.bg}`}>
                <kpi.icon className={`w-5 h-5 ${kpi.color}`} />
              </div>
            </div>
            <p className="text-slate-400 text-sm">{kpi.label}</p>
            <p className={`text-3xl font-bold mt-1 ${kpi.color}`}>{kpi.value}</p>
            <p className="text-xs text-slate-500 mt-1">{kpi.sub}</p>
          </div>
        ))}
      </div>

      {/* Tabla de proyectos */}
      <div className="bg-glass-gradient backdrop-blur-xl border border-dark-border rounded-2xl shadow-glass overflow-hidden">
        <div className="px-6 py-4 border-b border-dark-border">
          <h3 className="font-semibold text-white">Detalle de Proyectos</h3>
          <p className="text-xs text-slate-500 mt-0.5">{filtered.length} proyecto(s) en el período</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-dark-border">
                {["Proyecto", "Cliente", "Cotizados", "Proyectados", "Reales", "Precisión", "Estado"].map(h => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-slate-400 uppercase tracking-wider">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500 text-sm">
                    No hay proyectos en el período seleccionado
                  </td>
                </tr>
              )}
              {filtered.map(p => {
                const prelim = p.quotes.find(q => q.kind === "PRELIMINAR");
                const final  = p.quotes.find(q => q.kind === "FINAL");
                const cotizados   = prelim?.vehicleCount ?? 0;
                const proyectados = p.projectedUnits;
                const reales      = final?.vehicleCount ?? null;

                let precision: number | null = null;
                if (proyectados && reales !== null) {
                  const max = Math.max(proyectados, reales);
                  const min = Math.min(proyectados, reales);
                  precision = max > 0 ? Math.round((min / max) * 100) : 100;
                }

                const stageLabel: Record<string, string> = {
                  preliminar: "Preliminar", compra_real: "Compra Real",
                  aprobada: "Aprobada", rechazada: "Rechazada", vencida: "Vencida",
                };
                const stageBadge: Record<string, string> = {
                  preliminar:  "bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-300",
                  compra_real: "bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300",
                  aprobada:    "bg-green-100 text-green-700 dark:bg-green-500/20 dark:text-green-300",
                  rechazada:   "bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-300",
                  vencida:     "bg-yellow-100 text-yellow-700 dark:bg-yellow-500/20 dark:text-yellow-300",
                };

                return (
                  <tr key={p.id} className="border-b border-dark-border/50 hover:bg-white/3 transition-colors">
                    <td className="px-4 py-3 text-white font-medium max-w-48 truncate">{p.name}</td>
                    <td className="px-4 py-3 text-slate-300">{p.client?.name ?? "—"}</td>
                    <td className="px-4 py-3 text-blue-300 font-semibold">{cotizados}</td>
                    <td className="px-4 py-3">
                      {proyectados !== null
                        ? <span className="text-indigo-300 font-semibold">{proyectados}</span>
                        : <span className="text-slate-600 text-xs">Sin dato</span>}
                    </td>
                    <td className="px-4 py-3">
                      {reales !== null
                        ? <span className="text-green-300 font-semibold">{reales}</span>
                        : <span className="text-slate-600 text-xs">Pendiente</span>}
                    </td>
                    <td className="px-4 py-3">
                      {precision !== null
                        ? <span className={`font-bold ${precisionColor(precision)}`}>{precision}%</span>
                        : <span className="text-slate-600 text-xs">—</span>}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${stageBadge[p.stage] ?? "bg-slate-700 text-slate-300"}`}>
                        {stageLabel[p.stage] ?? p.stage}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Ranking vendedores (admin/jefatura) */}
      {isAdminOrJefatura && sellerRanking.length > 0 && (
        <div className="bg-glass-gradient backdrop-blur-xl border border-dark-border rounded-2xl shadow-glass overflow-hidden">
          <div className="px-6 py-4 border-b border-dark-border">
            <h3 className="font-semibold text-white">Precisión por Vendedor</h3>
            <p className="text-xs text-slate-500 mt-0.5">Calculado sobre proyectos con compra real registrada</p>
          </div>
          <div className="divide-y divide-dark-border/50">
            {sellerRanking.map((row, i) => (
              <div key={i} className="px-6 py-4 flex items-center gap-4">
                <span className="text-slate-500 text-sm w-5 text-center">{i + 1}</span>
                <div className="flex-1">
                  <p className="text-white font-medium text-sm">{row.name}</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Proyectó {row.proyectados} · Vendió {row.reales}
                    {row.proyConReal > 0 && ` · ${row.proyConReal} proyecto(s) cerrado(s)`}
                  </p>
                </div>
                <div className="text-right">
                  {row.precision !== null ? (
                    <>
                      <span className={`text-2xl font-bold ${precisionColor(row.precision)}`}>{row.precision}%</span>
                      <div className="mt-1 h-1.5 w-28 bg-slate-700 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            row.precision >= 80 ? "bg-green-400" : row.precision >= 60 ? "bg-yellow-400" : "bg-red-400"
                          }`}
                          style={{ width: `${row.precision}%` }}
                        />
                      </div>
                    </>
                  ) : (
                    <span className="text-slate-500 text-sm">Sin cierres</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
