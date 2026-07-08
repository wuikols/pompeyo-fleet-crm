"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Building2,
  Car,
  Calendar,
  RefreshCw,
  Users,
  UserCheck,
  CalendarCheck,
  FileText,
  Percent,
  LayoutDashboard,
  KanbanSquare,
  TrendingUp,
} from "lucide-react";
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
import NewClientModal from "@/components/NewClientModal";
import NegociosTab from "@/components/NegociosTab";
import ProyeccionTab from "@/components/ProyeccionTab";
import { useAuth } from "@/context/AuthContext";

const MONTH_LABELS = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];

type Period = "dia" | "semana" | "mes" | "rango";

type Client = { id: string; name: string; status: string; createdAt?: string; creatorId?: string; ownerId?: string };
type Opportunity = {
  id: string; amount: number; probability: number; stage: string;
  createdAt: string; updatedAt: string;
  client?: { id: string; name: string } | null;
  companyName?: string | null;
  activities?: Activity[];
};
type Activity = {
  id: string; type: string; description: string; date: string;
  client?: { id: string; name: string } | null;
  opportunity?: { id: string; client?: { id: string; name: string } | null } | null;
};
type QuoteProject = {
  id: string; folio: string; status: string; amount: number; vehicleCount: number;
  dateISO?: string; date?: string; createdAt?: string;
  client?: { id: string; name: string } | null;
};

// Tipos de gestión que cuentan como reunión (incluye nombres nuevos y legados)
const MEETING_TYPES = new Set([
  "Reunión Terreno", "Reunión Sucursal", "Reunión OnLine",
  "Reunión", "Visita", "Reunión presencial", "Reunión Online", "Reunión Presencial",
  "Reunión en sucursal", "Reunión en terreno", "Reunión en piso", "Visita a terreno",
]);

const toInputDate = (d: Date) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};

export default function DashboardPage() {
  const router = useRouter();
  const { user } = useAuth();
  const isAdminOrJefatura = user?.role === "Administrador" || user?.role === "Jefatura";

  const [activeTab, setActiveTab] = useState<"panel" | "negocios" | "proyeccion">("panel");
  const [isNewClientModalOpen, setIsNewClientModalOpen] = useState(false);
  const [clients,    setClients]    = useState<Client[]>([]);
  const [opps,       setOpps]       = useState<Opportunity[]>([]);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [quotes,     setQuotes]     = useState<QuoteProject[]>([]);
  const [sellers,    setSellers]    = useState<any[]>([]);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [isLoading,   setIsLoading]   = useState(true);

  // ── Filtros globales del panel ────────────────────────────────────────
  const [period,       setPeriod]       = useState<Period>("dia");
  const [rangeStart,   setRangeStart]   = useState<string>(toInputDate(new Date(new Date().getFullYear(), new Date().getMonth(), 1)));
  const [rangeEnd,     setRangeEnd]     = useState<string>(toInputDate(new Date()));
  const [sellerFilter, setSellerFilter] = useState<string>("");
  // Mes seleccionado para el modo "mes" (año-mes, ej: "2026-06")
  const [selectedMonth, setSelectedMonth] = useState<string>(() => {
    const n = new Date();
    return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, "0")}`;
  });
  // Últimos 12 meses disponibles para el selector
  const availableMonths = useMemo(() => {
    const now = new Date();
    return Array.from({ length: 12 }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth() - (11 - i), 1);
      const value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const label = d.toLocaleDateString("es-CL", { month: "long", year: "numeric" });
      return { value, label };
    });
  }, []);

  // Fetch sellers list (admin/jefatura only)
  useEffect(() => {
    if (!isAdminOrJefatura) return;
    fetch("/api/users")
      .then(r => r.ok ? r.json() : [])
      .then(data => { if (Array.isArray(data)) setSellers(data); });
  }, [isAdminOrJefatura]);

  const fetchAll = useCallback(async () => {
    if (!user) return;
    const isVendedor = !isAdminOrJefatura;
    const clientsUrl = isVendedor ? `/api/clients?ownerId=${user.id}` : "/api/clients";

    try {
      const [cRes, oRes, aRes, qRes] = await Promise.all([
        fetch(clientsUrl).then(r => r.ok ? r.json() : []),
        fetch("/api/opportunities").then(r => r.ok ? r.json() : []),
        fetch("/api/activities").then(r => r.ok ? r.json() : []),
        fetch("/api/quote-projects").then(r => r.ok ? r.json() : []),
      ]);
      setClients(Array.isArray(cRes) ? cRes : []);
      setOpps(Array.isArray(oRes) ? oRes : []);
      setActivities(Array.isArray(aRes) ? aRes : []);
      setQuotes(Array.isArray(qRes) ? qRes : []);
      setLastUpdated(new Date());
    } catch (err) {
      console.error("Dashboard fetch error:", err);
    } finally {
      setIsLoading(false);
    }
  }, [user, isAdminOrJefatura]);

  useEffect(() => {
    fetchAll();
    const onVisible = () => { if (document.visibilityState === "visible") fetchAll(); };
    const onFocus   = () => fetchAll();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onFocus);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onFocus);
    };
  }, [fetchAll]);

  // ── Límites del período seleccionado ──────────────────────────────────
  const periodBounds = useMemo(() => {
    const now = new Date();
    if (period === "dia") {
      const start = new Date(now); start.setHours(0, 0, 0, 0);
      const end = new Date(start); end.setDate(start.getDate() + 1);
      return { start: start.getTime(), end: end.getTime() };
    }
    if (period === "semana") {
      const start = new Date(now); start.setHours(0, 0, 0, 0);
      start.setDate(start.getDate() - ((start.getDay() + 6) % 7)); // lunes
      const end = new Date(start); end.setDate(start.getDate() + 7);
      return { start: start.getTime(), end: end.getTime() };
    }
    if (period === "rango") {
      const start = new Date(rangeStart + "T00:00:00");
      const end   = new Date(rangeEnd + "T00:00:00"); end.setDate(end.getDate() + 1);
      return { start: start.getTime(), end: end.getTime() };
    }
    // mes: usa el mes seleccionado
    const [sy, sm] = selectedMonth.split("-").map(Number);
    const start = new Date(sy, sm - 1, 1);
    const end   = new Date(sy, sm, 1);
    return { start: start.getTime(), end: end.getTime() };
  }, [period, rangeStart, rangeEnd, selectedMonth]);

  // ── Alcance por rol / ejecutivo ───────────────────────────────────────
  // Vendedor: solo su propia cartera. Jefatura/Admin: todo o por ejecutivo.
  const scoped = useMemo(() => {
    const scopedClients: Client[] = (isAdminOrJefatura && sellerFilter)
      ? clients.filter(c => (c.ownerId || c.creatorId) === sellerFilter)
      : clients;
    const clientIdSet = new Set(scopedClients.map(c => c.id));
    const restrict = !isAdminOrJefatura || !!sellerFilter;

    const scopedActivities = restrict
      ? activities.filter(a => {
          const cid = a.client?.id || a.opportunity?.client?.id;
          return cid && clientIdSet.has(cid);
        })
      : activities;
    const scopedQuotes = restrict
      ? quotes.filter(q => q.client?.id && clientIdSet.has(q.client.id))
      : quotes;
    const scopedOpps = restrict
      ? opps.filter(o => o.client?.id && clientIdSet.has(o.client.id))
      : opps;

    return { clients: scopedClients, activities: scopedActivities, quotes: scopedQuotes, opps: scopedOpps, clientIdSet };
  }, [clients, activities, quotes, opps, isAdminOrJefatura, sellerFilter]);

  // ── KPIs del período ──────────────────────────────────────────────────
  const kpis = useMemo(() => {
    const { start, end } = periodBounds;
    const inBounds = (iso?: string) => {
      if (!iso) return false;
      const t = new Date(iso).getTime();
      return !isNaN(t) && t >= start && t < end;
    };

    // 1. Nuevos Clientes Ingresados = clientes creados en el período
    const nuevos = scoped.clients.filter(c => inBounds(c.createdAt)).length;

    // 2. Clientes Contactados = clientes con al menos 1 interacción en el período
    const contactadosSet = new Set<string>();
    // 4. Reuniones (agendadas y realizadas) en el período
    let reunionesAgendadas = 0;
    let reunionesRealizadas = 0;
    const now = Date.now();
    scoped.activities.forEach(a => {
      const t = new Date(a.date).getTime();
      if (isNaN(t) || t < start || t >= end) return;
      const cid = a.client?.id || a.opportunity?.client?.id;
      if (cid) contactadosSet.add(cid);
      if (MEETING_TYPES.has(a.type)) {
        if (t > now) reunionesAgendadas++;
        else reunionesRealizadas++;
      }
    });
    const contactados = contactadosSet.size;

    // 3. Contactabilidad = Contactados / Nuevos Ingresados (%)
    const contactabilidad = nuevos > 0 ? (contactados / nuevos) * 100 : 0;

    // 5. Cotizaciones Generadas = cotizaciones creadas en el período
    const cotizaciones = scoped.quotes.filter(q => inBounds(q.createdAt || q.dateISO)).length;

    // 6. Vehículos en Facturación = unidades de cotizaciones en compra real (estado actual)
    const vehiculos = scoped.quotes
      .filter(q => q.status === "compra_real")
      .reduce((s, q) => s + (q.vehicleCount || 0), 0);

    return { nuevos, contactados, contactabilidad, reunionesAgendadas, reunionesRealizadas, cotizaciones, vehiculos };
  }, [scoped, periodBounds]);

  const kpiCards = [
    { title: "Nuevos Clientes Ingresados", value: String(kpis.nuevos), icon: Users, color: "text-corporate-blue", bg: "bg-corporate-blue/10" },
    { title: "Clientes Contactados", value: String(kpis.contactados), icon: UserCheck, color: "text-green-400", bg: "bg-green-400/10" },
    { title: "Contactabilidad", value: `${kpis.contactabilidad.toFixed(1)}%`, icon: Percent, color: "text-purple-400", bg: "bg-purple-400/10" },
    { title: "Reuniones", value: "", icon: CalendarCheck, color: "text-corporate-orange", bg: "bg-corporate-orange/10", split: { agendadas: kpis.reunionesAgendadas, realizadas: kpis.reunionesRealizadas } },
    { title: "Cotizaciones Generadas", value: String(kpis.cotizaciones), icon: FileText, color: "text-blue-400", bg: "bg-blue-400/10" },
    { title: "Vehículos en Facturación", value: `${kpis.vehiculos} ${kpis.vehiculos === 1 ? "Unidad" : "Unidades"}`, icon: Car, color: "text-green-400", bg: "bg-green-400/10" },
  ];

  // ── Pipeline de clientes por período ─────────────────────────────────
  const pipelineChartData = useMemo(() => {
    const now = new Date();

    type ChartPeriod = { label: string; start: number; end: number };
    let periods: ChartPeriod[] = [];

    if (period === "dia") {
      // Horas del día actual (bloques de 2h: 00-02, 02-04 … 22-24)
      const today = new Date(now); today.setHours(0, 0, 0, 0);
      periods = Array.from({ length: 12 }, (_, i) => {
        const start = new Date(today); start.setHours(i * 2);
        const end   = new Date(today); end.setHours((i + 1) * 2);
        const h = String(i * 2).padStart(2, "0");
        return { label: `${h}h`, start: start.getTime(), end: end.getTime() };
      });
    } else if (period === "semana") {
      // Lunes a domingo de la semana actual
      const monday = new Date(now); monday.setHours(0, 0, 0, 0);
      monday.setDate(now.getDate() - ((now.getDay() + 6) % 7));
      const DAY_LABELS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
      periods = Array.from({ length: 7 }, (_, i) => {
        const d    = new Date(monday); d.setDate(monday.getDate() + i);
        const next = new Date(monday); next.setDate(monday.getDate() + i + 1);
        // Etiqueta con día y fecha ("Lun 22", "Mar 23", …) para ver el rango real.
        return { label: `${DAY_LABELS[i]} ${d.getDate()}`, start: d.getTime(), end: next.getTime() };
      });
    } else if (period === "rango") {
      // Días dentro del rango seleccionado (máx. 60 barras)
      const start = new Date(rangeStart + "T00:00:00");
      const end   = new Date(rangeEnd + "T00:00:00");
      const days  = Math.min(60, Math.max(1, Math.round((end.getTime() - start.getTime()) / 86_400_000) + 1));
      periods = Array.from({ length: days }, (_, i) => {
        const d = new Date(start); d.setDate(start.getDate() + i);
        const next = new Date(d); next.setDate(d.getDate() + 1);
        return { label: d.toLocaleDateString("es-CL", { day: "2-digit", month: "2-digit" }), start: d.getTime(), end: next.getTime() };
      });
    } else {
      // Modo mes: días del mes seleccionado
      const [sy, sm] = selectedMonth.split("-").map(Number);
      const daysInMonth = new Date(sy, sm, 0).getDate();
      periods = Array.from({ length: daysInMonth }, (_, i) => {
        const d    = new Date(sy, sm - 1, i + 1);
        const next = new Date(sy, sm - 1, i + 2);
        return { label: String(i + 1), start: d.getTime(), end: next.getTime() };
      });
    }

    return periods.map(({ label, start, end }) => {
      const nuevos = scoped.clients.filter(c => {
        const t = new Date(c.createdAt || 0).getTime();
        return t >= start && t < end;
      }).length;

      const contactadosSet = new Set<string>();
      const reunionesSet   = new Set<string>();
      scoped.activities.forEach(a => {
        const t = new Date(a.date).getTime();
        if (t >= start && t < end) {
          const cid = a.client?.id || a.opportunity?.client?.id;
          if (cid) {
            contactadosSet.add(cid);
            if (MEETING_TYPES.has(a.type)) reunionesSet.add(cid);
          }
        }
      });

      const cotizacionesSet = new Set<string>();
      scoped.quotes.forEach(q => {
        const t = new Date(q.createdAt || q.dateISO || 0).getTime();
        if (t >= start && t < end && q.client?.id) cotizacionesSet.add(q.client.id);
      });

      return {
        label,
        "Nuevos Clientes":         nuevos,
        "Contactados":             contactadosSet.size,
        "Reuniones":               reunionesSet.size,
        "Cotizaciones Generadas":  cotizacionesSet.size,
      };
    });
  }, [period, rangeStart, rangeEnd, selectedMonth, scoped]);

  // ── Filtro de actividades (solo admin/jefatura puede cambiar) ────────
  const [actSellerFilter, setActSellerFilter] = useState<string>("");

  // ── Actividades ordenadas más reciente → más antigua ─────────────────
  const upcomingActivities = useMemo(() => {
    let acts = scoped.activities;
    // Admin/jefatura puede filtrar por ejecutivo en actividades
    if (isAdminOrJefatura && actSellerFilter) {
      acts = acts.filter(a => {
        const cid = a.client?.id || a.opportunity?.client?.id;
        if (!cid) return false;
        const client = clients.find(c => c.id === cid);
        return client && (client.ownerId || client.creatorId) === actSellerFilter;
      });
    }
    return acts
      .filter(a => !isNaN(new Date(a.date).getTime()))
      .slice()
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .slice(0, 20);
  }, [scoped.activities, isAdminOrJefatura, actSellerFilter, clients]);

  const formatActDate = (iso: string) => {
    const d = new Date(iso);
    const today = new Date();
    const isToday = d.toDateString() === today.toDateString();
    const tomorrow = new Date(today); tomorrow.setDate(today.getDate() + 1);
    const isTomorrow = d.toDateString() === tomorrow.toDateString();
    const hh = d.toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" });
    if (isToday) return `Hoy, ${hh} hrs`;
    if (isTomorrow) return `Mañana, ${hh} hrs`;
    return d.toLocaleDateString("es-CL", { day: "2-digit", month: "short" }) + `, ${hh} hrs`;
  };

  const periodLabel = (() => {
    const dM = (d: Date) => d.toLocaleDateString("es-CL", { day: "2-digit", month: "short" });          // "22 jun"
    const dMY = (d: Date) => d.toLocaleDateString("es-CL", { day: "2-digit", month: "short", year: "numeric" }); // "28 jun 2026"
    if (period === "mes") {
      const [sy, sm] = selectedMonth.split("-").map(Number);
      return new Date(sy, sm - 1, 1).toLocaleDateString("es-CL", { month: "long", year: "numeric" });
    }
    if (period === "dia") {
      return `hoy · ${new Date().toLocaleDateString("es-CL", { weekday: "long", day: "2-digit", month: "short", year: "numeric" })}`;
    }
    if (period === "semana") {
      // Lunes a domingo de la semana en curso (mismo cálculo que el gráfico).
      const now = new Date(); now.setHours(0, 0, 0, 0);
      const monday = new Date(now); monday.setDate(now.getDate() - ((now.getDay() + 6) % 7));
      const sunday = new Date(monday); sunday.setDate(monday.getDate() + 6);
      return `semana en curso · ${dM(monday)} – ${dMY(sunday)}`;
    }
    // rango
    if (rangeStart && rangeEnd) {
      return `${dM(new Date(rangeStart + "T00:00:00"))} – ${dMY(new Date(rangeEnd + "T00:00:00"))}`;
    }
    return `${rangeStart} a ${rangeEnd}`;
  })();

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
      {/* ── Tabs ─────────────────────────────────────────────────────── */}
      <div className="flex gap-1 p-1 rounded-xl w-fit" style={{ background: "var(--card-bg)", border: "1px solid var(--card-border)" }}>
        {([
          { key: "panel",      label: "Panel general", icon: LayoutDashboard },
          { key: "negocios",   label: "Negocios",      icon: KanbanSquare },
          { key: "proyeccion", label: "Proyección",    icon: TrendingUp },
        ] as const).map(tab => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all duration-200 ${
              activeTab === tab.key
                ? "bg-corporate-blue text-white shadow-[0_0_12px_rgba(0,77,230,0.4)]"
                : "text-slate-400 hover:text-white hover:bg-white/5"
            }`}
          >
            <tab.icon className="w-4 h-4 shrink-0" />
            {tab.label}
          </button>
        ))}
      </div>

      {/* ── Tab: Negocios ─────────────────────────────────────────────── */}
      {activeTab === "negocios" && <NegociosTab />}

      {/* ── Tab: Proyección ───────────────────────────────────────────── */}
      {activeTab === "proyeccion" && <ProyeccionTab />}

      {/* ── Tab: Panel general ────────────────────────────────────────── */}
      {activeTab === "panel" && <>

      {/* Título del panel */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight flex items-center gap-3" style={{ color: "var(--heading-text)" }}>
            <LayoutDashboard className="w-8 h-8 text-corporate-blue shrink-0" />
            Panel de Control Ejecutivo
          </h1>
          <p className="text-sm mt-0.5 capitalize" style={{ color: "var(--muted-text)" }}>
            Resumen comercial B2B — {periodLabel}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {lastUpdated && (
            <span className="text-xs hidden md:inline-flex items-center gap-1.5" style={{ color: "var(--muted-text)" }}>
              <RefreshCw className="w-3 h-3" />
              Actualizado {lastUpdated.toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" })}
            </span>
          )}
          <button onClick={() => fetchAll()} className="p-2 rounded-lg border border-dark-border text-slate-400 hover:text-white hover:border-corporate-blue transition-colors" title="Actualizar">
            <RefreshCw className={`w-4 h-4 ${isLoading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-6">
        {kpiCards.map((kpi, index) => (
          <div key={index} className="bg-glass-gradient backdrop-blur-xl border border-dark-border rounded-2xl p-5 shadow-glass hover:-translate-y-1 transition-transform duration-300">
            <div className="flex items-center justify-between mb-4">
              <div className={`p-3 rounded-xl ${kpi.bg}`}>
                <kpi.icon className={`w-6 h-6 ${kpi.color}`} />
              </div>
            </div>
            <h3 className="text-slate-400 text-sm font-medium">{kpi.title}</h3>
            {(kpi as any).split ? (
              <div className="mt-1 flex items-baseline gap-3">
                <span className="text-2xl font-semibold text-slate-100">{(kpi as any).split.agendadas}</span>
                <span className="text-[11px] font-medium text-corporate-orange uppercase">Agendadas</span>
                <span className="text-2xl font-semibold text-slate-100">{(kpi as any).split.realizadas}</span>
                <span className="text-[11px] font-medium text-green-400 uppercase">Realizadas</span>
              </div>
            ) : (
              <p className="text-2xl font-semibold text-slate-100 mt-1">{kpi.value}</p>
            )}
          </div>
        ))}
      </div>

      {/* ── PIPELINE + ACTIVIDADES (lado a lado) ─────────────────────── */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">

        {/* Gráfico — ocupa 2/3 */}
        <div className="xl:col-span-2 bg-glass-gradient backdrop-blur-xl border border-dark-border rounded-2xl p-6 shadow-glass flex flex-col" style={{ minHeight: "300px", height: "calc(100vh - 420px)" }}>
          <div className="flex flex-col gap-3 mb-4 shrink-0">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold text-white">Evolución del Pipeline de Clientes</h2>
                <p className="text-xs text-slate-500 mt-0.5 capitalize">{periodLabel}</p>
              </div>
            </div>
            {/* Filtros del gráfico */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex rounded-lg overflow-hidden border" style={{ borderColor: "var(--card-border)" }}>
                {(["dia", "semana", "mes", "rango"] as Period[]).map(p => (
                  <button key={p} onClick={() => setPeriod(p)}
                    className="px-3 py-1 text-xs font-semibold transition-all"
                    style={{ background: period === p ? "#004de6" : "var(--card-bg)", color: period === p ? "#ffffff" : "var(--muted-text)" }}
                  >
                    {p === "dia" ? "Día" : p === "semana" ? "Semana" : p === "mes" ? "Mes" : "Rango"}
                  </button>
                ))}
              </div>
              {period === "mes" && (
                <select value={selectedMonth} onChange={e => setSelectedMonth(e.target.value)}
                  className="text-xs rounded-lg px-2 py-1 focus:outline-none focus:ring-2 focus:ring-corporate-blue capitalize"
                  style={{ background: "var(--input-bg)", border: "1px solid var(--card-border)", color: "var(--heading-text)" }}
                >
                  {availableMonths.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}
                </select>
              )}
              {period === "rango" && (
                <div className="flex items-center gap-1">
                  <input type="date" value={rangeStart} onChange={e => setRangeStart(e.target.value)}
                    className="text-xs rounded-lg px-2 py-1 focus:outline-none focus:ring-2 focus:ring-corporate-blue"
                    style={{ background: "var(--input-bg)", border: "1px solid var(--card-border)", color: "var(--heading-text)" }}
                  />
                  <span className="text-xs" style={{ color: "var(--muted-text)" }}>—</span>
                  <input type="date" value={rangeEnd} onChange={e => setRangeEnd(e.target.value)}
                    className="text-xs rounded-lg px-2 py-1 focus:outline-none focus:ring-2 focus:ring-corporate-blue"
                    style={{ background: "var(--input-bg)", border: "1px solid var(--card-border)", color: "var(--heading-text)" }}
                  />
                </div>
              )}
              {isAdminOrJefatura && sellers.length > 0 && (
                <select value={sellerFilter} onChange={e => setSellerFilter(e.target.value)}
                  className="text-xs rounded-lg px-2 py-1 focus:outline-none focus:ring-2 focus:ring-corporate-blue"
                  style={{ background: "var(--input-bg)", border: "1px solid var(--card-border)", color: "var(--heading-text)" }}
                >
                  <option value="">Todo el equipo</option>
                  {sellers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              )}
            </div>
          </div>

          <div className="flex-1 w-full min-h-0">
            {scoped.clients.length === 0 ? (
              <div className="h-full w-full bg-dark-surface/50 rounded-xl border border-dashed border-dark-border flex flex-col items-center justify-center text-slate-500 gap-2">
                <Building2 className="w-8 h-8" />
                <p className="text-sm font-medium">Aún no hay clientes registrados</p>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={pipelineChartData} margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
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
            )}
          </div>
        </div>

        {/* Actividades — ocupa 1/3 */}
        <div className="bg-glass-gradient backdrop-blur-xl border border-dark-border rounded-2xl p-6 shadow-glass flex flex-col" style={{ minHeight: "300px", height: "calc(100vh - 420px)" }}>
          <div className="flex flex-col gap-2 mb-3 shrink-0">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-white">Actividades</h2>
              <Link href="/agenda" className="text-xs text-corporate-blueLight hover:text-corporate-blue transition-colors">Ver agenda</Link>
            </div>
            {isAdminOrJefatura && sellers.length > 0 && (
              <select value={actSellerFilter} onChange={e => setActSellerFilter(e.target.value)}
                className="text-xs rounded-lg px-2 py-1 focus:outline-none focus:ring-2 focus:ring-corporate-blue w-full"
                style={{ background: "var(--input-bg)", border: "1px solid var(--card-border)", color: "var(--heading-text)" }}
              >
                <option value="">Todo el equipo</option>
                {sellers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            )}
          </div>
          <div className="flex flex-col gap-1 overflow-y-auto flex-1 min-h-0">
            {upcomingActivities.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center">
                <Calendar className="w-8 h-8 text-slate-600 mb-2" />
                <p className="text-sm text-slate-400">Sin actividades registradas</p>
              </div>
            ) : upcomingActivities.map(act => {
              const clientName = act.client?.name || act.opportunity?.client?.name || "Sin cliente";
              const clientId   = act.client?.id   || act.opportunity?.client?.id;
              const content = (
                <div className="flex items-start gap-3 p-2.5 rounded-xl hover:bg-dark-surface/80 transition-colors border border-transparent hover:border-dark-border cursor-pointer">
                  <div className="w-8 h-8 rounded-full bg-corporate-orange/20 flex items-center justify-center shrink-0">
                    <Calendar className="w-3.5 h-3.5 text-corporate-orange" />
                  </div>
                  <div className="min-w-0">
                    <h4 className="text-xs font-semibold text-white truncate">{act.type} · {clientName}</h4>
                    <p className="text-[11px] text-slate-400 mt-0.5">{formatActDate(act.date)}</p>
                    {act.description && <p className="text-[11px] text-slate-500 mt-0.5 truncate">{act.description}</p>}
                  </div>
                </div>
              );
              return clientId
                ? <Link key={act.id} href={`/clientes/${clientId}`}>{content}</Link>
                : <div key={act.id}>{content}</div>;
            })}
          </div>
        </div>

      </div>

      </> /* fin Tab: Panel general */}

      <NewClientModal
        isOpen={isNewClientModalOpen}
        onClose={() => setIsNewClientModalOpen(false)}
        currentUserId={user?.id}
        currentUserRole={user?.role}
        onSave={async (clientData: any) => {
          try {
            const payload = user?.id ? { ...clientData, userId: user.id } : clientData;
            const res = await fetch("/api/clients", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
            if (res.ok) { setIsNewClientModalOpen(false); fetchAll(); }
            else { const err = await res.json().catch(() => ({})); alert(err.error || "Error al guardar el cliente"); }
          } catch (e) { console.error(e); }
        }}
      />
    </div>
  );
}
