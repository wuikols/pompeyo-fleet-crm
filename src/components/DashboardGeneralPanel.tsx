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
  CheckCircle2,
  XCircle,
  AlertTriangle,
} from "lucide-react";
import PipelineChart from "@/components/PipelineChart";
import NewClientModal from "@/components/NewClientModal";
import KpiDetailModal from "@/components/KpiDetailModal";
import CustomSelect from "@/components/ui/CustomSelect";
import { useAuth } from "@/context/AuthContext";

const MONTH_LABELS = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];

type Period = "dia" | "semana" | "mes" | "rango";

type Client = { id: string; name: string; status: string; createdAt?: string; updatedAt?: string; creatorId?: string; ownerId?: string };
type Opportunity = {
  id: string; amount: number; probability: number; stage: string; description?: string;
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
type CadenceTouch = {
  id: string; touchNumber: number; expectedDate: string; status: string;
};
type ClientCadence = {
  id: string; status: string; clientId: string;
  client?: { id: string; name: string; ownerId: string };
  touches: CadenceTouch[];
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

export default function DashboardGeneralPanel() {
  const router = useRouter();
  const { user } = useAuth();
  const isAdminOrJefatura = user?.role === "Administrador" || user?.role === "Jefatura";

  const [isNewClientModalOpen, setIsNewClientModalOpen] = useState(false);
  const [kpiModalState, setKpiModalState] = useState<{isOpen: boolean; title: string; data: any[]; type: "clients" | "quotes" | "activities"}>({ isOpen: false, title: "", data: [], type: "clients" });
  const [clients,    setClients]    = useState<Client[]>([]);
  const [opps, setOpps] = useState<Opportunity[]>([]);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [quotes, setQuotes] = useState<any[]>([]);
  const [cadences, setCadences] = useState<any[]>([]);
  const [goals, setGoals] = useState<any[]>([]);
  const [schedules, setSchedules] = useState<any[]>([]);
  const [sellers,    setSellers]    = useState<any[]>([]);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [isLoading,   setIsLoading]   = useState(true);

  // ── Filtros globales del panel ────────────────────────────────────────
  const [period,       setPeriod]       = useState<Period>("mes");
  const [rangeStart,   setRangeStart]   = useState<string>(toInputDate(new Date(new Date().getFullYear(), new Date().getMonth(), 1)));
  const [rangeEnd,     setRangeEnd]     = useState<string>(toInputDate(new Date()));
  const [sellerFilter, setSellerFilter] = useState<string>("");
  const [cotsSellerFilter, setCotsSellerFilter] = useState<string>("");
  const [cotsPeriod, setCotsPeriod] = useState<Period>("mes");
  const [cotsRangeStart, setCotsRangeStart] = useState<string>(toInputDate(new Date(new Date().getFullYear(), new Date().getMonth(), 1)));
  const [cotsRangeEnd, setCotsRangeEnd] = useState<string>(toInputDate(new Date()));
  const [cotsSelectedMonth, setCotsSelectedMonth] = useState<string>(`${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, "0")}`);

  const [actPeriod, setActPeriod] = useState<Period>("mes");
  const [actRangeStart, setActRangeStart] = useState<string>(toInputDate(new Date(new Date().getFullYear(), new Date().getMonth(), 1)));
  const [actRangeEnd, setActRangeEnd] = useState<string>(toInputDate(new Date()));
  const [actSelectedMonth, setActSelectedMonth] = useState<string>(`${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, "0")}`);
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
      const [cRes, oRes, aRes, qRes, cadRes, gRes, sRes] = await Promise.all([
        fetch(clientsUrl).then(r => r.ok ? r.json() : []),
        fetch("/api/opportunities").then(r => r.ok ? r.json() : []),
        fetch("/api/activities").then(r => r.ok ? r.json() : []),
        fetch("/api/quote-projects").then(r => r.ok ? r.json() : []),
        fetch(isVendedor ? `/api/cadences?sellerId=${user.id}` : "/api/cadences").then(r => r.ok ? r.json() : []),
        fetch("/api/goals?month=" + (new Date().getMonth() + 1) + "&year=" + new Date().getFullYear()).then(r => r.ok ? r.json() : []),
        fetch("/api/schedule").then(r => r.ok ? r.json() : []),
      ]);
      setClients(Array.isArray(cRes) ? cRes : []);
      setOpps(Array.isArray(oRes) ? oRes : []);
      setActivities(Array.isArray(aRes) ? aRes : []);
      setQuotes(Array.isArray(qRes) ? qRes : []);
      setCadences(Array.isArray(cadRes) ? cadRes : []);
      // gRes trae TODAS las metas del mes (por ejecutivo y globales)
      setGoals(Array.isArray(gRes) ? gRes : []);
      setSchedules(Array.isArray(sRes) ? sRes : []);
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
    
    const restrict = !isAdminOrJefatura || !!sellerFilter;

    const scopedActivities = restrict
      ? activities.filter(a => (a as any).user?.id === sellerFilter || (a as any).userId === sellerFilter)
      : activities;

    const scopedQuotes = restrict
      ? quotes.filter(q => {
          const cli = q.client as any;
          if (!cli) return false;
          return cli.ownerId === sellerFilter || cli.creatorId === sellerFilter;
        })
      : quotes;

    const scopedOpps = restrict
      ? opps.filter(o => {
          const cli = o.client as any;
          if (!cli) return false;
          return cli.ownerId === sellerFilter || cli.creatorId === sellerFilter;
        })
      : opps;

    const scopedCadences = restrict
      ? cadences.filter(c => c.client?.ownerId === sellerFilter)
      : cadences;

    const scopedSchedules = restrict
      ? schedules.filter(s => s.assigneeId === sellerFilter || (s.client as any)?.ownerId === sellerFilter)
      : schedules;

    return { clients: scopedClients, activities: scopedActivities, quotes: scopedQuotes, opps: scopedOpps, cadences: scopedCadences, schedules: scopedSchedules };
  }, [clients, activities, quotes, opps, cadences, schedules, isAdminOrJefatura, sellerFilter]);

  // ── KPIs del período ──────────────────────────────────────────────────
  const kpis = useMemo(() => {
    const { start, end } = periodBounds;
    const inBounds = (iso?: string) => {
      if (!iso) return false;
      const t = new Date(iso).getTime();
      return !isNaN(t) && t >= start && t < end;
    };

    // 1. Nuevos Clientes Ingresados = clientes creados en el período
    const nuevosList = scoped.clients.filter(c => inBounds(c.createdAt));
    const nuevos = nuevosList.length;

    // 2. Clientes Contactados = clientes con al menos 1 interacción en el período
    const contactadosMap = new Map<string, any>();
    // 4. Reuniones (agendadas y realizadas) en el período
    const reunionesList: Activity[] = [];
    let reunionesAgendadas = 0;
    let reunionesRealizadas = 0;
    const nowTime = Date.now();
    scoped.activities.forEach(a => {
      const t = new Date(a.date).getTime();
      if (isNaN(t) || t < start || t >= end) return;
      const cid = a.client?.id || a.opportunity?.client?.id;
      if (cid) {
         contactadosMap.set(cid, a.client || a.opportunity?.client || { id: cid, name: "Cliente" });
      }
      if (MEETING_TYPES.has(a.type)) {
        reunionesList.push(a);
        // Toda actividad registrada es considerada "Realizada/Finalizada"
        reunionesRealizadas++;
      }
    });
    const contactadosList = Array.from(contactadosMap.values());
    const contactados = contactadosList.length;

    // Tambien contar reuniones agendadas del schedule
    scoped.schedules.forEach((s: any) => {
      const t = new Date(`${s.date}T${s.time || "00:00"}:00`).getTime();
      if (isNaN(t) || t < start || t >= end) return;
      if (MEETING_TYPES.has(s.type)) {
        if (s.status === "pendiente") {
          reunionesList.push({ ...s, date: `${s.date}T${s.time || "00:00"}:00`, isSchedule: true });
          reunionesAgendadas++;
        } else if (s.status === "completada") {
          // If we count it here, avoid double-counting if an activity was also created
          if (!reunionesList.some(a => a.type === s.type && new Date(a.date).toISOString().split('T')[0] === s.date && (a.client?.id === s.clientId || a.opportunity?.client?.id === s.clientId))) {
            reunionesList.push({ ...s, date: `${s.date}T${s.time || "00:00"}:00`, isSchedule: true, isCompleted: true });
            reunionesRealizadas++;
          }
        }
      }
    });

    // 3. Contactabilidad = Contactados / Total de Clientes en Cartera (%)
    const totalCartera = scoped.clients.length;
    const contactabilidad = totalCartera > 0 ? (contactados / totalCartera) * 100 : 0;

    // 5. Cotizaciones Generadas = cotizaciones creadas en el período
    const cotizacionesList = scoped.quotes.filter(q => inBounds(q.createdAt || q.dateISO));
    const cotizaciones = cotizacionesList.length;

    const getActiveQuote = (project: any) => {
      const qs = project.quotes || [];
      return qs.find((q: any) => q.kind === "FINAL") || qs.find((q: any) => q.kind === "PRELIMINAR");
    };

    let vehiculos = 0;
    const vehiculosList: any[] = [];
    let facturados = 0;
    const facturadosList: any[] = [];

    scoped.quotes.forEach(q => {
      // Filtrar cotizaciones por el periodo para "Venta Vigente" y "Facturado"
      const t = new Date(q.createdAt || q.dateISO).getTime();
      if (isNaN(t) || t < start || t >= end) return;

      const st = q.status || (q as any).stage;
      if (st === "compra_real") {
        const aq = getActiveQuote(q);
        const count = aq?.vehicles?.reduce((acc: number, v: any) => acc + (v.tipo === "Adicional" ? 0 : (v.cantidad || 0)), 0) || aq?.vehicleCount || 0;
        vehiculos += count;
        if (count > 0) vehiculosList.push(q);
      } else if (st === "facturado") {
        const aq = getActiveQuote(q);
        const count = aq?.vehicles?.reduce((acc: number, v: any) => acc + (v.tipo === "Adicional" ? 0 : (v.cantidad || 0)), 0) || aq?.vehicleCount || 0;
        facturados += count;
        if (count > 0) facturadosList.push(q);
      }
    });

    // KPIs para Vendedores
    let tareasPendientes = 0;
    let negociosActivos = 0;
    let cotizacionesPendientes = 0;

    scoped.activities.forEach(a => {
      const t = new Date(a.date).getTime();
      if (!isNaN(t) && t >= nowTime) tareasPendientes++;
    });

    scoped.opps.forEach(o => {
      if (o.stage !== "Cerrado Ganado" && o.stage !== "Cerrado Perdido" && o.stage !== "Perdido" && o.stage !== "Ganado") negociosActivos++;
    });

    let cotsVigentes = 0;
    let cotsVencidas = 0;
    let cotsVentaFutura = 0;
    let cotsCompraReal = 0;
    let cotsFracasadas = 0;

    scoped.quotes.forEach(q => {
      if (q.status !== "compra_real" && q.status !== "perdida" && q.status !== "cerrada" && q.status !== "rechazada") cotizacionesPendientes++;
    });

    const cotsRestrict = isAdminOrJefatura && cotsSellerFilter !== "";
    
    // Bounds for Cotizaciones
    let cotsStart = 0;
    let cotsEnd = Date.now();
    const cotsNow = new Date();
    if (cotsPeriod === "dia") {
      cotsStart = new Date(cotsNow.getFullYear(), cotsNow.getMonth(), cotsNow.getDate()).getTime();
      cotsEnd = cotsStart + 86400000;
    } else if (cotsPeriod === "semana") {
      const day = cotsNow.getDay(), diff = cotsNow.getDate() - day + (day === 0 ? -6 : 1);
      cotsStart = new Date(cotsNow.getFullYear(), cotsNow.getMonth(), diff).getTime();
      cotsEnd = cotsStart + 7 * 86400000;
    } else if (cotsPeriod === "mes") {
      const [sy, sm] = cotsSelectedMonth.split("-").map(Number);
      cotsStart = new Date(sy, sm - 1, 1).getTime();
      cotsEnd = new Date(sy, sm, 1).getTime();
    } else if (cotsPeriod === "rango") {
      cotsStart = new Date(cotsRangeStart).getTime();
      cotsEnd = new Date(cotsRangeEnd).getTime() + 86400000;
    }
    const cotsInBounds = (iso?: string) => {
      if (!iso) return false;
      const t = new Date(iso).getTime();
      return !isNaN(t) && t >= cotsStart && t < cotsEnd;
    };

    const cotsScopedQuotes = quotes.filter(q => {
      const cli = q.client as any;
      if (cotsRestrict && cli && cli.ownerId !== cotsSellerFilter && cli.creatorId !== cotsSellerFilter) return false;
      return cotsInBounds(q.createdAt || q.dateISO);
    });

    cotsScopedQuotes.forEach(q => {
      const st = q.status || (q as any).stage;
      if (st === "vigente" || st === "activa") cotsVigentes++;
      else if (st === "vencida") cotsVencidas++;
      else if (st === "venta_futura") cotsVentaFutura++;
      else if (st === "compra_real" || st === "cerrada") cotsCompraReal++;
      else if (st === "rechazada" || st === "perdida" || st === "fracasada") cotsFracasadas++;
      else {
          if (q.dateISO || q.date) {
             const d = new Date(q.dateISO || q.date!);
             if (d.getTime() < nowTime) cotsVencidas++;
             else cotsVigentes++;
          } else {
             cotsVigentes++;
          }
      }
    });

    return { nuevos, nuevosList, contactados, contactadosList, contactabilidad, reunionesAgendadas, reunionesRealizadas, reunionesList, cotizaciones, cotizacionesList, vehiculos, vehiculosList, facturados, facturadosList, tareasPendientes, negociosActivos, cotizacionesPendientes, cotsVigentes, cotsVencidas, cotsVentaFutura, cotsCompraReal, cotsFracasadas };
  }, [scoped, periodBounds, isAdminOrJefatura, cotsSellerFilter, cotsPeriod, cotsSelectedMonth, cotsRangeStart, cotsRangeEnd, clients, quotes]);

  // ── Metas activas según filtro de ejecutivo ──────────────────────────
  // Si hay un ejecutivo seleccionado → sus metas individuales
  // Si no hay filtro → suma de metas de todos los ejecutivos (meta sucursal)
  const activeGoals = useMemo(() => {
    const METRICS = ["nuevos_clientes", "reuniones", "contactabilidad", "cotizaciones", "cierres", "cumplimiento_cadencia"];
    const result: Record<string, number> = {};

    if (sellerFilter) {
      // Metas individuales del ejecutivo seleccionado
      const userGoals = goals.filter((g: any) => g.userId === sellerFilter);
      METRICS.forEach((m) => {
        const g = userGoals.find((g: any) => g.metric === m);
        result[m] = g ? g.targetValue : 0;
      });
    } else {
      // Sin filtro: sumar metas de todos los ejecutivos con userId
      const withUser = goals.filter((g: any) => g.userId);
      METRICS.forEach((m) => {
        result[m] = withUser
          .filter((g: any) => g.metric === m)
          .reduce((acc: number, g: any) => acc + g.targetValue, 0);
      });
    }

    return result;
  }, [goals, sellerFilter]);

  const kpiCards = isAdminOrJefatura ? [
    { title: "Nuevos Clientes Ingresados", value: String(kpis.nuevos), icon: Users, color: "text-corporate-blue", bg: "bg-corporate-blue/10", data: kpis.nuevosList, type: "clients" },
    { title: "Clientes Contactados", value: String(kpis.contactados), icon: UserCheck, color: "text-green-400", bg: "bg-green-400/10", data: kpis.contactadosList, type: "clients" },
    { title: "Contactabilidad", value: `${kpis.contactabilidad.toFixed(1)}%`, icon: Percent, color: "text-purple-400", bg: "bg-purple-400/10" },
    { title: "Reuniones", value: "", icon: CalendarCheck, color: "text-corporate-orange", bg: "bg-corporate-orange/10", split: { agendadas: kpis.reunionesAgendadas, finalizadas: kpis.reunionesRealizadas }, data: kpis.reunionesList, type: "activities" },
    { title: "Cotizaciones Generadas", value: String(kpis.cotizaciones), icon: FileText, color: "text-blue-400", bg: "bg-blue-400/10", data: kpis.cotizacionesList, type: "quotes" },
    { title: "Venta Vigente", value: `${kpis.vehiculos} ${kpis.vehiculos === 1 ? "Unidad" : "Unidades"}`, icon: Car, color: "text-green-400", bg: "bg-green-400/10", data: kpis.vehiculosList, type: "quotes" },
    { title: "Facturado", value: `${kpis.facturados} ${kpis.facturados === 1 ? "Unidad" : "Unidades"}`, icon: Car, color: "text-purple-400", bg: "bg-purple-400/10", data: kpis.facturadosList, type: "quotes" },
  ] : [
    { title: "Tareas Pendientes (Próximas)", value: String(kpis.tareasPendientes), icon: CalendarCheck, color: "text-corporate-orange", bg: "bg-corporate-orange/10" },
    { title: "Negocios Activos", value: String(kpis.negociosActivos), icon: KanbanSquare, color: "text-blue-400", bg: "bg-blue-400/10" },
    { title: "Cotizaciones Abiertas", value: String(kpis.cotizacionesPendientes), icon: FileText, color: "text-purple-400", bg: "bg-purple-400/10" },
    { title: "Nuevos Clientes (Periodo)", value: String(kpis.nuevos), icon: Users, color: "text-corporate-blue", bg: "bg-corporate-blue/10", data: kpis.nuevosList, type: "clients" },
    { title: "Contactabilidad", value: `${kpis.contactabilidad.toFixed(1)}%`, icon: Percent, color: "text-emerald-400", bg: "bg-emerald-400/10" },
    { title: "Venta Vigente", value: `${kpis.vehiculos}`, icon: Car, color: "text-green-400", bg: "bg-green-400/10", data: kpis.vehiculosList, type: "quotes" },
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

  // ── Actividades filtradas por periodo ──
  const upcomingActivities = useMemo(() => {
    let acts = scoped.activities;
    if (isAdminOrJefatura && actSellerFilter) {
      acts = acts.filter(a => (a as any).user?.id === actSellerFilter || (a as any).userId === actSellerFilter);
    }
    
    let actStart = 0;
    let actEnd = Date.now();
    const actNow = new Date();
    if (actPeriod === "dia") {
      actStart = new Date(actNow.getFullYear(), actNow.getMonth(), actNow.getDate()).getTime();
      actEnd = actStart + 86400000;
    } else if (actPeriod === "semana") {
      const day = actNow.getDay(), diff = actNow.getDate() - day + (day === 0 ? -6 : 1);
      actStart = new Date(actNow.getFullYear(), actNow.getMonth(), diff).getTime();
      actEnd = actStart + 7 * 86400000;
    } else if (actPeriod === "mes") {
      const [sy, sm] = actSelectedMonth.split("-").map(Number);
      actStart = new Date(sy, sm - 1, 1).getTime();
      actEnd = new Date(sy, sm, 1).getTime();
    } else if (actPeriod === "rango") {
      actStart = new Date(actRangeStart).getTime();
      actEnd = new Date(actRangeEnd).getTime() + 86400000;
    }
    
    return acts
      .filter(a => {
         const t = new Date(a.date).getTime();
         return !isNaN(t) && t >= actStart && t < actEnd;
      })
      .slice()
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .slice(0, 20);
  }, [scoped.activities, isAdminOrJefatura, actSellerFilter, actPeriod, actSelectedMonth, actRangeStart, actRangeEnd]);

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

  // ── Alertas de Cadencia ──
  const cadencesAlerts = useMemo(() => {
    const nowTime = Date.now();
    const alerts: { cadenceId: string; clientName: string; clientId: string; touchNumber: number; expectedDate: string }[] = [];
    
    scoped.cadences.forEach(cad => {
      // Buscar el toque activo (el primero no completado)
      const sortedTouches = [...(cad.touches || [])].sort((a, b) => a.touchNumber - b.touchNumber);
      const currentTouch = sortedTouches.find(t => !t.completedAt);
      if (currentTouch) {
         const expected = new Date(currentTouch.scheduledDate).getTime();
         if (expected < nowTime) {
            alerts.push({
               cadenceId: cad.id,
               clientName: cad.client?.name || "Sin cliente",
               clientId: cad.clientId,
               touchNumber: currentTouch.touchNumber,
               expectedDate: currentTouch.scheduledDate
            });
         }
      }
    });

    return alerts.sort((a, b) => new Date(a.expectedDate).getTime() - new Date(b.expectedDate).getTime());
  }, [scoped.cadences]);
  // ── Alertas Generales (Altura 2) ──
  const generalAlerts = useMemo(() => {
    const alerts: any[] = [];
    const nowTime = Date.now();
    const thirtyDaysAgo = nowTime - 30 * 86400000;
    const ninetyDaysAgo = nowTime - 90 * 86400000;

    // Negocios estancados > 30 días
    scoped.opps.forEach(o => {
      if (o.stage !== "Cerrado Ganado" && o.stage !== "Cerrado Perdido" && o.stage !== "Ganado" && o.stage !== "Perdido") {
        const lastUpdate = new Date(o.updatedAt || o.createdAt).getTime();
        if (lastUpdate < thirtyDaysAgo) {
          const title = o.description || o.client?.name || o.companyName || "Oportunidad";
          alerts.push({ id: o.id, type: "stalled_deal", title: title, desc: "Sin movimiento > 30 días", link: `/negocios/${o.id}`, date: lastUpdate });
        }
      }
    });

    // Clientes sin contacto > 90 días
    scoped.clients.forEach(c => {
      const lastContact = c.updatedAt ? new Date(c.updatedAt).getTime() : (c.createdAt ? new Date(c.createdAt).getTime() : Date.now());
      if (lastContact < ninetyDaysAgo) {
        alerts.push({ id: c.id, type: "forgotten_client", title: c.name, desc: "Sin contacto > 90 días", link: `/clientes/${c.id}`, date: lastContact });
      }
    });

    // Cotizaciones por vencer (asumiendo 30 días de validez desde creación, alerta a los 7 días de vencer)
    scoped.quotes.forEach(q => {
       const st = q.status || (q as any).stage;
       if (st === "vigente" || st === "activa" || (!st && (q.dateISO || q.date))) {
          const creationDate = new Date(q.createdAt || q.dateISO || q.date).getTime();
          const validUntil = creationDate + 30 * 86400000; // 30 días
          const daysLeft = (validUntil - nowTime) / 86400000;
          if (daysLeft > 0 && daysLeft <= 7) {
            alerts.push({ id: q.id, type: "expiring_quote", title: `Cotización ${q.client?.name || "Sin cliente"}`, desc: `Vence en ${Math.ceil(daysLeft)} días`, link: `/cotizaciones`, date: validUntil });
          }
       }
    });

    return alerts.sort((a, b) => a.date - b.date);
  }, [scoped]);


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
      {/* Título del panel */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight capitalize" style={{ color: "var(--heading-text)" }}>
            Resumen de Actividad
          </h2>
          <p className="text-sm mt-0.5 capitalize" style={{ color: "var(--muted-text)" }}>
            Período: {periodLabel}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {lastUpdated && (
            <span className="text-xs hidden md:inline-flex items-center gap-1.5" style={{ color: "var(--muted-text)" }}>
              <RefreshCw className="w-3 h-3" />
              Actualizado {lastUpdated.toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" })}
            </span>
          )}
          <button onClick={() => fetchAll()} className="p-2 rounded-lg border hover:text-corporate-blue transition-colors" style={{ borderColor: "var(--card-border)", color: "var(--muted-text)" }} title="Actualizar">
            <RefreshCw className={`w-4 h-4 ${isLoading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-6">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Columna izquierda: metas apiladas */}
          <div className="flex flex-col gap-4">

            {/* Tarjeta Relacional */}
            <div className="flex-1 backdrop-blur-xl border rounded-[1.25rem] p-4 shadow-sm transition-all duration-300" style={{ background: "var(--card-bg)", borderColor: "var(--card-border)" }}>
               <div className="flex items-center justify-between mb-3">
                 <h3 className="text-sm font-bold uppercase tracking-wider" style={{ color: "var(--muted-text)" }}>Metas Relacionales</h3>
                 {sellerFilter && (
                   <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-corporate-blue/10 text-corporate-blue font-semibold">
                     {sellers.find((s: any) => s.id === sellerFilter)?.name?.split(" ")[0] || "Exec"}
                   </span>
                 )}
               </div>
               <div className="space-y-3">
                  <div>
                     <div className="flex justify-between items-center mb-1">
                        <span className="text-xs" style={{ color: "var(--muted-text)" }}>Nuevos Clientes</span>
                        <span className="text-xs font-bold" style={{ color: "var(--heading-text)" }}>{kpis.nuevos}/{activeGoals["nuevos_clientes"] || 0}</span>
                     </div>
                     <div className="h-1.5 w-full bg-corporate-blue/10 rounded-full overflow-hidden">
                        <div className="h-full bg-corporate-blue transition-all duration-500" style={{ width: `${Math.min(100, (kpis.nuevos / Math.max(1, activeGoals["nuevos_clientes"] || 1)) * 100)}%` }}></div>
                     </div>
                  </div>
                  <div>
                     <div className="flex justify-between items-center mb-1">
                        <span className="text-xs" style={{ color: "var(--muted-text)" }}>Reuniones Realizadas</span>
                        <span className="text-xs font-bold" style={{ color: "var(--heading-text)" }}>{kpis.reunionesRealizadas}/{activeGoals["reuniones"] || 0}</span>
                     </div>
                     <div className="h-1.5 w-full bg-green-400/10 rounded-full overflow-hidden">
                        <div className="h-full bg-green-400 transition-all duration-500" style={{ width: `${Math.min(100, (kpis.reunionesRealizadas / Math.max(1, activeGoals["reuniones"] || 1)) * 100)}%` }}></div>
                     </div>
                  </div>
                  <div>
                     <div className="flex justify-between items-center mb-1">
                        <span className="text-xs" style={{ color: "var(--muted-text)" }}>Contactabilidad</span>
                        <span className="text-xs font-bold" style={{ color: "var(--heading-text)" }}>{kpis.contactabilidad.toFixed(0)}%/{activeGoals["contactabilidad"] || 0}%</span>
                     </div>
                     <div className="h-1.5 w-full bg-purple-400/10 rounded-full overflow-hidden">
                        <div className="h-full bg-purple-400 transition-all duration-500" style={{ width: `${Math.min(100, (kpis.contactabilidad / Math.max(1, activeGoals["contactabilidad"] || 1)) * 100)}%` }}></div>
                     </div>
                  </div>
               </div>
            </div>

            {/* Tarjeta Transaccional */}
            <div className="flex-1 backdrop-blur-xl border rounded-[1.25rem] p-4 shadow-sm transition-all duration-300" style={{ background: "var(--card-bg)", borderColor: "var(--card-border)" }}>
               <div className="flex items-center justify-between mb-3">
                 <h3 className="text-sm font-bold uppercase tracking-wider" style={{ color: "var(--muted-text)" }}>Metas Transaccionales</h3>
                 {sellerFilter && (
                   <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-emerald-400/10 text-emerald-400 font-semibold">
                     {sellers.find((s: any) => s.id === sellerFilter)?.name?.split(" ")[0] || "Exec"}
                   </span>
                 )}
               </div>
               <div className="space-y-3">
                  <div>
                     <div className="flex justify-between items-center mb-1">
                        <span className="text-xs" style={{ color: "var(--muted-text)" }}>Cotizaciones Generadas</span>
                        <span className="text-xs font-bold" style={{ color: "var(--heading-text)" }}>{kpis.cotizaciones}/{activeGoals["cotizaciones"] || 0}</span>
                     </div>
                     <div className="h-1.5 w-full bg-blue-400/10 rounded-full overflow-hidden">
                        <div className="h-full bg-blue-400 transition-all duration-500" style={{ width: `${Math.min(100, (kpis.cotizaciones / Math.max(1, activeGoals["cotizaciones"] || 1)) * 100)}%` }}></div>
                     </div>
                  </div>
                  <div>
                     <div className="flex justify-between items-center mb-1">
                        <span className="text-xs" style={{ color: "var(--muted-text)" }}>Negocios Cerrados (Unidades)</span>
                        <span className="text-xs font-bold" style={{ color: "var(--heading-text)" }}>{kpis.facturados + kpis.vehiculos}/{activeGoals["cierres"] || 0}</span>
                     </div>
                     <div className="h-1.5 w-full bg-emerald-400/10 rounded-full overflow-hidden">
                        <div className="h-full bg-emerald-400 transition-all duration-500" style={{ width: `${Math.min(100, ((kpis.facturados + kpis.vehiculos) / Math.max(1, activeGoals["cierres"] || 1)) * 100)}%` }}></div>
                     </div>
                  </div>
               </div>
            </div>

          </div>

          {/* Columna Centro: Negocios en Riesgo */}
          <div className="backdrop-blur-xl border rounded-[1.25rem] p-4 shadow-sm transition-all duration-300" style={{ background: "var(--card-bg)", borderColor: "var(--card-border)" }}>
            <div className="flex items-center gap-2 mb-3">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
              <h3 className="text-sm font-bold uppercase tracking-wider" style={{ color: "var(--muted-text)" }}>Negocios en Riesgo</h3>
              <span className="ml-auto text-[10px] text-amber-400 font-semibold">Sin movimiento +15 días</span>
            </div>
            {(() => {
              const nowMs = Date.now();
              const fifteenDaysAgo = nowMs - 15 * 86400000;
              const riskOpps = scoped.opps
                .filter(o =>
                  o.stage !== "Cerrado Ganado" && o.stage !== "Cerrado Perdido" &&
                  o.stage !== "Ganado" && o.stage !== "Perdido" &&
                  new Date(o.updatedAt || o.createdAt).getTime() < fifteenDaysAgo
                )
                .sort((a, b) => new Date(a.updatedAt || a.createdAt).getTime() - new Date(b.updatedAt || b.createdAt).getTime())
                .slice(0, 5);

              if (riskOpps.length === 0) {
                return (
                  <div className="flex flex-col items-center justify-center h-24 gap-1">
                    <CheckCircle2 className="w-5 h-5 text-green-400" />
                    <p className="text-xs font-medium text-green-400">Sin negocios en riesgo</p>
                  </div>
                );
              }

              return (
                <div className="space-y-1.5">
                  {riskOpps.map(o => {
                    const lastUpdate = new Date(o.updatedAt || o.createdAt);
                    const daysStalled = Math.floor((nowMs - lastUpdate.getTime()) / 86400000);
                    const clientName = o.client?.name || o.companyName || "Sin cliente";
                    const title = o.description || clientName;
                    return (
                      <Link key={o.id} href={`/negocios/${o.id}`} className="flex items-center gap-3 p-2 rounded-lg hover:bg-amber-400/5 transition-colors group">
                        <div className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0" />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-semibold truncate group-hover:text-amber-400 transition-colors" style={{ color: "var(--heading-text)" }}>{title}</p>
                          <p className="text-[10px]" style={{ color: "var(--muted-text)" }}>{clientName} · {o.stage}</p>
                        </div>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${daysStalled > 30 ? "bg-red-400/10 text-red-400" : "bg-amber-400/10 text-amber-400"}`}>
                          {daysStalled}d
                        </span>
                      </Link>
                    );
                  })}
                </div>
              );
            })()}
          </div>

          {/* Columna Derecha: Vehículos más cotizados */}
          <div className="backdrop-blur-xl border rounded-[1.25rem] p-4 shadow-sm transition-all duration-300" style={{ background: "var(--card-bg)", borderColor: "var(--card-border)" }}>
            <div className="flex items-center gap-2 mb-3">
              <Car className="w-4 h-4 text-corporate-blue shrink-0" />
              <h3 className="text-sm font-bold uppercase tracking-wider" style={{ color: "var(--muted-text)" }}>Vehículos Más Cotizados</h3>
            </div>
            {(() => {
              const vehicleCount: Record<string, { name: string; count: number; price: number }> = {};
              scoped.quotes.forEach((project: any) => {
                project.quotes?.forEach((q: any) => {
                  if (q.kind === "PRELIMINAR" && q.active) {
                    q.vehicles?.forEach((v: any) => {
                      const name = `${v.marca} ${v.modelo}`.trim();
                      if (!name) return;
                      if (!vehicleCount[name]) {
                        vehicleCount[name] = { name, count: 0, price: v.precioLista || 0 };
                      }
                      vehicleCount[name].count += v.cantidad || 1;
                      if ((v.precioLista || 0) > vehicleCount[name].price) {
                        vehicleCount[name].price = v.precioLista || 0;
                      }
                    });
                  }
                });
              });
              const topVehicles = Object.values(vehicleCount).sort((a, b) => b.count - a.count).slice(0, 5);
              
              if (topVehicles.length === 0) {
                return (
                  <div className="flex flex-col items-center justify-center h-24 gap-1">
                    <p className="text-xs font-medium" style={{ color: "var(--muted-text)" }}>Sin vehículos cotizados</p>
                  </div>
                );
              }
              
              return (
                <div className="space-y-1.5">
                  {topVehicles.map((v, i) => (
                    <div key={i} className="flex items-center justify-between p-2 rounded-lg hover:bg-corporate-blue/5 transition-colors group">
                      <div className="min-w-0 flex-1 flex items-center gap-3">
                        <div className="w-6 h-6 rounded-full bg-corporate-blue/10 flex items-center justify-center shrink-0">
                          <span className="text-[10px] font-bold text-corporate-blue">{i + 1}</span>
                        </div>
                        <p className="text-xs font-semibold truncate group-hover:text-corporate-blue transition-colors" style={{ color: "var(--heading-text)" }}>{v.name}</p>
                      </div>
                      <div className="flex flex-col items-end shrink-0 ml-2">
                        <span className="text-[11px] font-bold" style={{ color: "var(--heading-text)" }}>
                          {v.price > 0 ? new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP" }).format(v.price) : "-"}
                        </span>
                        <span className="text-[9px]" style={{ color: "var(--muted-text)" }}>{v.count} unid.</span>
                      </div>
                    </div>
                  ))}
                </div>
              );
            })()}
          </div>

        </div>

        {/* KPI Cards Originales */}
        <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-7 gap-4">
          {kpiCards.map((kpi, index) => (
            <div 
              key={index} 
              onClick={() => {
                if ((kpi as any).data && (kpi as any).type) {
                  setKpiModalState({ isOpen: true, title: kpi.title, data: (kpi as any).data, type: (kpi as any).type });
                }
              }}
              className={`rounded-xl p-4 transition-all duration-300 group ${((kpi as any).data && (kpi as any).type) ? "cursor-pointer hover:shadow-lg hover:-translate-y-1" : ""}`} 
              style={{ background: "var(--card-bg)", border: "1px solid var(--card-border)" }}
            >
              <div className="flex items-center gap-2 mb-2">
                <div className={`p-2 rounded-lg ${kpi.bg}`}>
                  <kpi.icon className={`w-4 h-4 ${kpi.color}`} />
                </div>
                <p className="text-xs font-medium uppercase tracking-wider" style={{ color: "var(--muted-text)" }}>{kpi.title}</p>
              </div>
              {(kpi as any).split ? (
                <div className="flex items-baseline gap-2 flex-wrap">
                  <span className="text-lg font-semibold" style={{ color: "var(--heading-text)" }}>{(kpi as any).split.agendadas}</span>
                  <span className="text-[10px] font-medium text-corporate-orange uppercase">Agend.</span>
                  <span className="text-lg font-semibold" style={{ color: "var(--heading-text)" }}>{(kpi as any).split.finalizadas}</span>
                  <span className="text-[10px] font-medium text-green-400 uppercase">Finaliz.</span>
                </div>
              ) : (
                <p className="text-lg font-semibold truncate" style={{ color: "var(--heading-text)" }}>{kpi.value}</p>
              )}
            </div>
          ))}
        </div>
      </div>


      {/* ── PIPELINE + COTIZACIONES (Height 3) ─────────────────────── */}

      <div className="grid grid-cols-1 xl:grid-cols-4 gap-6">

        {/* Gráfico — ocupa 3/4 */}
        <div className="xl:col-span-3 backdrop-blur-xl border rounded-[1.25rem] p-6 shadow-sm hover:shadow-lg transition-all duration-300 flex flex-col" style={{ background: "var(--card-bg)", borderColor: "var(--card-border)", minHeight: "350px", height: "450px" }}>

          <div className="flex flex-col gap-3 mb-4 shrink-0">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold" style={{ color: "var(--heading-text)" }}>Evolución del Pipeline de Clientes</h2>
                <p className="text-xs mt-0.5 capitalize" style={{ color: "var(--muted-text)" }}>{periodLabel}</p>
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
                <CustomSelect 
                  value={selectedMonth} 
                  onChange={val => setSelectedMonth(val)}
                  options={availableMonths}
                  className="w-36"
                />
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
                <CustomSelect 
                  value={sellerFilter} 
                  onChange={val => setSellerFilter(val)}
                  options={[{value: "", label: "Todo el equipo"}, ...sellers.map(s => ({value: s.id, label: s.name}))]}
                  className="w-48"
                />
              )}
            </div>
          </div>

          <div className="flex-1 w-full min-h-0 flex flex-col">
            {isLoading ? (
              <div className="h-full w-full rounded-xl border border-dashed flex flex-col items-center justify-center gap-2" style={{ background: "var(--card-bg)", borderColor: "var(--card-border)", color: "var(--muted-text)" }}>
                <RefreshCw className="w-8 h-8 opacity-50 animate-spin" />
                <p className="text-sm font-medium">Cargando datos...</p>
              </div>
            ) : scoped.clients.length === 0 ? (
              <div className="h-full w-full rounded-xl border border-dashed flex flex-col items-center justify-center gap-2" style={{ background: "var(--card-bg)", borderColor: "var(--card-border)", color: "var(--muted-text)" }}>
                <Building2 className="w-8 h-8 opacity-50" />
                <p className="text-sm font-medium">Aún no hay clientes registrados</p>
              </div>
            ) : (
              <div className="flex-1 w-full min-h-[300px]">
                <PipelineChart data={pipelineChartData} />
              </div>
            )}
          </div>
        </div>

        {/* ── Nueva Tarjeta: Estado de Cotizaciones — ocupa 1/4 ── */}
        <div className="xl:col-span-1 backdrop-blur-xl border rounded-[1.25rem] p-6 shadow-sm hover:shadow-lg transition-all duration-300 flex flex-col" style={{ background: "var(--card-bg)", borderColor: "var(--card-border)", minHeight: "350px", height: "450px" }}>
           <div className="flex flex-col gap-1 mb-4 shrink-0">
             <div className="flex items-center justify-between">
               <h2 className="text-lg font-semibold" style={{ color: "var(--heading-text)" }}>Cotizaciones</h2>
             </div>
             {isAdminOrJefatura && sellers.length > 0 ? (
               <CustomSelect 
                 value={cotsSellerFilter} 
                 onChange={val => setCotsSellerFilter(val)}
                 options={[{value: "", label: "Todo el equipo"}, ...sellers.map(s => ({value: s.id, label: s.name}))]}
                 className="mt-1 w-full"
               />
             ) : (
               <p className="text-xs mt-0.5" style={{ color: "var(--muted-text)" }}>
                 Tu cartera asignada
               </p>
             )}
             <div className="flex flex-col gap-2 mt-2">
               <div className="flex rounded-lg overflow-hidden border w-full" style={{ borderColor: "var(--card-border)" }}>
                 {(["dia", "semana", "mes", "rango"] as Period[]).map(p => (
                   <button key={p} onClick={() => setCotsPeriod(p)}
                     className="flex-1 py-1 text-[10px] font-semibold transition-all"
                     style={{ background: cotsPeriod === p ? "#004de6" : "var(--card-bg)", color: cotsPeriod === p ? "#ffffff" : "var(--muted-text)" }}
                   >
                     {p === "dia" ? "Día" : p === "semana" ? "Sem." : p === "mes" ? "Mes" : "Rango"}
                   </button>
                 ))}
               </div>
               {cotsPeriod === "mes" && (
                 <CustomSelect 
                   value={cotsSelectedMonth} 
                   onChange={val => setCotsSelectedMonth(val)}
                   options={availableMonths}
                   className="w-full text-xs"
                 />
               )}
               {cotsPeriod === "rango" && (
                 <div className="flex items-center gap-1 w-full">
                   <input type="date" value={cotsRangeStart} onChange={e => setCotsRangeStart(e.target.value)}
                     className="text-[10px] w-full rounded-lg px-1 py-1 focus:outline-none border"
                     style={{ background: "var(--input-bg)", borderColor: "var(--card-border)", color: "var(--heading-text)" }}
                   />
                   <span className="text-xs" style={{ color: "var(--muted-text)" }}>-</span>
                   <input type="date" value={cotsRangeEnd} onChange={e => setCotsRangeEnd(e.target.value)}
                     className="text-[10px] w-full rounded-lg px-1 py-1 focus:outline-none border"
                     style={{ background: "var(--input-bg)", borderColor: "var(--card-border)", color: "var(--heading-text)" }}
                   />
                 </div>
               )}
             </div>
           </div>
           
           <div className="flex flex-col gap-3 overflow-y-auto pr-1 pb-1">
             <div className="flex items-center justify-between p-3 rounded-xl border shadow-sm transition-colors bg-blue-500/10 hover:bg-blue-500/20" style={{ borderColor: "rgba(59, 130, 246, 0.2)" }}>
               <div className="flex items-center gap-3">
                 <FileText className="w-4 h-4 text-blue-400" />
                 <span className="text-[13px] font-medium" style={{ color: "var(--heading-text)" }}>Vigentes</span>
               </div>
               <span className="text-lg font-bold text-blue-400">{kpis.cotsVigentes}</span>
             </div>
             
             <div className="flex items-center justify-between p-3 rounded-xl border shadow-sm transition-colors bg-red-500/10 hover:bg-red-500/20" style={{ borderColor: "rgba(239, 68, 68, 0.2)" }}>
               <div className="flex items-center gap-3">
                 <Calendar className="w-4 h-4 text-red-400" />
                 <span className="text-[13px] font-medium" style={{ color: "var(--heading-text)" }}>Vencidas</span>
               </div>
               <span className="text-lg font-bold text-red-400">{kpis.cotsVencidas}</span>
             </div>

             <div className="flex items-center justify-between p-3 rounded-xl border shadow-sm transition-colors bg-purple-500/10 hover:bg-purple-500/20" style={{ borderColor: "rgba(168, 85, 247, 0.2)" }}>
               <div className="flex items-center gap-3">
                 <TrendingUp className="w-4 h-4 text-purple-400" />
                 <span className="text-[13px] font-medium" style={{ color: "var(--heading-text)" }}>Venta Futura</span>
               </div>
               <span className="text-lg font-bold text-purple-400">{kpis.cotsVentaFutura}</span>
             </div>

             <div className="flex items-center justify-between p-3 rounded-xl border shadow-sm transition-colors bg-emerald-500/10 hover:bg-emerald-500/20" style={{ borderColor: "rgba(16, 185, 129, 0.2)" }}>
               <div className="flex items-center gap-3">
                 <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                 <span className="text-[13px] font-medium" style={{ color: "var(--heading-text)" }}>Compra Real</span>
               </div>
               <span className="text-lg font-bold text-emerald-400">{kpis.cotsCompraReal}</span>
             </div>

             <div className="flex items-center justify-between p-3 rounded-xl border shadow-sm transition-colors bg-slate-500/10 hover:bg-slate-500/20" style={{ borderColor: "rgba(100, 116, 139, 0.2)" }}>
               <div className="flex items-center gap-3">
                 <XCircle className="w-4 h-4 text-slate-400" />
                 <span className="text-[13px] font-medium" style={{ color: "var(--heading-text)" }}>Fracasadas</span>
               </div>
               <span className="text-lg font-bold text-slate-400">{kpis.cotsFracasadas}</span>
             </div>
           </div>
        </div>

      </div>

      {/* ── ALERTS (Height 2) ──────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        
        {/* Alertas de Cadencia (Atrasadas) */}
        <div className="backdrop-blur-xl border rounded-[1.25rem] p-6 shadow-sm hover:shadow-lg transition-all duration-300 flex flex-col" style={{ background: "var(--card-bg)", borderColor: "var(--card-border)", minHeight: "300px", height: "350px" }}>
          <div className="flex flex-col gap-2 mb-3 shrink-0">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold flex items-center gap-2" style={{ color: "var(--heading-text)" }}>
                <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse"></span>
                Alertas de Cadencia
              </h2>
            </div>
            <p className="text-xs" style={{ color: "var(--muted-text)" }}>Cadencias pendientes o atrasadas que requieren atención.</p>
          </div>
          
          <div className="flex flex-col gap-2 overflow-y-auto flex-1 min-h-0 pr-1">
            {cadencesAlerts.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center">
                <CheckCircle2 className="w-8 h-8 mb-2 opacity-50 text-emerald-400" />
                <p className="text-sm font-medium" style={{ color: "var(--muted-text)" }}>No tienes alertas de cadencia</p>
                <p className="text-xs" style={{ color: "var(--muted-text)" }}>Todas tus cadencias están al día</p>
              </div>
            ) : cadencesAlerts.map(alert => (
              <Link key={alert.cadenceId} href={`/clientes/${alert.clientId}?tab=cadencia`}>
                <div className="flex items-start gap-3 p-3 rounded-xl transition-colors border border-red-500/10 hover:bg-red-500/5 bg-red-500/5 cursor-pointer">
                  <div className="w-8 h-8 rounded-full bg-red-500/20 flex items-center justify-center shrink-0">
                    <Calendar className="w-4 h-4 text-red-500" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between">
                      <h4 className="text-sm font-semibold truncate" style={{ color: "var(--heading-text)" }}>{alert.clientName}</h4>
                      <span className="text-xs font-bold text-red-500 bg-red-500/10 px-2 py-0.5 rounded-md shrink-0">
                        Toque #{alert.touchNumber}
                      </span>
                    </div>
                    <p className="text-xs mt-1" style={{ color: "var(--muted-text)" }}>
                      Atrasado desde: {new Date(alert.expectedDate).toLocaleDateString("es-CL", { day: "2-digit", month: "short", year: "numeric" })}
                    </p>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
        {/* Otras Alertas y Urgencias */}
        <div className="backdrop-blur-xl border rounded-[1.25rem] p-6 shadow-sm hover:shadow-lg transition-all duration-300 flex flex-col" style={{ background: "var(--card-bg)", borderColor: "var(--card-border)", minHeight: "300px", height: "350px" }}>
          <div className="flex flex-col gap-2 mb-3 shrink-0">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold flex items-center gap-2" style={{ color: "var(--heading-text)" }}>
                <span className="w-2 h-2 rounded-full bg-orange-500 animate-pulse"></span>
                Otras Urgencias
              </h2>
            </div>
            <p className="text-xs" style={{ color: "var(--muted-text)" }}>Negocios estancados, clientes olvidados y cotizaciones por vencer.</p>
          </div>
          
          <div className="flex flex-col gap-2 overflow-y-auto flex-1 min-h-0 pr-1">
            {generalAlerts.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center">
                <CheckCircle2 className="w-8 h-8 mb-2 opacity-50 text-emerald-400" />
                <p className="text-sm font-medium" style={{ color: "var(--muted-text)" }}>Sin urgencias generales</p>
                <p className="text-xs" style={{ color: "var(--muted-text)" }}>Todo parece estar al día</p>
              </div>
            ) : generalAlerts.map((alert, i) => (
              <Link key={i} href={alert.link}>
                <div className="flex items-start gap-3 p-3 rounded-xl transition-colors border border-orange-500/10 hover:bg-orange-500/5 bg-orange-500/5 cursor-pointer">
                  <div className="w-8 h-8 rounded-full bg-orange-500/20 flex items-center justify-center shrink-0">
                    <AlertTriangle className="w-4 h-4 text-orange-500" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between">
                      <h4 className="text-sm font-semibold truncate" style={{ color: "var(--heading-text)" }}>{alert.title}</h4>
                    </div>
                    <p className="text-xs mt-1" style={{ color: "var(--muted-text)" }}>
                      {alert.desc}
                    </p>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>

        {/* Actividades Próximas */}
        <div className="backdrop-blur-xl border rounded-[1.25rem] p-6 shadow-sm hover:shadow-lg transition-all duration-300 flex flex-col" style={{ background: "var(--card-bg)", borderColor: "var(--card-border)", minHeight: "300px", height: "350px" }}>
          <div className="flex flex-col gap-2 mb-3 shrink-0">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold" style={{ color: "var(--heading-text)" }}>Actividades</h2>
              <Link href="/agenda" className="text-xs text-corporate-blueLight hover:text-corporate-blue transition-colors">Ver agenda</Link>
            </div>
            {isAdminOrJefatura && sellers.length > 0 && (
              <CustomSelect 
                value={actSellerFilter} 
                onChange={val => setActSellerFilter(val)}
                options={[{value: "", label: "Todo el equipo"}, ...sellers.map(s => ({value: s.id, label: s.name}))]}
                className="w-full"
              />
            )}
            <div className="flex flex-col gap-2 mt-1">
               <div className="flex rounded-lg overflow-hidden border w-full" style={{ borderColor: "var(--card-border)" }}>
                 {(["dia", "semana", "mes", "rango"] as Period[]).map(p => (
                   <button key={p} onClick={() => setActPeriod(p)}
                     className="flex-1 py-1 text-[10px] font-semibold transition-all"
                     style={{ background: actPeriod === p ? "#004de6" : "var(--card-bg)", color: actPeriod === p ? "#ffffff" : "var(--muted-text)" }}
                   >
                     {p === "dia" ? "Día" : p === "semana" ? "Sem." : p === "mes" ? "Mes" : "Rango"}
                   </button>
                 ))}
               </div>
               {actPeriod === "mes" && (
                 <CustomSelect 
                   value={actSelectedMonth} 
                   onChange={val => setActSelectedMonth(val)}
                   options={availableMonths}
                   className="w-full text-xs"
                 />
               )}
               {actPeriod === "rango" && (
                 <div className="flex items-center gap-1 w-full">
                   <input type="date" value={actRangeStart} onChange={e => setActRangeStart(e.target.value)}
                     className="text-[10px] w-full rounded-lg px-1 py-1 focus:outline-none border"
                     style={{ background: "var(--input-bg)", borderColor: "var(--card-border)", color: "var(--heading-text)" }}
                   />
                   <span className="text-xs" style={{ color: "var(--muted-text)" }}>-</span>
                   <input type="date" value={actRangeEnd} onChange={e => setActRangeEnd(e.target.value)}
                     className="text-[10px] w-full rounded-lg px-1 py-1 focus:outline-none border"
                     style={{ background: "var(--input-bg)", borderColor: "var(--card-border)", color: "var(--heading-text)" }}
                   />
                 </div>
               )}
             </div>
          </div>
          <div className="flex flex-col gap-1 overflow-y-auto flex-1 min-h-0 pr-1">
            {upcomingActivities.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center">
                <Calendar className="w-8 h-8 mb-2 opacity-50" style={{ color: "var(--muted-text)" }} />
                <p className="text-sm" style={{ color: "var(--muted-text)" }}>Sin actividades registradas</p>
              </div>
            ) : upcomingActivities.map(act => {
              const clientName = act.client?.name || act.opportunity?.client?.name || "Sin cliente";
              const clientId   = act.client?.id   || act.opportunity?.client?.id;
              const content = (
                <div className="flex items-start gap-3 p-2.5 rounded-xl transition-colors border border-transparent hover:bg-[var(--table-row-hover)] hover:border-[var(--card-border)] cursor-pointer">
                  <div className="w-8 h-8 rounded-full bg-corporate-orange/20 flex items-center justify-center shrink-0">
                    <Calendar className="w-3.5 h-3.5 text-corporate-orange" />
                  </div>
                  <div className="min-w-0">
                    <h4 className="text-xs font-semibold truncate" style={{ color: "var(--heading-text)" }}>{act.type} · {clientName}</h4>
                    <p className="text-[11px] mt-0.5" style={{ color: "var(--muted-text)" }}>{formatActDate(act.date)}</p>
                    {act.description && <p className="text-[11px] mt-0.5 truncate opacity-70" style={{ color: "var(--muted-text)" }}>{act.description}</p>}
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

      <KpiDetailModal
        isOpen={kpiModalState.isOpen}
        onClose={() => setKpiModalState({ ...kpiModalState, isOpen: false })}
        title={kpiModalState.title}
        data={kpiModalState.data}
        type={kpiModalState.type}
      />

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
