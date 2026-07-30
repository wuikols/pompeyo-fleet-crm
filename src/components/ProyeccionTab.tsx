"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { RefreshCw, TrendingUp, Target, ShoppingCart, BarChart2, CalendarClock, ChevronDown, ChevronUp } from "lucide-react";

type Period = "dia" | "semana" | "mes" | "trimestre" | "rango";

type Quote = {
  id: string;
  kind: string;
  status: string;
  vehicleCount: number;
  amount: number;
};

type Project = {
  id: string;
  name: string;
  stage: string;
  dateISO: string;
  projectedUnits: number | null;
  estimatedPurchaseMonth: number | null;
  estimatedPurchaseYear: number | null;
  client: {
    id: string;
    name: string;
    creatorId?: string | null;
    ownerId?: string | null;
    creator?: { id: string; name: string } | null;
  };
  quotes: Quote[];
};

const MONTH_NAMES = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre",
];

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

const stageLabel: Record<string, string> = {
  vigente: "Vigente", compra_real: "Compra Real",
  rechazada: "Fracasada", vencida: "Vencida",
};
const stageBadge: Record<string, { bg: string; color: string }> = {
  vigente:  { bg: "rgba(59,130,246,0.15)", color: "#3b82f6" },
  compra_real: { bg: "rgba(34,197,94,0.15)",   color: "#16a34a" },
  rechazada:   { bg: "rgba(239,68,68,0.15)",   color: "#ef4444" },
  vencida:     { bg: "rgba(234,179,8,0.15)",   color: "#ca8a04" },
};

export default function ProyeccionTab() {
  const { user } = useAuth();
  const isAdminOrJefatura = user?.role === "Administrador" || user?.role === "Jefatura";

  const [projects, setProjects]   = useState<Project[]>([]);
  const [sellers,  setSellers]    = useState<{ id: string; name: string }[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  // Vista activa dentro de la pestaña Proyección
  const [view, setView] = useState<"resumen" | "calendario">("resumen");

  const [period,       setPeriod]       = useState<Period>("mes");
  const [sellerFilter, setSellerFilter] = useState<string>("");
  const [rangeStart,   setRangeStart]   = useState<string>(toInputDate(new Date(new Date().getFullYear(), new Date().getMonth(), 1)));
  const [rangeEnd,     setRangeEnd]     = useState<string>(toInputDate(new Date()));

  // Mes expandido en el calendario
  const [expandedKey, setExpandedKey] = useState<string | null>(null);

  // Años disponibles en el calendario
  const calendarYears = useMemo(() => {
    const now = new Date();
    return [now.getFullYear(), now.getFullYear() + 1];
  }, []);
  const [calendarYear, setCalendarYear] = useState<number>(() => new Date().getFullYear());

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

  // ── Filtros para la vista Resumen (filtran por dateISO de creación) ──────
  const [dateFrom, dateTo] = useMemo(() => {
    if (period === "rango") return [new Date(rangeStart + "T00:00:00"), new Date(rangeEnd + "T23:59:59")];
    const from = startOf[period === "trimestre" ? "trimestre" : period === "semana" ? "semana" : period === "mes" ? "mes" : "dia"]();
    return [from, new Date()];
  }, [period, rangeStart, rangeEnd]);

  const filtered = useMemo(() => {
    return projects.filter(p => {
      const date = new Date(p.dateISO);
      if (date < dateFrom || date > dateTo) return false;
      if (sellerFilter) {
        const sellerId = p.client?.ownerId || p.client?.creatorId;
        if (sellerId !== sellerFilter) return false;
      }
      
      // Filter out quotes with $0 amount or cancelled/expired status
      const prelim = p.quotes?.find(q => q.kind === "PRELIMINAR");
      if (prelim && prelim.amount === 0) return false;
      if (p.stage === "rechazada" || p.stage === "vencida" || p.stage === "perdida" || p.stage === "fracasada") return false;
      
      return true;
    });
  }, [projects, dateFrom, dateTo, sellerFilter]);

  // ── Proyectos para el Calendario (tienen fecha tentativa) ──────────────
  const calendarProjects = useMemo(() => {
    return projects.filter(p => {
      if (!p.estimatedPurchaseMonth || !p.estimatedPurchaseYear) return false;
      if (p.estimatedPurchaseYear !== calendarYear) return false;
      if (sellerFilter) {
        const sellerId = p.client?.ownerId || p.client?.creatorId;
        if (sellerId !== sellerFilter) return false;
      }
      
      // Filter out quotes with $0 amount or cancelled/expired status
      const prelim = p.quotes?.find(q => q.kind === "PRELIMINAR");
      if (prelim && prelim.amount === 0) return false;
      if (p.stage === "rechazada" || p.stage === "vencida" || p.stage === "perdida" || p.stage === "fracasada") return false;
      
      return true;
    });
  }, [projects, calendarYear, sellerFilter]);

  // Agrupados por mes
  const byMonth = useMemo(() => {
    const map = new Map<number, Project[]>();
    for (let m = 1; m <= 12; m++) map.set(m, []);
    for (const p of calendarProjects) {
      if (p.estimatedPurchaseMonth) {
        map.get(p.estimatedPurchaseMonth)!.push(p);
      }
    }
    return map;
  }, [calendarProjects]);

  // Total unidades proyectadas por mes (para el gráfico de barras inline)
  const monthTotals = useMemo(() => {
    return Array.from({ length: 12 }, (_, i) => {
      const projs = byMonth.get(i + 1) ?? [];
      return projs.reduce((acc, p) => acc + (p.projectedUnits ?? 0), 0);
    });
  }, [byMonth]);
  const maxMonthTotal = Math.max(...monthTotals, 1);

  // ── KPIs (Resumen) ────────────────────────────────────────────────────────
  const kpis = useMemo(() => {
    let cotizados = 0;
    let proyectados = 0;
    let reales = 0;
    let proyConReal = 0;
    let sumPrecision = 0;

    for (const p of filtered) {
      const prelim = p.quotes.find(q => q.kind === "PRELIMINAR");
      const final  = p.quotes.find(q => q.kind === "FINAL");

      cotizados   += prelim?.vehicleCount ?? 0;
      proyectados += p.projectedUnits ?? 0;
      reales      += final?.vehicleCount ?? 0;

      if (p.projectedUnits && final?.vehicleCount !== undefined) {
        proyConReal++;
        const max = Math.max(p.projectedUnits, final.vehicleCount);
        const min = Math.min(p.projectedUnits, final.vehicleCount);
        sumPrecision += max > 0 ? (min / max) * 100 : 100;
      }
    }

    const precision = proyConReal > 0 ? Math.round(sumPrecision / proyConReal) : null;
    return { cotizados, proyectados, reales, precision, proyConReal };
  }, [filtered]);

  // KPIs del calendario
  const calendarKpis = useMemo(() => {
    const conFecha = calendarProjects.length;
    const sinFecha = projects.filter(p =>
      (!p.estimatedPurchaseMonth || !p.estimatedPurchaseYear) &&
      p.stage === "preliminar"
    ).length;
    const totalUnidades = calendarProjects.reduce((acc, p) => acc + (p.projectedUnits ?? 0), 0);
    return { conFecha, sinFecha, totalUnidades };
  }, [calendarProjects, projects]);

  // ── Ranking vendedores ────────────────────────────────────────────────────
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

  const precColor = (v: number | null) =>
    v === null ? "var(--muted-text)" : v >= 80 ? "#16a34a" : v >= 60 ? "#ca8a04" : "#ef4444";

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="space-y-6">

      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight flex items-center gap-3" style={{ color: "var(--heading-text)" }}>
            <TrendingUp className="w-8 h-8 text-corporate-blue shrink-0" />
            Proyección de Ventas
          </h1>
          <p className="mt-1 text-sm capitalize" style={{ color: "var(--muted-text)" }}>
            {view === "resumen" ? periodLabel[period] : `Calendario ${calendarYear}`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {lastUpdated && (
            <span className="text-xs hidden md:inline-flex items-center gap-1.5" style={{ color: "var(--muted-text)" }}>
              <RefreshCw className="w-3 h-3" />
              {lastUpdated.toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" })}
            </span>
          )}
          <button
            onClick={fetchData}
            className="p-2 rounded-lg border border-dark-border transition-colors"
            style={{ color: "var(--muted-text)" }}
            title="Actualizar"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* Sub-tabs: Resumen / Calendario de Compras */}
      <div className="flex items-center gap-1 p-1 rounded-xl w-fit" style={{ background: "var(--card-bg)", border: "1px solid var(--card-border)" }}>
        {([
          { key: "resumen",    label: "Resumen", icon: BarChart2 },
          { key: "calendario", label: "Calendario de Compras", icon: CalendarClock },
        ] as { key: "resumen" | "calendario"; label: string; icon: React.ElementType }[]).map(t => (
          <button
            key={t.key}
            onClick={() => setView(t.key)}
            className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all"
            style={{
              background: view === t.key ? "#004de6" : "transparent",
              color: view === t.key ? "#fff" : "var(--muted-text)",
            }}
          >
            <t.icon className="w-4 h-4" />
            {t.label}
          </button>
        ))}
      </div>

      {/* ── Filtros comunes ── */}
      <div className="flex flex-wrap items-center gap-3">
        {view === "resumen" && (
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
        )}

        {view === "calendario" && (
          <div className="flex rounded-lg overflow-hidden border" style={{ borderColor: "var(--card-border)" }}>
            {calendarYears.map(y => (
              <button key={y} onClick={() => setCalendarYear(y)}
                className="px-4 py-1.5 text-xs font-semibold transition-all"
                style={{ background: calendarYear === y ? "#004de6" : "var(--card-bg)", color: calendarYear === y ? "#fff" : "var(--muted-text)" }}
              >
                {y}
              </button>
            ))}
          </div>
        )}

        {view === "resumen" && period === "rango" && (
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

      {/* ══════════════════════════════════════════════════════════════════════
          VISTA: RESUMEN
      ══════════════════════════════════════════════════════════════════════ */}
      {view === "resumen" && (
        <div className="space-y-6">
          {/* KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
            {[
              { label: "Pipeline Bruto",      value: kpis.cotizados,   sub: "unidades cotizadas",  icon: BarChart2,    iconColor: "#3b82f6", bg: "rgba(59,130,246,0.12)",  valColor: "#3b82f6" },
              { label: "Proyectado Vendedor", value: kpis.proyectados, sub: "unidades esperadas",  icon: Target,       iconColor: "#6366f1", bg: "rgba(99,102,241,0.12)",   valColor: "#6366f1" },
              { label: "Compra Real",         value: kpis.reales,      sub: "unidades vendidas",   icon: ShoppingCart, iconColor: "#22c55e", bg: "rgba(34,197,94,0.12)",    valColor: "#22c55e" },
              { label: "Precisión Promedio",
                value: kpis.precision !== null ? `${kpis.precision}%` : "—",
                sub: kpis.proyConReal > 0 ? `${kpis.proyConReal} proyecto(s) con cierre` : "Sin datos aún",
                icon: TrendingUp,
                iconColor: kpis.precision === null ? "#94a3b8" : kpis.precision >= 80 ? "#22c55e" : kpis.precision >= 60 ? "#eab308" : "#ef4444",
                bg: "rgba(245,158,11,0.12)",
                valColor: kpis.precision === null ? "var(--muted-text)" : kpis.precision >= 80 ? "#22c55e" : kpis.precision >= 60 ? "#eab308" : "#ef4444",
              },
            ].map((kpi, i) => (
              <div key={i} className="relative overflow-hidden bg-glass-gradient backdrop-blur-xl border border-dark-border rounded-[1.25rem] p-6 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300 ease-out group">
                <div className="flex items-center justify-between mb-3">
                  <div className="p-2.5 rounded-xl" style={{ background: kpi.bg }}>
                    <kpi.icon className="w-5 h-5" style={{ color: kpi.iconColor }} />
                  </div>
                </div>
                <p className="text-sm" style={{ color: "var(--muted-text)" }}>{kpi.label}</p>
                <p className="text-3xl font-bold mt-1" style={{ color: kpi.valColor }}>{kpi.value}</p>
                <p className="text-xs mt-1" style={{ color: "var(--muted-text)" }}>{kpi.sub}</p>
              </div>
            ))}
          </div>

          {/* Tabla + Ranking */}
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
            <div className="xl:col-span-2 bg-glass-gradient backdrop-blur-xl border border-dark-border rounded-2xl shadow-glass overflow-hidden">
              <div className="px-6 py-4 border-b border-dark-border">
                <h3 className="font-semibold" style={{ color: "var(--heading-text)" }}>Detalle de Proyectos</h3>
                <p className="text-xs mt-0.5" style={{ color: "var(--muted-text)" }}>{filtered.length} proyecto(s) en el período</p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-dark-border">
                      {["Proyecto", "Cliente", "Cotizados", "Proyectados", "Reales", "Precisión", "Estado"].map(h => (
                        <th key={h} className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--muted-text)" }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.length === 0 && (
                      <tr>
                        <td colSpan={7} className="px-4 py-8 text-center text-sm" style={{ color: "var(--muted-text)" }}>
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
                      const badge = stageBadge[p.stage] ?? { bg: "rgba(100,116,139,0.15)", color: "var(--muted-text)" };
                      return (
                        <tr key={p.id} className="border-b border-dark-border/50 transition-colors"
                          onMouseEnter={e => (e.currentTarget.style.background = "var(--sidebar-hover-bg)")}
                          onMouseLeave={e => (e.currentTarget.style.background = "transparent")}
                        >
                          <td className="px-4 py-3 font-medium max-w-48 truncate" style={{ color: "var(--heading-text)" }}>{p.name}</td>
                          <td className="px-4 py-3" style={{ color: "var(--foreground)" }}>{p.client?.name ?? "—"}</td>
                          <td className="px-4 py-3 font-semibold" style={{ color: "#3b82f6" }}>{cotizados}</td>
                          <td className="px-4 py-3">
                            {proyectados !== null
                              ? <span className="font-semibold" style={{ color: "#6366f1" }}>{proyectados}</span>
                              : <span className="text-xs" style={{ color: "var(--muted-text)" }}>Sin dato</span>}
                          </td>
                          <td className="px-4 py-3">
                            {reales !== null
                              ? <span className="font-semibold" style={{ color: "#16a34a" }}>{reales}</span>
                              : <span className="text-xs" style={{ color: "var(--muted-text)" }}>Pendiente</span>}
                          </td>
                          <td className="px-4 py-3">
                            {precision !== null
                              ? <span className="font-bold" style={{ color: precColor(precision) }}>{precision}%</span>
                              : <span className="text-xs" style={{ color: "var(--muted-text)" }}>—</span>}
                          </td>
                          <td className="px-4 py-3">
                            <span className="px-2 py-0.5 rounded-full text-xs font-medium" style={{ background: badge.bg, color: badge.color }}>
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

            {/* Ranking vendedores */}
            <div className="flex flex-col">
              {isAdminOrJefatura && sellerRanking.length > 0 ? (
                <div className="bg-glass-gradient backdrop-blur-xl border border-dark-border rounded-2xl shadow-glass overflow-hidden h-full">
                  <div className="px-6 py-4 border-b border-dark-border">
                    <h3 className="font-semibold" style={{ color: "var(--heading-text)" }}>Precisión por Vendedor</h3>
                    <p className="text-xs mt-0.5" style={{ color: "var(--muted-text)" }}>Calculado sobre proyectos con compra real registrada</p>
                  </div>
                  <div className="divide-y divide-dark-border/50">
                    {sellerRanking.map((row, i) => {
                      const pc = row.precision;
                      const pColor  = pc === null ? "var(--muted-text)" : pc >= 80 ? "#16a34a" : pc >= 60 ? "#ca8a04" : "#ef4444";
                      const barColor = pc === null ? "#94a3b8" : pc >= 80 ? "#22c55e" : pc >= 60 ? "#eab308" : "#ef4444";
                      return (
                        <div key={i} className="px-6 py-4 flex items-center gap-4">
                          <span className="text-sm w-5 text-center" style={{ color: "var(--muted-text)" }}>{i + 1}</span>
                          <div className="flex-1">
                            <p className="font-medium text-sm" style={{ color: "var(--heading-text)" }}>{row.name}</p>
                            <p className="text-xs mt-0.5" style={{ color: "var(--muted-text)" }}>
                              Proyectó {row.proyectados} · Vendió {row.reales}
                              {row.proyConReal > 0 && ` · ${row.proyConReal} proyecto(s) cerrado(s)`}
                            </p>
                          </div>
                          <div className="text-right">
                            {row.precision !== null ? (
                              <>
                                <span className="text-2xl font-bold" style={{ color: pColor }}>{row.precision}%</span>
                                <div className="mt-1 h-1.5 w-28 rounded-full overflow-hidden" style={{ background: "var(--card-border)" }}>
                                  <div className="h-full rounded-full transition-all" style={{ width: `${row.precision}%`, background: barColor }} />
                                </div>
                              </>
                            ) : (
                              <span className="text-sm" style={{ color: "var(--muted-text)" }}>Sin cierres</span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : isAdminOrJefatura ? (
                <div className="bg-glass-gradient backdrop-blur-xl border border-dark-border rounded-2xl shadow-glass p-6 flex items-center justify-center">
                  <p className="text-sm text-center" style={{ color: "var(--muted-text)" }}>Sin datos de precisión en el período</p>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════════
          VISTA: CALENDARIO DE COMPRAS
      ══════════════════════════════════════════════════════════════════════ */}
      {view === "calendario" && (
        <div className="space-y-6">

          {/* KPIs de calendario */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
            {[
              {
                label: "Proyectos con fecha tentativa",
                value: calendarKpis.conFecha,
                sub: `en ${calendarYear}`,
                icon: CalendarClock,
                iconColor: "#6366f1",
                bg: "rgba(99,102,241,0.12)",
                valColor: "#6366f1",
              },
              {
                label: "Unidades esperadas",
                value: calendarKpis.totalUnidades,
                sub: "suma de proyectados con fecha",
                icon: Target,
                iconColor: "#3b82f6",
                bg: "rgba(59,130,246,0.12)",
                valColor: "#3b82f6",
              },
              {
                label: "Sin fecha tentativa",
                value: calendarKpis.sinFecha,
                sub: "proyectos preliminares sin fecha",
                icon: ShoppingCart,
                iconColor: "#f59e0b",
                bg: "rgba(245,158,11,0.12)",
                valColor: "#f59e0b",
              },
            ].map((kpi, i) => (
              <div key={i} className="bg-glass-gradient backdrop-blur-xl border border-dark-border rounded-2xl p-5 shadow-glass">
                <div className="flex items-center justify-between mb-3">
                  <div className="p-2.5 rounded-xl" style={{ background: kpi.bg }}>
                    <kpi.icon className="w-5 h-5" style={{ color: kpi.iconColor }} />
                  </div>
                </div>
                <p className="text-sm" style={{ color: "var(--muted-text)" }}>{kpi.label}</p>
                <p className="text-3xl font-bold mt-1" style={{ color: kpi.valColor }}>{kpi.value}</p>
                <p className="text-xs mt-1" style={{ color: "var(--muted-text)" }}>{kpi.sub}</p>
              </div>
            ))}
          </div>

          {/* Grid de meses */}
          <div className="bg-glass-gradient backdrop-blur-xl border border-dark-border rounded-2xl shadow-glass overflow-hidden">
            <div className="px-6 py-4 border-b border-dark-border flex items-center justify-between">
              <div>
                <h3 className="font-semibold" style={{ color: "var(--heading-text)" }}>
                  Fechas Tentativas de Compra — {calendarYear}
                </h3>
                <p className="text-xs mt-0.5" style={{ color: "var(--muted-text)" }}>
                  Basado en el mes/año estimado ingresado al crear cada proyecto
                </p>
              </div>
              {calendarKpis.conFecha === 0 && (
                <span className="text-xs px-3 py-1 rounded-full" style={{ background: "rgba(245,158,11,0.12)", color: "#f59e0b" }}>
                  Sin proyectos con fecha en {calendarYear}
                </span>
              )}
            </div>

            <div className="divide-y divide-dark-border/50">
              {Array.from({ length: 12 }, (_, i) => {
                const monthNum = i + 1;
                const monthProjects = byMonth.get(monthNum) ?? [];
                const total = monthTotals[i];
                const barPct = maxMonthTotal > 0 ? (total / maxMonthTotal) * 100 : 0;
                const key = `${calendarYear}-${monthNum}`;
                const isExpanded = expandedKey === key;
                const isCurrentMonth = new Date().getMonth() + 1 === monthNum && new Date().getFullYear() === calendarYear;
                const isPast = calendarYear < new Date().getFullYear() ||
                  (calendarYear === new Date().getFullYear() && monthNum < new Date().getMonth() + 1);

                return (
                  <div key={monthNum}>
                    <button
                      className="w-full px-6 py-4 flex items-center gap-4 transition-colors text-left"
                      style={{ background: isExpanded ? "var(--sidebar-hover-bg)" : "transparent" }}
                      onMouseEnter={e => { if (!isExpanded) e.currentTarget.style.background = "var(--sidebar-hover-bg)"; }}
                      onMouseLeave={e => { if (!isExpanded) e.currentTarget.style.background = "transparent"; }}
                      onClick={() => setExpandedKey(isExpanded ? null : key)}
                    >
                      {/* Mes */}
                      <div className="w-28 shrink-0">
                        <div className="flex items-center gap-2">
                          {isCurrentMonth && (
                            <span className="w-2 h-2 rounded-full bg-blue-500 shrink-0" />
                          )}
                          <span
                            className="font-semibold text-sm"
                            style={{ color: isCurrentMonth ? "#3b82f6" : isPast ? "var(--muted-text)" : "var(--heading-text)" }}
                          >
                            {MONTH_NAMES[i]}
                          </span>
                        </div>
                        <p className="text-xs mt-0.5" style={{ color: "var(--muted-text)" }}>
                          {monthProjects.length} proyecto{monthProjects.length !== 1 ? "s" : ""}
                        </p>
                      </div>

                      {/* Barra inline */}
                      <div className="flex-1 flex items-center gap-3">
                        <div className="flex-1 h-2 rounded-full overflow-hidden" style={{ background: "var(--card-border)" }}>
                          <div
                            className="h-full rounded-full transition-all duration-500"
                            style={{
                              width: `${barPct}%`,
                              background: isCurrentMonth ? "#3b82f6" : isPast ? "#64748b" : "#6366f1",
                            }}
                          />
                        </div>
                        <span className="text-sm font-semibold w-12 text-right" style={{ color: total > 0 ? "var(--heading-text)" : "var(--muted-text)" }}>
                          {total > 0 ? total : "—"}
                        </span>
                        <span className="text-xs w-20" style={{ color: "var(--muted-text)" }}>
                          {total > 0 ? "unid. proy." : "sin datos"}
                        </span>
                      </div>

                      {/* Expandir */}
                      <div style={{ color: "var(--muted-text)" }}>
                        {isExpanded
                          ? <ChevronUp className="w-4 h-4" />
                          : <ChevronDown className="w-4 h-4" />}
                      </div>
                    </button>

                    {/* Proyectos expandidos */}
                    {isExpanded && (
                      <div className="px-6 pb-4 space-y-2">
                        {monthProjects.length === 0 ? (
                          <p className="text-sm py-2" style={{ color: "var(--muted-text)" }}>
                            No hay proyectos con fecha tentativa en {MONTH_NAMES[i]}
                          </p>
                        ) : (
                          <div className="overflow-x-auto rounded-xl border" style={{ borderColor: "var(--card-border)" }}>
                            <table className="w-full text-sm">
                              <thead>
                                <tr style={{ background: "var(--sidebar-hover-bg)" }}>
                                  {["Proyecto", "Cliente", "Vendedor", "Unid. Proyectadas", "Pipeline Bruto", "Estado"].map(h => (
                                    <th key={h} className="px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--muted-text)" }}>{h}</th>
                                  ))}
                                </tr>
                              </thead>
                              <tbody>
                                {monthProjects.map(p => {
                                  const prelim = p.quotes.find(q => q.kind === "PRELIMINAR");
                                  const badge = stageBadge[p.stage] ?? { bg: "rgba(100,116,139,0.15)", color: "var(--muted-text)" };
                                  return (
                                    <tr
                                      key={p.id}
                                      className="border-t transition-colors"
                                      style={{ borderColor: "var(--card-border)" }}
                                      onMouseEnter={e => (e.currentTarget.style.background = "var(--sidebar-hover-bg)")}
                                      onMouseLeave={e => (e.currentTarget.style.background = "transparent")}
                                    >
                                      <td className="px-4 py-3 font-medium max-w-48 truncate" style={{ color: "var(--heading-text)" }}>{p.name}</td>
                                      <td className="px-4 py-3" style={{ color: "var(--foreground)" }}>{p.client?.name ?? "—"}</td>
                                      <td className="px-4 py-3 text-xs" style={{ color: "var(--muted-text)" }}>
                                        {p.client?.creator?.name ?? "Sin asignar"}
                                      </td>
                                      <td className="px-4 py-3">
                                        {p.projectedUnits !== null
                                          ? <span className="font-bold" style={{ color: "#6366f1" }}>{p.projectedUnits}</span>
                                          : <span className="text-xs" style={{ color: "var(--muted-text)" }}>Sin dato</span>}
                                      </td>
                                      <td className="px-4 py-3 font-semibold" style={{ color: "#3b82f6" }}>
                                        {prelim?.vehicleCount ?? 0}
                                      </td>
                                      <td className="px-4 py-3">
                                        <span className="px-2 py-0.5 rounded-full text-xs font-medium" style={{ background: badge.bg, color: badge.color }}>
                                          {stageLabel[p.stage] ?? p.stage}
                                        </span>
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                              {/* Totales del mes */}
                              <tfoot>
                                <tr style={{ background: "var(--sidebar-hover-bg)", borderTop: "1px solid var(--card-border)" }}>
                                  <td colSpan={3} className="px-4 py-2 text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--muted-text)" }}>
                                    Total {MONTH_NAMES[i]}
                                  </td>
                                  <td className="px-4 py-2 font-bold" style={{ color: "#6366f1" }}>
                                    {monthProjects.reduce((a, p) => a + (p.projectedUnits ?? 0), 0)}
                                  </td>
                                  <td className="px-4 py-2 font-bold" style={{ color: "#3b82f6" }}>
                                    {monthProjects.reduce((a, p) => a + (p.quotes.find(q => q.kind === "PRELIMINAR")?.vehicleCount ?? 0), 0)}
                                  </td>
                                  <td />
                                </tr>
                              </tfoot>
                            </table>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
