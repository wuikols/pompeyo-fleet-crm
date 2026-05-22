"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  Calendar as CalendarIcon, Clock, Users, Building2, MapPin, Video, PhoneCall,
  Mail, FileText, MessageSquare, Info,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";

const MONTHS = ["Enero","Febrero","Marzo","Abril","Mayo","Junio","Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre"];
const DAYS_SHORT = ["Lu","Ma","Mi","Ju","Vi","Sa","Do"];

// Configuración por tipo exacto — se usa para renderizar el badge de cada evento
// individual con el icono/color correcto. NO se usa para el filtro de UI.
const typeConfig: Record<string, { icon: React.ElementType; color: string; bg: string }> = {
  "Reunión":               { icon: Users,         color: "text-corporate-orange", bg: "bg-corporate-orange/10 border-corporate-orange/20" },
  "Reunión en Piso":       { icon: Building2,     color: "text-corporate-blueLight", bg: "bg-corporate-blue/10 border-corporate-blue/20" },
  "Reunión en Terreno":    { icon: MapPin,        color: "text-corporate-orange", bg: "bg-corporate-orange/10 border-corporate-orange/20" },
  "Cita en Piso":          { icon: Video,         color: "text-corporate-blue",   bg: "bg-corporate-blue/10 border-corporate-blue/20" },
  "Visita Técnica":        { icon: MapPin,        color: "text-corporate-orange", bg: "bg-corporate-orange/10 border-corporate-orange/20" },
  "Llamada":               { icon: PhoneCall,     color: "text-purple-400",       bg: "bg-purple-500/10 border-purple-500/20" },
  "Llamada Programada":    { icon: PhoneCall,     color: "text-purple-400",       bg: "bg-purple-500/10 border-purple-500/20" },
  "WhatsApp":              { icon: MessageSquare, color: "text-green-400",        bg: "bg-green-500/10 border-green-500/20" },
  "Correo":                { icon: Mail,          color: "text-amber-400",        bg: "bg-amber-500/10 border-amber-500/20" },
  "Entrega de Vehículo":   { icon: Building2,     color: "text-corporate-blue",   bg: "bg-corporate-blue/10 border-corporate-blue/20" },
  "Firma de Contrato":     { icon: FileText,      color: "text-corporate-blueLight", bg: "bg-corporate-blue/10 border-corporate-blue/20" },
  "Seguimiento Cotización":{ icon: FileText,      color: "text-amber-400",        bg: "bg-amber-500/10 border-amber-500/20" },
  "Nota":                  { icon: FileText,      color: "text-slate-400",        bg: "bg-slate-700/40 border-slate-600/30" },
};

// Categorías visuales para el panel de filtros — agrupa tipos similares para que
// el sidebar no muestre 13 chips. Cada categoría tiene SU propio icono y estilo
// (no se reutiliza el de los tipos individuales).
type CategoryDef = {
  label: string;
  icon: React.ElementType;
  color: string;
  bg: string;
  types: string[];
};

const categoryConfig: Record<string, CategoryDef> = {
  reuniones: {
    label: "Reuniones",
    icon: Users,
    color: "text-corporate-orange",
    bg: "bg-corporate-orange/10 border-corporate-orange/20",
    types: ["Reunión", "Reunión en Piso", "Reunión en Terreno", "Cita en Piso", "Visita Técnica"],
  },
  llamadas: {
    label: "Llamadas",
    icon: PhoneCall,
    color: "text-purple-400",
    bg: "bg-purple-500/10 border-purple-500/20",
    types: ["Llamada", "Llamada Programada"],
  },
  logistica: {
    label: "Entregas y Contratos",
    icon: Building2,
    color: "text-corporate-blue",
    bg: "bg-corporate-blue/10 border-corporate-blue/20",
    types: ["Entrega de Vehículo", "Firma de Contrato"],
  },
  comunicacion: {
    label: "Comunicación",
    icon: MessageSquare,
    color: "text-green-400",
    bg: "bg-green-500/10 border-green-500/20",
    types: ["WhatsApp", "Correo"],
  },
  otros: {
    label: "Notas y Seguimiento",
    icon: FileText,
    color: "text-slate-400",
    bg: "bg-slate-700/40 border-slate-600/30",
    types: ["Nota", "Seguimiento Cotización"],
  },
};

// Inverso: type → categoryKey, para mapear un evento a su categoría al filtrar.
const typeToCategory: Record<string, string> = Object.entries(categoryConfig).reduce(
  (acc, [key, cat]) => {
    cat.types.forEach((t) => { acc[t] = key; });
    return acc;
  },
  {} as Record<string, string>
);

function getDaysInMonth(year: number, month: number) {
  return new Date(year, month + 1, 0).getDate();
}

function getFirstDayOfMonth(year: number, month: number) {
  const day = new Date(year, month, 1).getDay();
  return day === 0 ? 6 : day - 1;
}

type ApiActivity = {
  id: string;
  type: string;
  description: string;
  date: string;
  user: { id: string; name: string; email: string } | null;
  client: { id: string; name: string; rut: string } | null;
  opportunity: { id: string; client: { id: string; name: string; rut: string } | null } | null;
};

type AgendaEvent = {
  id: string;
  title: string;
  type: string;
  time: string;
  end: string;
  client: string;
  clientId: string | null;
  location: string;
  status: string;
  day: number;
  month: number;
  year: number;
  userName: string;
};

function activityToEvent(a: ApiActivity): AgendaEvent {
  const d = new Date(a.date);
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  // El cliente puede venir directo (Activity.client) o vía oportunidad
  const resolvedClient = a.client ?? a.opportunity?.client ?? null;
  return {
    id: a.id,
    title: a.description,
    type: a.type,
    time: `${hh}:${mm}`,
    end: "",
    client: resolvedClient?.name || "Sin cliente",
    clientId: resolvedClient?.id || null,
    location: "",
    status: "Registrada",
    day: d.getDate(),
    month: d.getMonth(),
    year: d.getFullYear(),
    userName: a.user?.name || "Sistema",
  };
}

export default function AgendaPage() {
  const { user } = useAuth();
  const today = new Date();
  const [year, setYear] = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth());
  const [selectedDay, setSelectedDay] = useState(today.getDate());
  const [events, setEvents] = useState<AgendaEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState<string[]>(Object.keys(categoryConfig));
  const [showInfoModal, setShowInfoModal] = useState(false);

  const daysInMonth = getDaysInMonth(year, month);
  const firstDay = getFirstDayOfMonth(year, month);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        // Si es vendedor: solo sus actividades. Si es admin/jefatura: todas.
        const url = user?.role === "Vendedor" && user?.id ? `/api/activities?userId=${user.id}` : "/api/activities";
        const res = await fetch(url);
        if (res.ok) {
          const data: ApiActivity[] = await res.json();
          setEvents(data.map(activityToEvent));
        }
      } catch (err) {
        console.error("Error al cargar actividades:", err);
      } finally {
        setLoading(false);
      }
    };
    if (user !== undefined) load();
  }, [user]);

  const dayEvents = events
    .filter((e) => {
      if (e.day !== selectedDay || e.month !== month || e.year !== year) return false;
      // Eventos cuyo tipo no está mapeado caen en "otros" por defecto
      const cat = typeToCategory[e.type] ?? "otros";
      return categoryFilter.includes(cat);
    })
    .sort((a, b) => a.time.localeCompare(b.time));

  const handlePrevMonth = () => {
    if (month === 0) { setYear(year - 1); setMonth(11); } else setMonth(month - 1);
  };
  const handleNextMonth = () => {
    if (month === 11) { setYear(year + 1); setMonth(0); } else setMonth(month + 1);
  };

  const toggleCategoryFilter = (key: string) => {
    setCategoryFilter((prev) => prev.includes(key) ? prev.filter((x) => x !== key) : [...prev, key]);
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight flex items-center gap-3" style={{ color: "var(--heading-text)" }}>
            <CalendarIcon className="text-corporate-blue w-8 h-8" />
            Agenda y Actividades
          </h1>
          <p className="mt-1" style={{ color: "var(--muted-text)" }}>
            Visualiza tus reuniones, llamadas y actividades registradas con clientes.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowInfoModal(true)}
          className="px-5 py-2.5 bg-corporate-blue/10 hover:bg-corporate-blue/20 text-corporate-blue border border-corporate-blue/20 rounded-lg font-medium transition-all flex items-center gap-2 self-start md:self-auto cursor-pointer"
        >
          <Info className="w-4 h-4" />
          ¿Cómo agendar?
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Sidebar */}
        <div className="lg:col-span-1 space-y-4">
          {/* Mini Calendar */}
          <div className="bg-glass-gradient backdrop-blur-xl border border-dark-border rounded-2xl p-5 shadow-glass">
            <div className="flex items-center justify-between mb-4">
              <button type="button" aria-label="Mes anterior" onClick={handlePrevMonth} className="p-1.5 hover:bg-dark-surface rounded-lg text-slate-400 hover:text-white transition-colors">‹</button>
              <h3 className="text-white font-semibold text-sm">{MONTHS[month]} {year}</h3>
              <button type="button" aria-label="Mes siguiente" onClick={handleNextMonth} className="p-1.5 hover:bg-dark-surface rounded-lg text-slate-400 hover:text-white transition-colors">›</button>
            </div>
            <div className="grid grid-cols-7 gap-0.5 text-center text-xs mb-2 text-slate-500">
              {DAYS_SHORT.map((d) => <div key={d}>{d}</div>)}
            </div>
            <div className="grid grid-cols-7 gap-0.5 text-center text-sm text-slate-400">
              {Array.from({ length: firstDay }).map((_, i) => <div key={`e${i}`} />)}
              {Array.from({ length: daysInMonth }, (_, i) => {
                const d = i + 1;
                const hasEvent = events.some((e) => e.day === d && e.month === month && e.year === year);
                const isToday = d === today.getDate() && month === today.getMonth() && year === today.getFullYear();
                const isSelected = d === selectedDay;
                return (
                  <button
                    key={d}
                    type="button"
                    aria-label={`Día ${d}`}
                    onClick={() => setSelectedDay(d)}
                    className={`relative p-1.5 rounded-lg transition-colors font-medium ${isSelected ? "bg-corporate-blue text-white" : isToday ? "bg-dark-surface text-corporate-orange border border-corporate-orange/40" : "hover:bg-dark-surface text-slate-300"}`}
                  >
                    {d}
                    {hasEvent && !isSelected && <span className="absolute bottom-0.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-corporate-blue" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Filtros — categorías visuales agrupadas */}
          <div className="bg-glass-gradient backdrop-blur-xl border border-dark-border rounded-2xl p-5 shadow-glass">
            <h3 className="text-white font-semibold mb-4 text-sm uppercase tracking-wider">Tipo de Actividad</h3>
            <div className="space-y-2">
              {Object.entries(categoryConfig).map(([key, cat]) => {
                const Icon = cat.icon;
                const active = categoryFilter.includes(key);
                return (
                  <label key={key} className="flex items-center gap-3 cursor-pointer group">
                    <input type="checkbox" checked={active} onChange={() => toggleCategoryFilter(key)} className="sr-only" />
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center border transition-all ${active ? cat.bg : "bg-slate-900 border-slate-700"}`}>
                      <Icon className={`w-4 h-4 ${active ? cat.color : "text-slate-600"}`} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <span className={`text-sm font-medium transition-colors ${active ? "text-slate-200" : "text-slate-500"}`}>{cat.label}</span>
                      <p className="text-[10px] text-slate-600 truncate">{cat.types.join(" · ")}</p>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>
        </div>

        {/* Eventos del día */}
        <div className="lg:col-span-3">
          <div className="bg-glass-gradient backdrop-blur-xl border border-dark-border rounded-2xl shadow-glass overflow-hidden">
            <div className="p-4 border-b border-dark-border bg-dark-surface/50 flex justify-between items-center">
              <h2 className="text-lg font-semibold text-white flex items-center gap-2">
                <Clock className="w-5 h-5 text-slate-400" />
                {DAYS_SHORT[(new Date(year, month, selectedDay).getDay() + 6) % 7]}, {selectedDay} de {MONTHS[month]}
              </h2>
              <span className="text-sm text-slate-400">{dayEvents.length} actividad{dayEvents.length !== 1 ? "es" : ""}</span>
            </div>

            {loading ? (
              <div className="flex flex-col items-center justify-center py-16 text-center">
                <CalendarIcon className="w-12 h-12 text-slate-700 mb-4 animate-pulse" />
                <p className="text-slate-400 font-medium">Cargando actividades...</p>
              </div>
            ) : dayEvents.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-center">
                <CalendarIcon className="w-12 h-12 text-slate-700 mb-4" />
                <p className="text-slate-400 font-medium">Sin actividades para este día</p>
                <p className="text-xs text-slate-500 mt-2 max-w-sm">
                  Las actividades se registran desde la ficha de cada cliente (pestaña Historial → Interacciones).
                </p>
              </div>
            ) : (
              <div className="divide-y divide-dark-border">
                {dayEvents.map((event) => {
                  const cfg = typeConfig[event.type] ?? typeConfig["Nota"];
                  const Icon = cfg.icon;
                  return (
                    <div key={event.id} className="p-5 hover:bg-dark-surface/40 transition-colors group flex flex-col md:flex-row gap-4 md:items-center">
                      <div className="flex items-center gap-3 w-36 shrink-0">
                        <div className={`p-2 rounded-lg border ${cfg.bg}`}>
                          <Icon className={`w-4 h-4 ${cfg.color}`} />
                        </div>
                        <div>
                          <span className="text-lg font-semibold text-white">{event.time}</span>
                          <span className="text-xs text-slate-500 block">{event.type}</span>
                        </div>
                      </div>
                      <div className="flex-1 space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-base font-semibold text-white group-hover:text-corporate-blue transition-colors">{event.title}</h3>
                        </div>
                        <div className="flex flex-wrap gap-3 text-sm text-slate-400">
                          {event.clientId ? (
                            <Link href={`/clientes/${event.clientId}`} className="flex items-center gap-1 hover:text-corporate-blue transition-colors">
                              <Building2 className="w-3.5 h-3.5" /> {event.client}
                            </Link>
                          ) : (
                            <span className="flex items-center gap-1"><Building2 className="w-3.5 h-3.5" /> {event.client}</span>
                          )}
                          <span className="flex items-center gap-1 text-xs"><Users className="w-3.5 h-3.5" /> {event.userName}</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Info Modal */}
      {showInfoModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="rounded-2xl p-6 max-w-md w-full shadow-2xl animate-in zoom-in-95 duration-200" style={{ background: "var(--dropdown-bg)", border: "1px solid var(--card-border)" }}>
            <h3 className="text-xl font-semibold mb-4 flex items-center gap-2" style={{ color: "var(--heading-text)" }}>
              <Info className="w-6 h-6 text-corporate-blue" />
              ¿Cómo agendar una actividad?
            </h3>
            <div className="space-y-3 text-sm" style={{ color: "var(--muted-text)" }}>
              <p><strong style={{ color: "var(--heading-text)" }}>Las actividades se crean desde la ficha del cliente:</strong></p>
              <ol className="list-decimal pl-5 space-y-1.5">
                <li>Entra a <Link href="/clientes" className="text-corporate-blue hover:underline">Clientes Corporativos</Link></li>
                <li>Selecciona el cliente con quien tienes la actividad</li>
                <li>Ve a la pestaña <strong>Historial → Interacciones</strong> o <strong>Agendamiento</strong></li>
                <li>Registra la nueva actividad con tipo, fecha y descripción</li>
              </ol>
              <p className="text-xs mt-3 opacity-80">
                La actividad aparecerá automáticamente en esta agenda en la fecha correspondiente.
              </p>
            </div>
            <div className="flex justify-end mt-6">
              <button
                type="button"
                onClick={() => setShowInfoModal(false)}
                className="px-5 py-2 text-sm font-medium text-white bg-corporate-blue hover:bg-corporate-blueDark rounded-lg transition-all cursor-pointer"
              >
                Entendido
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
