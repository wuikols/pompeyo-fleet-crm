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
} from "lucide-react";
import {
  ResponsiveContainer,
  ComposedChart,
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
  if (abs >= 1_000_000) return `$${(value / 1_000_000).toFixed(1)}M`;
  if (abs >= 1_000) return `$${(value / 1_000).toFixed(0)}K`;
  return `$${value}`;
};

const MONTH_LABELS = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];

type Client = { id: string; name: string; status: string; createdAt?: string };
type Opportunity = {
  id: string;
  amount: number;
  probability: number;
  stage: string;
  createdAt: string;
  updatedAt: string;
  client?: { id: string; name: string } | null;
  companyName?: string | null;
  activities?: Activity[];
};
type Activity = {
  id: string;
  type: string;
  description: string;
  date: string;
  client?: { id: string; name: string } | null;
  opportunity?: { id: string; client?: { id: string; name: string } | null } | null;
};
type QuoteProject = {
  id: string;
  folio: string;
  status: string;
  amount: number;
  vehicleCount: number;
  dateISO?: string;
  date?: string;
  client?: { id: string; name: string } | null;
};

export default function DashboardPage() {
  const router = useRouter();
  const { user } = useAuth();
  const [isNewClientModalOpen, setIsNewClientModalOpen] = useState(false);

  const [clients, setClients] = useState<Client[]>([]);
  const [opps, setOpps] = useState<Opportunity[]>([]);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [quotes, setQuotes] = useState<QuoteProject[]>([]);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const fetchAll = useCallback(async () => {
    try {
      const [cRes, oRes, aRes, qRes] = await Promise.all([
        fetch("/api/clients").then((r) => (r.ok ? r.json() : [])),
        fetch("/api/opportunities").then((r) => (r.ok ? r.json() : [])),
        fetch("/api/activities").then((r) => (r.ok ? r.json() : [])),
        fetch("/api/quote-projects").then((r) => (r.ok ? r.json() : [])),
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
  }, []);

  useEffect(() => {
    fetchAll();
    // Refresco automático cada 30s para reflejar nuevos clientes/oportunidades
    const intervalId = setInterval(fetchAll, 30_000);
    // También refrescar al volver a la pestaña
    const onVisible = () => {
      if (document.visibilityState === "visible") fetchAll();
    };
    const onFocus = () => fetchAll();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onFocus);
    return () => {
      clearInterval(intervalId);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onFocus);
    };
  }, [fetchAll]);

  // ── KPIs derivados de datos reales ──
  const kpis = useMemo(() => {
    const activeOpps = opps.filter((o) => o.stage !== "FRACASADO");
    const oppsValue = activeOpps.reduce((s, o) => s + (o.amount || 0), 0);

    const wonOpps = opps.filter((o) => o.stage === "ORDEN_COMPRA");
    const finishedOpps = opps.filter((o) => o.stage === "ORDEN_COMPRA" || o.stage === "FRACASADO");
    const conversion = finishedOpps.length > 0 ? (wonOpps.length / finishedOpps.length) * 100 : 0;

    // Vehículos en facturación = suma de vehicleCount de cotizaciones aprobadas
    const vehiclesBilling = quotes
      .filter((q) => q.status === "aprobada")
      .reduce((s, q) => s + (q.vehicleCount || 0), 0);

    // Prospectos activos = oportunidades en PROSPECTO o REUNION_REALIZADA
    const prospects = opps.filter((o) =>
      ["PROSPECTO", "REUNION_REALIZADA", "COTIZACION_ENVIADA", "NEGOCIACION"].includes(o.stage)
    ).length;

    // Tiempo prom. cierre — días entre createdAt y updatedAt de ORDEN_COMPRA
    const closeDurations = wonOpps
      .map((o) => {
        const c = new Date(o.createdAt).getTime();
        const u = new Date(o.updatedAt).getTime();
        return Math.max(0, Math.round((u - c) / (1000 * 60 * 60 * 24)));
      })
      .filter((d) => d > 0);
    const avgClose = closeDurations.length > 0
      ? Math.round(closeDurations.reduce((s, d) => s + d, 0) / closeDurations.length)
      : 0;

    // Cotizaciones vencidas (status "vencida"); si no existe ese status, contar las enviadas con >30 días
    const now = Date.now();
    const overdueQuotes = quotes.filter((q) => {
      if (q.status === "vencida") return true;
      if (q.status === "enviada" && q.dateISO) {
        const sent = new Date(q.dateISO).getTime();
        return now - sent > 1000 * 60 * 60 * 24 * 30;
      }
      return false;
    }).length;

    return { oppsValue, vehiclesBilling, prospects, conversion, avgClose, overdueQuotes };
  }, [opps, quotes]);

  const kpiCards = [
    { title: "Gestión de Oportunidades", value: compactCLP(kpis.oppsValue), tooltip: CLP(kpis.oppsValue), icon: Wallet, color: "text-corporate-blue", bg: "bg-corporate-blue/10" },
    { title: "Vehículos en Facturación", value: `${kpis.vehiclesBilling} ${kpis.vehiclesBilling === 1 ? "Unidad" : "Unidades"}`, icon: Car, color: "text-green-400", bg: "bg-green-400/10" },
    { title: "Prospectos Activos", value: String(kpis.prospects), icon: Building2, color: "text-corporate-orange", bg: "bg-corporate-orange/10" },
    { title: "Conversión", value: `${kpis.conversion.toFixed(1)}%`, icon: TrendingUp, color: "text-purple-400", bg: "bg-purple-400/10" },
    { title: "Tiempo Prom. Cierre", value: kpis.avgClose > 0 ? `${kpis.avgClose} Días` : "—", icon: Clock, color: "text-blue-400", bg: "bg-blue-400/10" },
    { title: "Cotizaciones Vencidas", value: String(kpis.overdueQuotes), icon: AlertCircle, color: "text-red-400", bg: "bg-red-400/10" },
  ];

  // ── Datos del gráfico (mes a mes del año en curso) ──
  const chartData = useMemo(() => {
    const year = new Date().getFullYear();
    const base = MONTH_LABELS.map((label, idx) => ({
      mes: label,
      monthIdx: idx,
      proyectado: 0,
      real: 0,
    }));
    opps.forEach((o) => {
      const d = new Date(o.createdAt);
      if (d.getFullYear() !== year) return;
      const m = d.getMonth();
      if (o.stage !== "FRACASADO") {
        base[m].proyectado += (o.amount || 0) * ((o.probability || 0) / 100);
      }
      if (o.stage === "ORDEN_COMPRA") {
        base[m].real += o.amount || 0;
      }
    });
    return base;
  }, [opps]);

  // ── Próximas actividades reales (futuro o sin fecha, ordenadas) ──
  const upcomingActivities = useMemo(() => {
    const now = Date.now();
    return activities
      .filter((a) => {
        const t = new Date(a.date).getTime();
        return !isNaN(t) && t >= now - 1000 * 60 * 60 * 6; // incluye las últimas 6h
      })
      .slice() // copy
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

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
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
          <button
            onClick={() => fetchAll()}
            className="p-2 rounded-lg border border-dark-border text-slate-400 hover:text-white hover:border-corporate-blue transition-colors"
            title="Actualizar"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? "animate-spin" : ""}`} />
          </button>
          <button
            onClick={() => router.push("/negocios")}
            className="px-5 py-2.5 bg-corporate-blue hover:bg-corporate-blueDark text-white rounded-lg font-medium shadow-[0_0_15px_rgba(0,77,230,0.4)] transition-all"
          >
            Nueva Oportunidad
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-6">
        {kpiCards.map((kpi, index) => (
          <div key={index} className="bg-glass-gradient backdrop-blur-xl border border-dark-border rounded-2xl p-5 shadow-glass hover:-translate-y-1 transition-transform duration-300">
            <div className="flex items-center justify-between mb-4">
              <div className={`p-3 rounded-xl ${kpi.bg}`}>
                <kpi.icon className={`w-6 h-6 ${kpi.color}`} />
              </div>
            </div>
            <h3 className="text-slate-400 text-sm font-medium">{kpi.title}</h3>
            <p
              className="text-2xl font-semibold text-slate-100 mt-1"
              title={(kpi as any).tooltip}
            >
              {kpi.value}
            </p>
          </div>
        ))}
      </div>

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
                <ComposedChart data={chartData} margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148, 163, 184, 0.15)" />
                  <XAxis dataKey="mes" stroke="#94a3b8" fontSize={12} />
                  <YAxis stroke="#94a3b8" fontSize={12} tickFormatter={(v) => compactCLP(Number(v))} width={70} />
                  <Tooltip
                    contentStyle={{ background: "#0f172a", border: "1px solid #334155", borderRadius: 8, color: "#f8fafc" }}
                    formatter={(value: any) => CLP(Number(value))}
                  />
                  <Legend wrapperStyle={{ color: "#cbd5e1", fontSize: 12 }} />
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
            ) : (
              upcomingActivities.map((act) => {
                const clientName = act.client?.name || act.opportunity?.client?.name || "Sin cliente";
                const clientId = act.client?.id || act.opportunity?.client?.id;
                const content = (
                  <div className="flex items-start gap-4 p-3 rounded-xl hover:bg-dark-surface/80 transition-colors border border-transparent hover:border-dark-border cursor-pointer">
                    <div className="w-10 h-10 rounded-full bg-corporate-orange/20 flex items-center justify-center shrink-0">
                      <Calendar className="w-5 h-5 text-corporate-orange" />
                    </div>
                    <div className="min-w-0">
                      <h4 className="text-sm font-semibold text-white truncate">{act.type} · {clientName}</h4>
                      <p className="text-xs text-slate-400 mt-1">{formatActDate(act.date)}</p>
                      {act.description && (
                        <p className="text-xs text-slate-500 mt-0.5 truncate">{act.description}</p>
                      )}
                    </div>
                  </div>
                );
                return clientId ? (
                  <Link key={act.id} href={`/clientes/${clientId}`}>{content}</Link>
                ) : (
                  <div key={act.id}>{content}</div>
                );
              })
            )}
          </div>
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
            const res = await fetch("/api/clients", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(payload),
            });
            if (res.ok && user) {
              try {
                const created = await res.clone().json();
                if (created?.id) {
                  localStorage.setItem(`crm_creator_${created.id}`, JSON.stringify({
                    name: user.name, email: user.email, phone: user.phone ?? "",
                  }));
                }
              } catch {}
              setIsNewClientModalOpen(false);
              fetchAll();
            } else {
              const err = await res.json().catch(() => ({}));
              alert(err.error || "Error al guardar el cliente");
            }
          } catch (e) {
            console.error(e);
          }
        }}
      />
    </div>
  );
}
