"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Building2,
  Wallet,
  Car,
  TrendingUp,
  Clock,
  AlertCircle,
  BarChart3,
  Calendar,
  RefreshCw,
  Users,
  UserCheck,
  CalendarCheck,
  FileText,
} from "lucide-react";
import {
  ResponsiveContainer,
  ComposedChart,
  BarChart,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  Bar,
  Line,
} from "recharts";
import NewClientModal from "@/components/NewClientModal";
import { useAuth } from "@/context/AuthContext";

const CLP = (value: number) =>
  new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 }).format(value || 0);

const compactCLP = (value: number) => {
  if (!value) return "$0";
  const abs = Math.abs(value);
  if (abs >= 1_000_000_000) return `$${(value / 1_000_000_000).toFixed(1)}MM`;
  if (abs >= 1_000_000)     return `$${(value / 1_000_000).toFixed(1)}M`;
  if (abs >= 1_000)         return `$${(value / 1_000).toFixed(0)}K`;
  return `$${value}`;
};

const MONTH_LABELS = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];

type PipelinePeriod = "dia" | "semana" | "mes";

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

const MEETING_TYPES = new Set(["Reunión", "Visita", "Reunión presencial", "Reunión virtual", "Reunión Presencial", "Reunión Virtual"]);

export default function DashboardPage() {
  const router = useRouter();
  const { user } = useAuth();
  const isAdminOrJefatura = user?.role === "Administrador" || user?.role === "Jefatura";

  const [isNewClientModalOpen, setIsNewClientModalOpen] = useState(false);
  const [clients,    setClients]    = useState<Client[]>([]);
  const [opps,       setOpps]       = useState<Opportunity[]>([]);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [quotes,     setQuotes]     = useState<QuoteProject[]>([]);
  const [sellers,    setSellers]    = useState<any[]>([]);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [isLoading,   setIsLoading]   = useState(true);

  // Pipeline chart state
  const [pipelinePeriod,       setPipelinePeriod]       = useState<PipelinePeriod>("mes");
  const [pipelineSellerFilter, setPipelineSellerFilter] = useState<string>("");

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
    const intervalId = setInterval(fetchAll, 30_000);
    const onVisible = () => { if (document.visibilityState === "visible") fetchAll(); };
    const onFocus   = () => fetchAll();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onFocus);
    return () => {
      clearInterval(intervalId);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onFocus);
    };
  }, [fetchAll]);

  // ── KPIs ─────────────────────────────────────────────────────────────
  const kpis = useMemo(() => {
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const todayEnd = new Date(today); todayEnd.setDate(today.getDate() + 1);

    // Gestión de oportunidades del día
    const todayOppsValue = opps
      .filter(o => {
        const t = new Date(o.updatedAt).getTime();
        return t >= today.getTime() && t < todayEnd.getTime() && o.stage !== "FRACASADO";
      })
      .reduce((s, o) => s + (o.amount || 0), 0);

    // Vehículos en facturación = quoteProjects en stage "venta" o status "aprobada"
    const vehiclesBilling = quotes
      .filter(q => q.status === "aprobada")
      .reduce((s, q) => s + (q.vehicleCount || 0), 0);

    // Prospectos activos = clientes con al menos 1 actividad en los últimos 30 días
    const thirtyDaysAgo = Date.now() - 1000 * 60 * 60 * 24 * 30;
    const activeClientIds = new Set(
      activities
        .filter(a => new Date(a.date).getTime() >= thirtyDaysAgo)
        .map(a => a.client?.id || a.opportunity?.client?.id)
        .filter(Boolean)
    );
    const prospects = activeClientIds.size;

    // Conversión = clientes que completaron venta (stage ORDEN_COMPRA) / reuniones realizadas
    const wonOpps       = opps.filter(o => o.stage === "ORDEN_COMPRA");
    const finishedOpps  = opps.filter(o => o.stage === "ORDEN_COMPRA" || o.stage === "FRACASADO");
    const conversion    = finishedOpps.length > 0 ? (wonOpps.length / finishedOpps.length) * 100 : 0;

    // Tiempo prom. cierre
    const closeDurations = wonOpps
      .map(o => Math.max(0, Math.round((new Date(o.updatedAt).getTime() - new Date(o.createdAt).getTime()) / (1000 * 60 * 60 * 24))))
      .filter(d => d > 0);
    const avgClose = closeDurations.length > 0
      ? Math.round(closeDurations.reduce((s, d) => s + d, 0) / closeDurations.length)
      : 0;

    // Cotizaciones vencidas = status "vencida" o enviadas hace >30 días sin cerrar en mes actual
    const monthStart = new Date(today.getFullYear(), today.getMonth(), 1).getTime();
    const overdueQuotes = quotes.filter(q => {
      if (q.status === "vencida") return true;
      if ((q.status === "preliminar" || q.status === "enviada") && q.dateISO) {
        const sent = new Date(q.dateISO).getTime();
        return sent < monthStart; // de meses anteriores sin cerrar
      }
      return false;
    }).length;

    return { todayOppsValue, vehiclesBilling, prospects, conversion, avgClose, overdueQuotes };
  }, [opps, quotes, activities]);

  const kpiCards = [
    { title: "Oportunidades Hoy", value: kpis.todayOppsValue > 0 ? compactCLP(kpis.todayOppsValue) : `${opps.filter(o => o.stage !== "FRACASADO").length} activas`, tooltip: CLP(kpis.todayOppsValue), icon: Wallet, color: "text-corporate-blue", bg: "bg-corporate-blue/10" },
    { title: "Vehículos en Facturación", value: `${kpis.vehiclesBilling} ${kpis.vehiclesBilling === 1 ? "Unidad" : "Unidades"}`, icon: Car, color: "text-green-400", bg: "bg-green-400/10" },
    { title: "Prospectos Activos", value: String(kpis.prospects), icon: Building2, color: "text-corporate-orange", bg: "bg-corporate-orange/10" },
    { title: "Conversión", value: `${kpis.conversion.toFixed(1)}%`, icon: TrendingUp, color: "text-purple-400", bg: "bg-purple-400/10" },
    { title: "Tiempo Prom. Cierre", value: kpis.avgClose > 0 ? `${kpis.avgClose} Días` : "—", icon: Clock, color: "text-blue-400", bg: "bg-blue-400/10" },
    { title: "Cotizaciones Vencidas", value: String(kpis.overdueQuotes), icon: AlertCircle, color: "text-red-400", bg: "bg-red-400/10" },
  ];

  // ── Forecast vs Real (mes a mes) ──────────────────────────────────────
  const forecastChartData = useMemo(() => {
    const year = new Date().getFullYear();
    const base = MONTH_LABELS.map((label, idx) => ({ mes: label, monthIdx: idx, proyectado: 0, real: 0 }));
    opps.forEach(o => {
      const d = new Date(o.createdAt);
      if (d.getFullYear() !== year) return;
      const m = d.getMonth();
      if (o.stage !== "FRACASADO") base[m].proyectado += (o.amount || 0) * ((o.probability || 0) / 100);
      if (o.stage === "ORDEN_COMPRA") base[m].real += o.amount || 0;
    });
    return base;
  }, [opps]);

  // ── Pipeline de clientes por período ─────────────────────────────────
  const pipelineChartData = useMemo(() => {
    const now = new Date();

    // Determinar qué clientes mostrar
    const filteredClients: Client[] = (isAdminOrJefatura && pipelineSellerFilter)
      ? clients.filter(c => (c.ownerId || c.creatorId) === pipelineSellerFilter)
      : clients;

    const clientIdSet = new Set(filteredClients.map(c => c.id));

    const filteredActivities = activities.filter(a => {
      const cid = a.client?.id || a.opportunity?.client?.id;
      return cid && clientIdSet.has(cid);
    });
    const filteredQuotes = quotes.filter(q => q.client?.id && clientIdSet.has(q.client.id));

    // Generar períodos
    type Period = { label: string; start: number; end: number };
    let periods: Period[] = [];

    if (pipelinePeriod === "dia") {
      periods = Array.from({ length: 14 }, (_, i) => {
        const d = new Date(now); d.setDate(now.getDate() - (13 - i)); d.setHours(0, 0, 0, 0);
        const next = new Date(d); next.setDate(d.getDate() + 1);
        return { label: d.toLocaleDateString("es-CL", { day: "2-digit", month: "2-digit" }), start: d.getTime(), end: next.getTime() };
      });
    } else if (pipelinePeriod === "semana") {
      periods = Array.from({ length: 12 }, (_, i) => {
        const d = new Date(now); d.setDate(now.getDate() - (11 - i) * 7); d.setHours(0, 0, 0, 0);
        const wStart = new Date(d); wStart.setDate(d.getDate() - ((d.getDay() + 6) % 7));
        const wEnd = new Date(wStart); wEnd.setDate(wStart.getDate() + 7);
        return { label: `S-${wStart.toLocaleDateString("es-CL", { day: "2-digit", month: "2-digit" })}`, start: wStart.getTime(), end: wEnd.getTime() };
      });
    } else {
      periods = Array.from({ length: 12 }, (_, i) => {
        const d   = new Date(now.getFullYear(), now.getMonth() - (11 - i), 1);
        const next = new Date(d.getFullYear(), d.getMonth() + 1, 1);
        return { label: MONTH_LABELS[d.getMonth()], start: d.getTime(), end: next.getTime() };
      });
    }

    return periods.map(({ label, start, end }) => {
      // Nuevos = clientes creados en ese período
      const nuevos = filteredClients.filter(c => {
        const t = new Date(c.createdAt || 0).getTime();
        return t >= start && t < end;
      }).length;

      // Contactados = clientes con actividad en ese período
      const contactadosSet = new Set<string>();
      const reunionesSet   = new Set<string>();
      filteredActivities.forEach(a => {
        const t = new Date(a.date).getTime();
        if (t >= start && t < end) {
          const cid = a.client?.id || a.opportunity?.client?.id;
          if (cid) {
            contactadosSet.add(cid);
            if (MEETING_TYPES.has(a.type)) reunionesSet.add(cid);
          }
        }
      });

      // Cotización activa = clientes con cotización creada en ese período
      const cotizacionesSet = new Set<string>();
      filteredQuotes.forEach(q => {
        const t = new Date(q.createdAt || q.dateISO || 0).getTime();
        if (t >= start && t < end && q.client?.id) cotizacionesSet.add(q.client.id);
      });

      return {
        label,
        "Cliente Nuevo":         nuevos,
        "Contactado":            contactadosSet.size,
        "Reunión Agendada":      reunionesSet.size,
        "Cotización Activa":     cotizacionesSet.size,
      };
    });
  }, [pipelinePeriod, clients, activities, quotes, isAdminOrJefatura, pipelineSellerFilter]);

  // ── Actividades próximas ──────────────────────────────────────────────
  const upcomingActivities = useMemo(() => {
    const now = Date.now();
    return activities
      .filter(a => { const t = new Date(a.date).getTime(); return !isNaN(t) && t >= now - 1000 * 60 * 60 * 6; })
      .slice()
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
      .slice(0, 6);
  }, [activities]);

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

  const periodLabel = new Date().toLocaleDateString("es-CL", { month: "long", year: "numeric" });

  // Totales actuales para las tarjetas del pipeline
  const pipelineTotals = useMemo(() => {
    const filteredClients = (isAdminOrJefatura && pipelineSellerFilter)
      ? clients.filter(c => (c.ownerId || c.creatorId) === pipelineSellerFilter)
      : clients;
    const clientIdSet = new Set(filteredClients.map(c => c.id));
    const thirtyAgo = Date.now() - 1000 * 60 * 60 * 24 * 30;

    const contactadosSet = new Set<string>();
    const reunionesSet   = new Set<string>();
    activities.filter(a => new Date(a.date).getTime() >= thirtyAgo).forEach(a => {
      const cid = a.client?.id || a.opportunity?.client?.id;
      if (cid && clientIdSet.has(cid)) {
        contactadosSet.add(cid);
        if (MEETING_TYPES.has(a.type)) reunionesSet.add(cid);
      }
    });
    const cotizacionesSet = new Set(
      quotes.filter(q => q.client?.id && clientIdSet.has(q.client.id) && ["preliminar", "aprobada"].includes(q.status || ""))
        .map(q => q.client!.id)
    );
    return {
      nuevos: filteredClients.length,
      contactados: contactadosSet.size,
      reuniones: reunionesSet.size,
      cotizaciones: cotizacionesSet.size,
    };
  }, [clients, activities, quotes, isAdminOrJefatura, pipelineSellerFilter]);

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-3xl font-semibold text-white tracking-tight">Panel de Control Ejecutivo</h1>
          <p className="text-slate-400 mt-1 capitalize">Resumen comercial B2B — {periodLabel}</p>
        </div>
        <div className="flex items-center gap-3">
          {lastUpdated && (
            <span className="text-xs text-slate-500 hidden md:inline-flex items-center gap-1.5">
              <RefreshCw className="w-3 h-3" />
              Actualizado {lastUpdated.toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" })}
            </span>
          )}
          <button onClick={() => fetchAll()} className="p-2 rounded-lg border border-dark-border text-slate-400 hover:text-white hover:border-corporate-blue transition-colors" title="Actualizar">
            <RefreshCw className={`w-4 h-4 ${isLoading ? "animate-spin" : ""}`} />
          </button>
          <button onClick={() => router.push("/negocios")} className="px-5 py-2.5 bg-corporate-blue hover:bg-corporate-blueDark text-white rounded-lg font-medium shadow-[0_0_15px_rgba(0,77,230,0.4)] transition-all">
            Nueva Oportunidad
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
            <p className="text-2xl font-semibold text-slate-100 mt-1" title={(kpi as any).tooltip}>
              {kpi.value}
            </p>
          </div>
        ))}
      </div>

      {/* Forecast vs Real + Actividades */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-glass-gradient backdrop-blur-xl border border-dark-border rounded-2xl p-6 shadow-glass">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-lg font-semibold text-white">Proyección vs Real · {new Date().getFullYear()}</h2>
          </div>
          <div className="h-72 w-full">
            {opps.length === 0 ? (
              <div className="h-full w-full bg-dark-surface/50 rounded-xl border border-dashed border-dark-border flex flex-col items-center justify-center text-slate-500 gap-2">
                <BarChart3 className="w-8 h-8" />
                <p className="text-sm font-medium">Aún no hay oportunidades registradas</p>
                <p className="text-xs">Crea una oportunidad y los datos aparecerán aquí.</p>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={forecastChartData} margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148, 163, 184, 0.15)" />
                  <XAxis dataKey="mes" stroke="#94a3b8" fontSize={12} />
                  <YAxis stroke="#94a3b8" fontSize={12} tickFormatter={(v) => compactCLP(Number(v))} width={70} />
                  <Tooltip contentStyle={{ background: "var(--dropdown-bg)", border: "1px solid var(--card-border)", borderRadius: 8, color: "var(--heading-text)" }} formatter={(value: any) => CLP(Number(value))} />
                  <Legend wrapperStyle={{ color: "var(--muted-text)", fontSize: 12 }} />
                  <Bar dataKey="proyectado" name="Proyectado" fill="#004de6" radius={[4, 4, 0, 0]} />
                  <Line dataKey="real" name="Real (Orden de Compra)" stroke="#22c55e" strokeWidth={2.5} dot={{ r: 4 }} />
                </ComposedChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="bg-glass-gradient backdrop-blur-xl border border-dark-border rounded-2xl p-6 shadow-glass">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-lg font-semibold text-white">Próximas Actividades</h2>
            <Link href="/agenda" className="text-xs text-corporate-blueLight hover:text-corporate-blue transition-colors">Ver agenda</Link>
          </div>
          <div className="space-y-2">
            {upcomingActivities.length === 0 ? (
              <div className="py-10 px-3 text-center">
                <Calendar className="w-8 h-8 text-slate-600 mx-auto mb-2" />
                <p className="text-sm text-slate-400">Sin actividades programadas</p>
                <p className="text-xs text-slate-500 mt-1">Agenda gestiones desde la ficha de un cliente o desde Agenda.</p>
              </div>
            ) : upcomingActivities.map(act => {
              const clientName = act.client?.name || act.opportunity?.client?.name || "Sin cliente";
              const clientId   = act.client?.id   || act.opportunity?.client?.id;
              const content = (
                <div className="flex items-start gap-4 p-3 rounded-xl hover:bg-dark-surface/80 transition-colors border border-transparent hover:border-dark-border cursor-pointer">
                  <div className="w-10 h-10 rounded-full bg-corporate-orange/20 flex items-center justify-center shrink-0">
                    <Calendar className="w-5 h-5 text-corporate-orange" />
                  </div>
                  <div className="min-w-0">
                    <h4 className="text-sm font-semibold text-white truncate">{act.type} · {clientName}</h4>
                    <p className="text-xs text-slate-400 mt-1">{formatActDate(act.date)}</p>
                    {act.description && <p className="text-xs text-slate-500 mt-0.5 truncate">{act.description}</p>}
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

      {/* ── PIPELINE DE CLIENTES ──────────────────────────────────────── */}
      <div className="bg-glass-gradient backdrop-blur-xl border border-dark-border rounded-2xl p-6 shadow-glass">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <h2 className="text-lg font-semibold text-white">Evolución del Pipeline de Clientes</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {isAdminOrJefatura ? "Equipo completo o por ejecutivo" : "Tu cartera de clientes"}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {/* Filtro vendedor (solo admins) */}
            {isAdminOrJefatura && sellers.length > 0 && (
              <select
                value={pipelineSellerFilter}
                onChange={e => setPipelineSellerFilter(e.target.value)}
                className="text-sm rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all"
                style={{ background: "var(--input-bg)", border: "1px solid var(--card-border)", color: "var(--heading-text)" }}
              >
                <option value="">Todo el equipo</option>
                {sellers.map(s => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            )}
            {/* Selector período */}
            <div className="flex rounded-lg overflow-hidden border" style={{ borderColor: "var(--card-border)" }}>
              {(["dia", "semana", "mes"] as PipelinePeriod[]).map(p => (
                <button
                  key={p}
                  onClick={() => setPipelinePeriod(p)}
                  className="px-4 py-1.5 text-xs font-semibold transition-all"
                  style={{
                    background: pipelinePeriod === p ? "#004de6" : "var(--card-bg)",
                    color:      pipelinePeriod === p ? "#ffffff" : "var(--muted-text)",
                  }}
                >
                  {p === "dia" ? "Día" : p === "semana" ? "Semana" : "Mes"}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Tarjetas resumen (últimos 30 días) */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
          {[
            { label: "Clientes Nuevos",    value: pipelineTotals.nuevos,       icon: Users,        color: "text-corporate-blue",   bg: "bg-corporate-blue/10"   },
            { label: "Contactados",         value: pipelineTotals.contactados,  icon: UserCheck,    color: "text-green-400",         bg: "bg-green-400/10"        },
            { label: "Reunión Agendada",    value: pipelineTotals.reuniones,    icon: CalendarCheck, color: "text-corporate-orange", bg: "bg-corporate-orange/10" },
            { label: "Cotización Activa",   value: pipelineTotals.cotizaciones, icon: FileText,     color: "text-purple-400",        bg: "bg-purple-400/10"       },
          ].map((c, i) => (
            <div key={i} className="flex items-center gap-3 p-4 rounded-xl border" style={{ background: "var(--card-bg)", borderColor: "var(--card-border)" }}>
              <div className={`p-2.5 rounded-xl ${c.bg} shrink-0`}>
                <c.icon className={`w-5 h-5 ${c.color}`} />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-medium" style={{ color: "var(--muted-text)" }}>{c.label}</p>
                <p className="text-2xl font-bold" style={{ color: "var(--heading-text)" }}>{c.value}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Gráfico */}
        <div className="h-72 w-full">
          {clients.length === 0 ? (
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
                <Bar dataKey="Cliente Nuevo"     fill="#004de6" radius={[3, 3, 0, 0]} maxBarSize={24} />
                <Bar dataKey="Contactado"         fill="#22c55e" radius={[3, 3, 0, 0]} maxBarSize={24} />
                <Bar dataKey="Reunión Agendada"  fill="#ff5c00" radius={[3, 3, 0, 0]} maxBarSize={24} />
                <Bar dataKey="Cotización Activa" fill="#a855f7" radius={[3, 3, 0, 0]} maxBarSize={24} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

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
