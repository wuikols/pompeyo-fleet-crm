"use client";

import { useState, useEffect, useMemo } from "react";
import {
  Calendar, Plus, Filter, CheckCircle, Clock, XCircle, Loader2,
  Search, User as UserIcon, Building2, X, Tag, AlertTriangle,
  ChevronLeft, ChevronRight, List, CalendarDays, MapPin, Users,
  ChevronDown, FileText, Edit2,
} from "lucide-react";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";

/* ─────────────────────────────────────────────────────────────────────────
 * /agenda — Módulo Agenda y Tareas
 * ───────────────────────────────────────────────────────────────────────── */

/* Tipos de tarea — Reuniones separadas de interacciones/gestiones */
const MEETING_TYPES = [
  "Reunión Terreno",
  "Reunión Sucursal",
  "Reunión OnLine",
];

const INTERACTION_TYPES = [
  "Llamada, WP, Mail",
  "Otro",
];

const TASK_TYPES = [...MEETING_TYPES, ...INTERACTION_TYPES];

const STATUS_META: Record<string, { label: string; color: string; icon: any }> = {
  pendiente:  { label: "Pendiente",  color: "bg-amber-500/10 text-amber-400 border-amber-500/20", icon: Clock },
  completada: { label: "Completada", color: "bg-green-500/10 text-green-400 border-green-500/20", icon: CheckCircle },
  cancelada:  { label: "Cancelada",  color: "bg-slate-500/10 text-slate-400 border-slate-500/20", icon: XCircle },
};

/* Color por tipo de tarea */
const TYPE_COLOR: Record<string, string> = {
  "Reunión Terreno":     "bg-violet-500/15 text-violet-400 border-violet-500/20",
  "Reunión Sucursal":    "bg-blue-500/15 text-blue-400 border-blue-500/20",
  "Reunión OnLine":      "bg-sky-500/15 text-sky-400 border-sky-500/20",
  "Llamada, WP, Mail":   "bg-green-500/15 text-green-400 border-green-500/20",
  "Otro":                "bg-slate-500/15 text-slate-400 border-slate-500/20",
  // Legados (datos históricos previos a la migración)
  "Reunión en sucursal": "bg-blue-500/15 text-blue-400 border-blue-500/20",
  "Reunión en terreno":  "bg-violet-500/15 text-violet-400 border-violet-500/20",
  "Reunión en piso":     "bg-indigo-500/15 text-indigo-400 border-indigo-500/20",
  "Visita a terreno":    "bg-violet-500/15 text-violet-400 border-violet-500/20",
  "Reunión Online":      "bg-sky-500/15 text-sky-400 border-sky-500/20",
  "Llamada":             "bg-green-500/15 text-green-400 border-green-500/20",
  "Correo":              "bg-purple-500/15 text-purple-400 border-purple-500/20",
};

type Task = {
  id: string;
  type: string;
  date: string;
  time: string | null;
  description: string;
  location: string | null;
  createdBy: string | null;
  createdById: string | null;
  createdByRole: string | null;
  assigneeId: string | null;
  status: string;
  completedAt: string | null;
  clientId: string;
  client?: { id: string; name: string; rut: string | null } | null;
  assignee?: { id: string; name: string; email: string; role: string } | null;
  minuta?: { id: string } | null;
};

type UserLite   = { id: string; name: string; email: string; role: string; status?: string };
type ClientLite = { id: string; name: string; rut: string | null };

function fmtDateParts(iso: string): { day: string; month: string } {
  try {
    const d = new Date(iso + "T00:00:00");
    return {
      day:   String(d.getDate()).padStart(2, "0"),
      month: d.toLocaleDateString("es-CL", { month: "short" }).replace(".", "").toUpperCase(),
    };
  } catch { return { day: "—", month: "—" }; }
}

function isOverdue(t: Task): boolean {
  if (t.status !== "pendiente") return false;
  const today = new Date().toISOString().slice(0, 10);
  return t.date < today;
}
function isToday(t: Task): boolean {
  return t.date === new Date().toISOString().slice(0, 10);
}
function todayISO(): string { return new Date().toISOString().slice(0, 10); }

const inputCls  = "w-full bg-slate-900/50 border border-dark-border rounded-lg px-3 py-2 text-sm text-white placeholder-slate-500 focus:ring-2 focus:ring-corporate-blue outline-none";
const selectCls = `${inputCls} appearance-none cursor-pointer pr-8`;

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">{label}</label>
      {children}
    </div>
  );
}

function StatCard({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="bg-dark-surface/60 border border-dark-border rounded-xl p-4">
      <p className="text-xs font-bold uppercase tracking-wider text-slate-400">{label}</p>
      <p className={`text-2xl font-semibold mt-1 ${color}`}>{value}</p>
    </div>
  );
}

/* ──────────────────────────────────────────────────────────────────────────
 * TaskCard — shared between list and calendar views
 * ────────────────────────────────────────────────────────────────────────── */
function TaskCard({
  t, isManager, users, onStatus, onReassign, onReschedule, onEdit,
}: {
  t: Task;
  isManager: boolean;
  users: UserLite[];
  onStatus: (id: string, s: string) => void;
  onReassign: (id: string, assigneeId: string | null) => void;
  onReschedule?: (t: Task) => void;
  onEdit?: (t: Task) => void;
}) {
  const sm = STATUS_META[t.status] || STATUS_META.pendiente;
  const StatusIcon = sm.icon;
  const assignedByManager = !!t.createdByRole && t.createdByRole !== "Vendedor" && t.createdById !== t.assigneeId;
  const overdue = isOverdue(t);
  const today = isToday(t);
  const { day, month } = fmtDateParts(t.date);
  const typeBadge = TYPE_COLOR[t.type] || "bg-corporate-blue/10 text-corporate-blueLight border-corporate-blue/20";
  const isMeeting = MEETING_TYPES.includes(t.type);

  return (
    <div className={`bg-dark-surface/60 border rounded-xl p-4 transition-colors hover:border-corporate-blue/30 ${
      overdue ? "border-red-500/30" : today ? "border-corporate-orange/30" : "border-dark-border"
    }`}>
      <div className="flex items-start gap-3">
        <div className={`shrink-0 w-16 text-center rounded-lg py-2 ${
          overdue ? "bg-red-500/10 text-red-400" : today ? "bg-corporate-orange/10 text-corporate-orange" : "bg-slate-900/50 text-slate-400"
        }`}>
          <p className="text-[9px] font-bold uppercase tracking-wider opacity-70">{month}</p>
          <p className="text-lg font-bold leading-none">{day}</p>
          {t.time && (
            <p className="text-sm font-bold leading-none mt-1.5 flex items-center justify-center gap-0.5">
              <Clock className="w-3 h-3" />{t.time}
            </p>
          )}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2 mb-1">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className={`text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded border ${typeBadge}`}>
                  {t.type}
                </span>
                <span className={`text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded border inline-flex items-center gap-0.5 ${sm.color}`}>
                  <StatusIcon className="w-2.5 h-2.5" />{sm.label}
                </span>
                {overdue && (
                  <span className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded border bg-red-500/10 text-red-400 border-red-500/20 inline-flex items-center gap-0.5">
                    <AlertTriangle className="w-2.5 h-2.5" /> Vencida
                  </span>
                )}
                {assignedByManager && (
                  <span className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded border bg-purple-500/10 text-purple-400 border-purple-500/20 inline-flex items-center gap-0.5">
                    <Tag className="w-2.5 h-2.5" /> Por {t.createdByRole === "Jefatura" ? "jefatura" : "admin"}
                  </span>
                )}
              </div>
              <p className="text-sm text-white mt-1.5 break-words leading-snug">
                {t.description || <span className="text-slate-500 italic">Sin descripción</span>}
              </p>
            </div>

            <div className="flex items-center gap-1 shrink-0 flex-wrap justify-end">
              {onEdit && (
                <button
                  onClick={() => onEdit(t)}
                  className="px-2 py-1 bg-corporate-blue/10 hover:bg-corporate-blue/20 text-corporate-blueLight rounded-lg text-[10px] font-semibold border border-corporate-blue/20 inline-flex items-center gap-1"
                >
                  <Edit2 className="w-3 h-3" /> Editar
                </button>
              )}
              {t.status === "pendiente" && (
                <>
                  {onReschedule && (
                    <button
                      onClick={() => onReschedule(t)}
                      className="px-2 py-1 bg-orange-500/10 hover:bg-orange-500/20 text-orange-400 rounded-lg text-[10px] font-semibold border border-orange-500/20 inline-flex items-center gap-1"
                    >
                      <Clock className="w-3 h-3" /> Reagendar
                    </button>
                  )}
                  <button
                    onClick={() => onStatus(t.id, "completada")}
                    className="px-2 py-1 bg-green-500/10 hover:bg-green-500/20 text-green-400 rounded-lg text-[10px] font-semibold border border-green-500/20 inline-flex items-center gap-1"
                  >
                    <CheckCircle className="w-3 h-3" /> OK
                  </button>
                  {isManager && (
                    <button
                      onClick={() => onStatus(t.id, "cancelada")}
                      className="p-1.5 bg-slate-500/10 hover:bg-slate-500/20 text-slate-400 rounded-lg border border-slate-500/20"
                    >
                      <XCircle className="w-3 h-3" />
                    </button>
                  )}
                </>
              )}
              {t.status === "completada" && isManager && (
                <button onClick={() => onStatus(t.id, "pendiente")}
                  className="px-2 py-1 text-[10px] text-slate-400 hover:text-white">
                  Reabrir
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3 text-[10px] text-slate-400 mt-1.5 flex-wrap">
            {t.client && (
              <Link href={`/clientes/${t.client.id}`} className="inline-flex items-center gap-1 hover:text-corporate-blueLight transition-colors">
                <Building2 className="w-3 h-3" /> {t.client.name}
              </Link>
            )}
            {isMeeting && t.client && (
              t.minuta?.id ? (
                <Link
                  href={`/clientes/${t.client.id}?tab=historial&subtab=minutas&minutaId=${t.minuta.id}`}
                  className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded transition-all"
                  style={{ background: "rgba(139, 92, 246, 0.08)", color: "#a78bfa", border: "1px solid rgba(139, 92, 246, 0.2)" }}
                >
                  <FileText className="w-2.5 h-2.5" /> Ver Minuta
                </Link>
              ) : (
                <Link
                  href={`/clientes/${t.client.id}?tab=historial&subtab=minutas&createMinutaForScheduleItemId=${t.id}`}
                  className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded transition-all"
                  style={{ background: "rgba(16, 185, 129, 0.08)", color: "#10b981", border: "1px solid rgba(16, 185, 129, 0.2)" }}
                >
                  <Plus className="w-2.5 h-2.5" /> Crear Minuta
                </Link>
              )
            )}
            {isManager ? (
              <div className="relative inline-flex items-center gap-1.5 bg-slate-900/50 hover:bg-slate-900 border border-dark-border/80 hover:border-corporate-blue/40 rounded px-1.5 py-0.5 text-[10px] text-white transition-all max-w-[150px] sm:max-w-[200px]">
                <UserIcon className="w-3 h-3 text-corporate-blueLight shrink-0" />
                <select
                  value={t.assigneeId || ""}
                  onChange={(e) => onReassign(t.id, e.target.value || null)}
                  className="bg-transparent border-none text-white pr-4 py-0 cursor-pointer focus:ring-0 focus:outline-none appearance-none font-medium text-[10px] overflow-hidden text-ellipsis whitespace-nowrap"
                >
                  <option value="">Sin asignar</option>
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-3 h-3 text-slate-400 absolute right-1 pointer-events-none shrink-0" />
              </div>
            ) : (
              <span className="inline-flex items-center gap-1 bg-slate-900/30 border border-dark-border/40 rounded px-1.5 py-0.5 text-[10px]">
                <UserIcon className="w-3 h-3 text-slate-500 shrink-0" />
                <span className="text-slate-300 font-medium">
                  {t.assignee?.name || <span className="italic text-slate-600">Sin asignar</span>}
                </span>
              </span>
            )}
            {t.location && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3 h-3" /> {t.location}
              </span>
            )}
            {t.createdBy && (
              <span className="inline-flex items-center gap-1">
                <Users className="w-3 h-3 text-slate-500" />
                <span>Ingresado por: {t.createdBy}</span>
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ──────────────────────────────────────────────────────────────────────────
 * MonthCalendar
 * ────────────────────────────────────────────────────────────────────────── */
const DAYS_ES = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
const MONTHS_ES = ["Enero","Febrero","Marzo","Abril","Mayo","Junio","Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre"];

function MonthCalendar({
  year, month, tasks, selectedDay, onSelectDay, onPrev, onNext,
}: {
  year: number; month: number; tasks: Task[];
  selectedDay: string | null;
  onSelectDay: (d: string) => void;
  onPrev: () => void; onNext: () => void;
}) {
  const today = todayISO();

  /* First day of month (0=Sun…6=Sat → convert to Mon-first) */
  const firstDate = new Date(year, month, 1);
  const firstDow = (firstDate.getDay() + 6) % 7; // Mon=0 … Sun=6
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  /* Task count per day */
  const tasksByDay = useMemo(() => {
    const map: Record<string, { total: number; meetings: number; overdue: number }> = {};
    for (const t of tasks) {
      if (!t.date) continue;
      const [ty, tm] = t.date.split("-").map(Number);
      if (ty !== year || tm - 1 !== month) continue;
      if (!map[t.date]) map[t.date] = { total: 0, meetings: 0, overdue: 0 };
      map[t.date].total++;
      if (MEETING_TYPES.includes(t.type)) map[t.date].meetings++;
      if (isOverdue(t)) map[t.date].overdue++;
    }
    return map;
  }, [tasks, year, month]);

  const cells: (number | null)[] = [
    ...Array(firstDow).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];
  // pad to full weeks
  while (cells.length % 7 !== 0) cells.push(null);

  return (
    <div className="bg-dark-surface/60 border border-dark-border rounded-2xl overflow-hidden">
      {/* Month header */}
      <div className="flex items-center justify-between px-5 py-4" style={{ borderBottom: "1px solid var(--card-border)" }}>
        <button onClick={onPrev} className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors">
          <ChevronLeft className="w-5 h-5" />
        </button>
        <h3 className="text-base font-semibold text-white">
          {MONTHS_ES[month]} {year}
        </h3>
        <button onClick={onNext} className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors">
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>

      {/* Day headers */}
      <div className="grid grid-cols-7 px-2 pt-3 pb-1">
        {DAYS_ES.map((d) => (
          <div key={d} className="text-center text-[10px] font-bold uppercase tracking-wider text-slate-500 pb-2">{d}</div>
        ))}
      </div>

      {/* Day cells */}
      <div className="grid grid-cols-7 px-2 pb-3 gap-y-1">
        {cells.map((d, i) => {
          if (!d) return <div key={`empty-${i}`} />;
          const iso = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
          const info = tasksByDay[iso];
          const isSelected = iso === selectedDay;
          const isT = iso === today;

          return (
            <button
              key={iso}
              onClick={() => onSelectDay(iso)}
              className={`relative flex flex-col items-center py-1.5 rounded-xl transition-all text-xs font-semibold ${
                isSelected
                  ? "bg-corporate-blue text-white shadow-[0_0_12px_rgba(0,77,230,0.4)]"
                  : isT
                  ? "bg-corporate-orange/15 text-corporate-orange border border-corporate-orange/30"
                  : info
                  ? "hover:bg-slate-800 text-white"
                  : "text-slate-500 hover:bg-slate-800/60 hover:text-slate-300"
              }`}
            >
              <span>{d}</span>
              {info && (
                <div className="flex items-center gap-0.5 mt-0.5">
                  {info.meetings > 0 && (
                    <span className={`w-1.5 h-1.5 rounded-full ${isSelected ? "bg-white" : "bg-violet-400"}`} />
                  )}
                  {info.total - info.meetings > 0 && (
                    <span className={`w-1.5 h-1.5 rounded-full ${isSelected ? "bg-blue-200" : "bg-blue-400"}`} />
                  )}
                  {info.overdue > 0 && !isSelected && (
                    <span className="w-1.5 h-1.5 rounded-full bg-red-400" />
                  )}
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* Legend */}
      <div className="flex items-center gap-4 px-5 py-3 text-[10px] text-slate-500" style={{ borderTop: "1px solid var(--card-border)" }}>
        <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-violet-400" /> Reunión</span>
        <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-blue-400" /> Tarea</span>
        <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-red-400" /> Vencida</span>
        <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-corporate-orange/20 border border-corporate-orange/30" /> Hoy</span>
      </div>
    </div>
  );
}

/* ──────────────────────────────────────────────────────────────────────────
 * DayDetailPanel
 * ────────────────────────────────────────────────────────────────────────── */
function DayDetailPanel({
  day, tasks, isManager, users, filterExec, onFilterExec, onStatus, onReassign, onReschedule, onEdit,
}: {
  day: string | null;
  tasks: Task[];
  isManager: boolean;
  users: UserLite[];
  filterExec: string;
  onFilterExec: (id: string) => void;
  onStatus: (id: string, s: string) => void;
  onReassign: (id: string, assigneeId: string | null) => void;
  onReschedule?: (t: Task) => void;
  onEdit?: (t: Task) => void;
}) {
  if (!day) {
    return (
      <div className="bg-dark-surface/60 border border-dark-border rounded-2xl p-8 flex flex-col items-center justify-center text-slate-500 min-h-[300px]">
        <CalendarDays className="w-10 h-10 mb-3 opacity-30" />
        <p className="text-sm font-medium">Selecciona un día en el calendario</p>
        <p className="text-xs mt-1">para ver sus actividades</p>
      </div>
    );
  }

  const [y, m, d] = day.split("-").map(Number);
  const dateLabel = new Date(y, m - 1, d).toLocaleDateString("es-CL", {
    weekday: "long", day: "numeric", month: "long", year: "numeric",
  });

  const dayTasks = tasks.filter((t) => t.date === day && (!filterExec || t.assigneeId === filterExec || t.createdById === filterExec));
  const meetings = dayTasks.filter((t) => MEETING_TYPES.includes(t.type));
  const others   = dayTasks.filter((t) => !MEETING_TYPES.includes(t.type));

  return (
    <div className="bg-dark-surface/60 border border-dark-border rounded-2xl flex flex-col overflow-hidden">
      {/* Header */}
      <div className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3" style={{ borderBottom: "1px solid var(--card-border)" }}>
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Agenda del día</p>
          <h4 className="text-base font-semibold text-white capitalize mt-0.5">{dateLabel}</h4>
        </div>
        {isManager && (
          <div className="relative shrink-0">
            <Users className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500" />
            <select
              value={filterExec}
              onChange={(e) => onFilterExec(e.target.value)}
              className="bg-slate-900/50 border border-dark-border rounded-lg pl-8 pr-7 py-1.5 text-xs text-white appearance-none cursor-pointer"
            >
              <option value="">Todos los ejecutivos</option>
              {users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
            </select>
          </div>
        )}
      </div>

      {/* Content — dos columnas: Reuniones | Tareas e interacciones */}
      <div className="flex-1 overflow-y-auto custom-scrollbar p-4">
        {dayTasks.length === 0 ? (
          <div className="py-10 text-center text-slate-500">
            <p className="text-sm">Sin actividades para este día</p>
            {filterExec && <p className="text-xs mt-1 text-slate-600">Prueba sin filtro de ejecutivo</p>}
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Columna izquierda: Reuniones */}
            <section>
              <div className="flex items-center gap-2 mb-3">
                <div className="w-1 h-4 rounded-full bg-violet-500" />
                <p className="text-[10px] font-bold uppercase tracking-wider text-violet-400">
                  Reuniones ({meetings.length})
                </p>
              </div>
              {meetings.length === 0 ? (
                <p className="text-xs text-slate-600 px-1 py-3">Sin reuniones para este día.</p>
              ) : (
                <div className="space-y-2">
                  {meetings
                    .slice()
                    .sort((a, b) => (a.time || "99:99").localeCompare(b.time || "99:99"))
                    .map((t) => <TaskCard key={t.id} t={t} isManager={isManager} users={users} onStatus={onStatus} onReassign={onReassign} onReschedule={onReschedule} onEdit={onEdit} />)}
                </div>
              )}
            </section>
            {/* Columna derecha: Tareas e interacciones */}
            <section>
              <div className="flex items-center gap-2 mb-3">
                <div className="w-1 h-4 rounded-full bg-blue-500" />
                <p className="text-[10px] font-bold uppercase tracking-wider text-blue-400">
                  Tareas e interacciones ({others.length})
                </p>
              </div>
              {others.length === 0 ? (
                <p className="text-xs text-slate-600 px-1 py-3">Sin tareas ni interacciones para este día.</p>
              ) : (
                <div className="space-y-2">
                  {others
                    .slice()
                    .sort((a, b) => (a.time || "99:99").localeCompare(b.time || "99:99"))
                    .map((t) => <TaskCard key={t.id} t={t} isManager={isManager} users={users} onStatus={onStatus} onReassign={onReassign} onReschedule={onReschedule} onEdit={onEdit} />)}
                </div>
              )}
            </section>
          </div>
        )}
      </div>
    </div>
  );
}

/* ──────────────────────────────────────────────────────────────────────────
 * Main page
 * ────────────────────────────────────────────────────────────────────────── */
export default function AgendaPage() {
  const { user } = useAuth();
  const isManager = user?.role === "Administrador" || user?.role === "Jefatura";

  const [tasks,         setTasks]         = useState<Task[]>([]);
  const [loading,       setLoading]       = useState(true);
  const [filterAssignee, setFilterAssignee] = useState<string>("");
  const [filterStatus,   setFilterStatus]   = useState<string>("");
  const [searchTerm,     setSearchTerm]     = useState<string>("");

  const [users,   setUsers]   = useState<UserLite[]>([]);
  const [clients, setClients] = useState<ClientLite[]>([]);

  const [showCreate, setShowCreate] = useState(false);
  const [viewMode,   setViewMode]   = useState<"lista" | "calendario">("calendario");

  /* Calendar state */
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });
  const [selectedDay,     setSelectedDay]     = useState<string | null>(todayISO());
  const [filterExecCal,   setFilterExecCal]   = useState<string>("");

  const fetchTasks = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set("viewerId", user.id);
      params.set("viewerRole", user.role);
      if (isManager && filterAssignee) params.set("assigneeId", filterAssignee);
      if (filterStatus) params.set("status", filterStatus);
      const res = await fetch(`/api/schedule?${params.toString()}`);
      if (res.ok) setTasks(await res.json());
    } catch (e) {
      console.error("Error tareas:", e);
    } finally { setLoading(false); }
  };

  useEffect(() => {
    fetchTasks();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, filterAssignee, filterStatus]);

  useEffect(() => {
    if (!isManager) return;
    fetch("/api/users").then((r) => r.ok ? r.json() : []).then((data) => {
      const list = (Array.isArray(data) ? data : []).filter((u: any) => u.status === "Activo");
      setUsers(list);
    }).catch(() => {});
    fetch("/api/clients").then((r) => r.ok ? r.json() : []).then((data) => {
      setClients(Array.isArray(data) ? data.map((c: any) => ({ id: c.id, name: c.name, rut: c.rut })) : []);
    }).catch(() => {});
  }, [isManager]);

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return tasks.filter((t) => {
      if (!q) return true;
      return (
        t.description.toLowerCase().includes(q) ||
        t.type.toLowerCase().includes(q) ||
        (t.client?.name || "").toLowerCase().includes(q) ||
        (t.assignee?.name || "").toLowerCase().includes(q)
      );
    });
  }, [tasks, searchTerm]);

  const stats = useMemo(() => {
    const pending   = tasks.filter((t) => (t.status || "pendiente").toLowerCase() === "pendiente").length;
    const completed = tasks.filter((t) => (t.status || "").toLowerCase() === "completada").length;
    const canceled  = tasks.filter((t) => (t.status || "").toLowerCase() === "cancelada").length;
    const overdue   = tasks.filter(isOverdue).length;
    const total     = pending + completed + canceled; // Refleja la carga real sumando estados conocidos
    return { total, pending, completed, overdue };
  }, [tasks]);

  const handleStatusChange = async (taskId: string, status: string) => {
    try {
      const res = await fetch(`/api/schedule/${taskId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (res.ok) fetchTasks();
    } catch {}
  };

  // Editar gestión existente (tipo, fecha, hora, descripción, ubicación) — para todos
  const [editTarget, setEditTarget] = useState<Task | null>(null);

  // Reagendar: cambia fecha/hora del mismo evento sin crear uno nuevo
  const [rescheduleTarget, setRescheduleTarget] = useState<Task | null>(null);
  const [rescheduleDraft,  setRescheduleDraft]  = useState<{ date: string; time: string }>({ date: "", time: "" });
  const openReschedule = (t: Task) => {
    setRescheduleTarget(t);
    setRescheduleDraft({ date: t.date || "", time: t.time || "" });
  };
  const confirmReschedule = async () => {
    if (!rescheduleTarget || !rescheduleDraft.date) return;
    try {
      const res = await fetch(`/api/schedule/${rescheduleTarget.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date: rescheduleDraft.date, time: rescheduleDraft.time || null, status: "pendiente" }),
      });
      if (res.ok) {
        // Registrar el reagendamiento en la auditoría del cliente
        if (rescheduleTarget.clientId) {
          fetch("/api/changelog", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              clientId: rescheduleTarget.clientId,
              action: `Gestión reagendada: "${rescheduleTarget.type}" de ${rescheduleTarget.date}${rescheduleTarget.time ? ` ${rescheduleTarget.time}` : ""} a ${rescheduleDraft.date}${rescheduleDraft.time ? ` ${rescheduleDraft.time}` : ""}`,
              userName: user?.name || "Sistema",
            }),
          }).catch(() => {});
        }
        fetchTasks();
      }
    } catch {}
    setRescheduleTarget(null);
    setRescheduleDraft({ date: "", time: "" });
  };

  const handleReassign = async (taskId: string, assigneeId: string | null) => {
    try {
      const res = await fetch(`/api/schedule/${taskId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assigneeId }),
      });
      if (res.ok) {
        fetchTasks();
      } else {
        const err = await res.json().catch(() => ({}));
        console.error("Error reassigning task:", err.error || "Unknown error");
      }
    } catch (e) {
      console.error("Error reassigning request:", e);
    }
  };

  if (!user) return null;

  return (
    <main className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-700">
      {/* ── Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 bg-corporate-blue/15 rounded-xl flex items-center justify-center border border-corporate-blue/30">
            <Calendar className="w-6 h-6 text-corporate-blueLight" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold text-white">Agenda y Tareas</h1>
            <p className="text-sm text-slate-400 mt-0.5">
              {isManager
                ? "Visualiza y asigna tareas a los ejecutivos de tu equipo."
                : "Tus tareas pendientes y completadas."}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {/* View toggle */}
          <div className="flex items-center bg-dark-surface/60 border border-dark-border rounded-xl p-1">
            <button
              onClick={() => setViewMode("lista")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                viewMode === "lista" ? "bg-corporate-blue text-white shadow-sm" : "text-slate-400 hover:text-white"
              }`}
            >
              <List className="w-3.5 h-3.5" /> Lista
            </button>
            <button
              onClick={() => setViewMode("calendario")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                viewMode === "calendario" ? "bg-corporate-blue text-white shadow-sm" : "text-slate-400 hover:text-white"
              }`}
            >
              <CalendarDays className="w-3.5 h-3.5" /> Calendario
            </button>
          </div>
          {isManager && (
            <button
              onClick={() => setShowCreate(true)}
              className="h-9 px-4 bg-corporate-blue hover:bg-corporate-blueDark text-white rounded-xl font-semibold text-sm inline-flex items-center gap-2 shadow-[0_0_15px_rgba(0,77,230,0.4)]"
            >
              <Plus className="w-4 h-4" /> Asignar tarea
            </button>
          )}
        </div>
      </div>

      {/* ── Stats ── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard label="Pendientes" value={stats.pending}   color="text-amber-400" />
        <StatCard label="Vencidas"   value={stats.overdue}   color="text-red-400" />
        <StatCard label="Completadas" value={stats.completed} color="text-green-400" />
        <StatCard label="Total"      value={stats.total}     color="text-white" />
      </div>

      {/* ── VISTA LISTA ── */}
      {viewMode === "lista" && (
        <>
          {/* Filtros */}
          <div className="bg-dark-surface/60 border border-dark-border rounded-2xl p-4 flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
              <input
                type="text" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Buscar por cliente, ejecutivo, descripción..."
                className="w-full bg-slate-900/50 border border-dark-border rounded-lg pl-9 pr-3 py-2 text-sm text-white placeholder-slate-500 focus:ring-2 focus:ring-corporate-blue outline-none"
              />
            </div>
            {isManager && (
              <div className="relative">
                <UserIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                <select
                  value={filterAssignee} onChange={(e) => setFilterAssignee(e.target.value)}
                  className="bg-slate-900/50 border border-dark-border rounded-lg pl-9 pr-8 py-2 text-sm text-white appearance-none cursor-pointer"
                >
                  <option value="">Todos los ejecutivos</option>
                  {users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
                </select>
              </div>
            )}
            <div className="relative">
              <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
              <select
                value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}
                className="bg-slate-900/50 border border-dark-border rounded-lg pl-9 pr-8 py-2 text-sm text-white appearance-none cursor-pointer"
              >
                <option value="">Todos los estados</option>
                <option value="pendiente">Pendientes</option>
                <option value="completada">Completadas</option>
                <option value="cancelada">Canceladas</option>
              </select>
            </div>
          </div>

          {/* Lista */}
          {loading ? (
            <div className="flex items-center justify-center py-16 text-slate-400">
              <Loader2 className="w-5 h-5 animate-spin mr-2" /> Cargando tareas...
            </div>
          ) : filtered.length === 0 ? (
            <div className="bg-dark-surface/40 border border-dashed border-dark-border rounded-2xl p-12 text-center text-slate-500">
              <Calendar className="w-10 h-10 mx-auto mb-3 opacity-40" />
              <p className="font-semibold text-slate-400">Sin tareas para mostrar</p>
              <p className="text-sm mt-1">
                {isManager ? "Asigna una tarea para arrancar." : "Cuando tu jefatura te asigne algo, aparecerá aquí."}
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {filtered.map((t) => (
                <TaskCard key={t.id} t={t} isManager={isManager} users={users} onStatus={handleStatusChange} onReassign={handleReassign} onReschedule={openReschedule} onEdit={setEditTarget} />
              ))}
            </div>
          )}
        </>
      )}

      {/* ── VISTA CALENDARIO ── */}
      {viewMode === "calendario" && (
        <div className="grid grid-cols-1 xl:grid-cols-[380px_1fr] gap-5 items-start">
          {/* Calendar */}
          <MonthCalendar
            year={calendarMonth.year}
            month={calendarMonth.month}
            tasks={tasks}
            selectedDay={selectedDay}
            onSelectDay={setSelectedDay}
            onPrev={() => setCalendarMonth((prev) => {
              const d = new Date(prev.year, prev.month - 1);
              return { year: d.getFullYear(), month: d.getMonth() };
            })}
            onNext={() => setCalendarMonth((prev) => {
              const d = new Date(prev.year, prev.month + 1);
              return { year: d.getFullYear(), month: d.getMonth() };
            })}
          />
          {/* Day detail */}
          <DayDetailPanel
            day={selectedDay}
            tasks={tasks}
            isManager={isManager}
            users={users}
            filterExec={filterExecCal}
            onFilterExec={setFilterExecCal}
            onStatus={handleStatusChange}
            onReassign={handleReassign}
            onReschedule={openReschedule}
            onEdit={setEditTarget}
          />
        </div>
      )}

      {/* ── Modal: Reagendar gestión (mismo evento, sin duplicar) ── */}
      {rescheduleTarget && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setRescheduleTarget(null)} />
          <div className="relative w-full max-w-sm rounded-2xl shadow-2xl animate-in fade-in zoom-in-95 duration-200" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
            <div className="flex items-center justify-between px-5 py-4" style={{ borderBottom: '1px solid var(--card-border)' }}>
              <h3 className="font-bold text-sm flex items-center gap-2" style={{ color: 'var(--heading-text)' }}>
                <Clock className="w-4 h-4 text-corporate-orange" /> Reagendar Gestión
              </h3>
              <button onClick={() => setRescheduleTarget(null)} className="p-1.5 rounded-lg" style={{ color: 'var(--muted-text)' }}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3">
              <div className="p-3 rounded-xl" style={{ background: 'var(--table-row-hover)', border: '1px solid var(--card-border)' }}>
                <p className="text-xs font-bold" style={{ color: '#004DE6' }}>{rescheduleTarget.type}</p>
                <p className="text-sm mt-0.5" style={{ color: 'var(--heading-text)' }}>{rescheduleTarget.description}</p>
                <p className="text-xs mt-1" style={{ color: 'var(--muted-text)' }}>
                  Actual: {rescheduleTarget.date}{rescheduleTarget.time ? ` · ${rescheduleTarget.time}` : ""}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="date"
                  value={rescheduleDraft.date}
                  onChange={e => setRescheduleDraft({ ...rescheduleDraft, date: e.target.value })}
                  className="w-full rounded-lg px-3 py-2 text-sm outline-none"
                  style={{ background: 'var(--input-bg, var(--card-bg))', border: '1px solid var(--card-border)', color: 'var(--heading-text)' }}
                />
                <input
                  type="time"
                  value={rescheduleDraft.time}
                  onChange={e => setRescheduleDraft({ ...rescheduleDraft, time: e.target.value })}
                  className="w-full rounded-lg px-3 py-2 text-sm outline-none"
                  style={{ background: 'var(--input-bg, var(--card-bg))', border: '1px solid var(--card-border)', color: 'var(--heading-text)' }}
                />
              </div>
              <p className="text-[10px]" style={{ color: 'var(--muted-text)' }}>
                Se actualiza el mismo evento del calendario, sin crear uno nuevo. El cambio queda registrado en la auditoría.
              </p>
              <div className="flex gap-2 pt-1">
                <button
                  onClick={confirmReschedule}
                  disabled={!rescheduleDraft.date}
                  className="flex-1 px-4 py-2 bg-corporate-blue hover:bg-corporate-blueDark text-white rounded-lg text-sm font-bold transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  Confirmar Reagendamiento
                </button>
                <button
                  onClick={() => setRescheduleTarget(null)}
                  className="px-4 py-2 rounded-lg text-sm font-medium transition-colors"
                  style={{ background: 'var(--table-row-hover)', color: 'var(--muted-text)', border: '1px solid var(--card-border)' }}
                >
                  Cancelar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showCreate && isManager && (
        <AssignTaskModal
          users={users}
          clients={clients}
          onClose={() => setShowCreate(false)}
          onSaved={() => { setShowCreate(false); fetchTasks(); }}
          currentUser={user}
        />
      )}

      {editTarget && (
        <EditTaskModal
          task={editTarget}
          onClose={() => setEditTarget(null)}
          onSaved={() => { setEditTarget(null); fetchTasks(); }}
        />
      )}
    </main>
  );
}

/* ──────────────────────────────────────────────────────────────────────────
 * EditTaskModal — editar una gestión existente (todos los usuarios)
 * ────────────────────────────────────────────────────────────────────────── */
function EditTaskModal({
  task, onClose, onSaved,
}: {
  task: Task;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [type,        setType]        = useState<string>(task.type);
  const [date,        setDate]        = useState<string>(task.date || "");
  const [time,        setTime]        = useState<string>(task.time || "");
  const [description, setDescription] = useState<string>(task.description || "");
  const [location,    setLocation]    = useState<string>(task.location || "");
  const [submitting,  setSubmitting]  = useState(false);
  const [error,       setError]       = useState<string>("");

  const isMeetingType = MEETING_TYPES.includes(type);
  // Si el tipo original es un valor legado fuera del catálogo, lo conservamos como opción.
  const isLegacyType = !TASK_TYPES.includes(task.type);

  const submit = async () => {
    if (!description.trim()) return setError("Agrega una descripción");
    if (!date)               return setError("Selecciona una fecha");
    setSubmitting(true); setError("");
    try {
      const res = await fetch(`/api/schedule/${task.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type, date, time: time || null, description, location: location || null }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Error al guardar los cambios");
      }
      // Registrar la edición en la auditoría del cliente
      if (task.clientId) {
        fetch("/api/changelog", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            clientId: task.clientId,
            action: `Gestión editada: "${task.type}" → "${type}" (${date}${time ? ` ${time}` : ""})`,
            userName: "Sistema",
          }),
        }).catch(() => {});
      }
      onSaved();
    } catch (e: any) {
      setError(e?.message || "Error al guardar los cambios");
    } finally { setSubmitting(false); }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="bg-dark-bg border border-dark-border rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] flex flex-col">
        <div className="px-6 py-4 border-b border-dark-border flex items-center justify-between">
          <div>
            <h3 className="text-lg font-semibold text-white flex items-center gap-2">
              <Edit2 className="w-4 h-4 text-corporate-blueLight" /> Editar gestión
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              {task.client?.name ? `Empresa: ${task.client.name}` : "Modifica los datos de la gestión."}
            </p>
          </div>
          <button onClick={onClose} className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto custom-scrollbar p-6 space-y-4">
          <Field label="Tipo de actividad">
            <select value={type} onChange={(e) => setType(e.target.value)} className={selectCls}>
              <optgroup label="── Reuniones ──">
                {MEETING_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </optgroup>
              <optgroup label="── Tareas e interacciones ──">
                {INTERACTION_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </optgroup>
              {isLegacyType && (
                <optgroup label="── Actual ──">
                  <option value={task.type}>{task.type}</option>
                </optgroup>
              )}
            </select>
            {isMeetingType && (
              <p className="text-[10px] text-violet-400 mt-1 flex items-center gap-1">
                <CalendarDays className="w-3 h-3" /> Se mostrará como reunión en el calendario
              </p>
            )}
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Fecha">
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputCls} />
            </Field>
            <Field label="Hora (opc.)">
              <input type="time" value={time} onChange={(e) => setTime(e.target.value)} className={inputCls} />
            </Field>
          </div>

          <Field label="Descripción">
            <textarea value={description} onChange={(e) => setDescription(e.target.value)}
              placeholder="Detalle de la gestión..."
              className={`${inputCls} resize-none h-20`} />
          </Field>

          <Field label="Ubicación o modalidad (opc.)">
            <input type="text" value={location} onChange={(e) => setLocation(e.target.value)}
              placeholder={isMeetingType ? "Sucursal, sala, dirección, enlace virtual..." : "Sucursal, dirección, etc."}
              className={inputCls} />
          </Field>

          {error && <p className="text-xs text-red-400">{error}</p>}
        </div>

        <div className="px-6 py-4 border-t border-dark-border flex items-center justify-end gap-2">
          <button onClick={onClose} className="px-4 py-2 rounded-lg text-sm font-medium text-slate-400 hover:text-white hover:bg-slate-800 transition-colors">
            Cancelar
          </button>
          <button
            onClick={submit}
            disabled={submitting}
            className="px-4 py-2 bg-corporate-blue hover:bg-corporate-blueDark text-white rounded-lg text-sm font-bold transition-colors disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-2"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            Guardar cambios
          </button>
        </div>
      </div>
    </div>
  );
}

/* ──────────────────────────────────────────────────────────────────────────
 * AssignTaskModal
 * ────────────────────────────────────────────────────────────────────────── */
function AssignTaskModal({
  users, clients, onClose, onSaved, currentUser,
}: {
  users: UserLite[];
  clients: ClientLite[];
  onClose: () => void;
  onSaved: () => void;
  currentUser: { id: string; name: string; role: string };
}) {
  const [assigneeId,   setAssigneeId]   = useState<string>("");
  const [clientId,     setClientId]     = useState<string>("");
  const [type,         setType]         = useState<string>(TASK_TYPES[0]);
  const [date,         setDate]         = useState<string>(new Date().toISOString().slice(0, 10));
  const [time,         setTime]         = useState<string>("");
  const [description,  setDescription]  = useState<string>("");
  const [location,     setLocation]     = useState<string>("");
  const [submitting,   setSubmitting]   = useState(false);
  const [error,        setError]        = useState<string>("");
  const [clientSearch, setClientSearch] = useState("");

  const sellers = users.filter((u) => u.role === "Vendedor");
  const filteredClients = useMemo(() => {
    const q = clientSearch.trim().toLowerCase();
    if (!q) return clients.slice(0, 20);
    return clients.filter((c) => c.name.toLowerCase().includes(q) || (c.rut || "").toLowerCase().includes(q)).slice(0, 20);
  }, [clients, clientSearch]);

  const isMeetingType = MEETING_TYPES.includes(type);

  const submit = async () => {
    if (!assigneeId)      return setError("Selecciona un ejecutivo");
    if (!clientId)        return setError("Selecciona un cliente");
    if (!description.trim()) return setError("Agrega una descripción");
    setSubmitting(true); setError("");
    try {
      const res = await fetch("/api/schedule", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId, assigneeId, type, date, time: time || null,
          description, location: location || null,
          createdBy:     currentUser.name,
          createdById:   currentUser.id,
          createdByRole: currentUser.role,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Error al asignar tarea");
      }
      onSaved();
    } catch (e: any) {
      setError(e?.message || "Error al asignar tarea");
    } finally { setSubmitting(false); }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="bg-dark-bg border border-dark-border rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col">
        <div className="px-6 py-4 border-b border-dark-border flex items-center justify-between">
          <div>
            <h3 className="text-lg font-semibold text-white">Asignar tarea</h3>
            <p className="text-xs text-slate-400 mt-0.5">Crea una tarea para un ejecutivo en una empresa específica.</p>
          </div>
          <button onClick={onClose} className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto custom-scrollbar p-6 space-y-4">
          {/* Tipo de tarea destacado */}
          <Field label="Tipo de actividad">
            <select value={type} onChange={(e) => setType(e.target.value)} className={selectCls}>
              <optgroup label="── Reuniones ──">
                {MEETING_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </optgroup>
              <optgroup label="── Tareas e interacciones ──">
                {INTERACTION_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </optgroup>
            </select>
            {isMeetingType && (
              <p className="text-[10px] text-violet-400 mt-1 flex items-center gap-1">
                <CalendarDays className="w-3 h-3" /> Se mostrará como reunión en el calendario
              </p>
            )}
          </Field>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Ejecutivo asignado">
              <select value={assigneeId} onChange={(e) => setAssigneeId(e.target.value)} className={selectCls}>
                <option value="">Selecciona un ejecutivo</option>
                {sellers.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
              </select>
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Fecha">
                <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputCls} />
              </Field>
              <Field label="Hora (opc.)">
                <input type="time" value={time} onChange={(e) => setTime(e.target.value)} className={inputCls} />
              </Field>
            </div>
          </div>

          <Field label="Empresa (cliente)">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
              <input
                type="text" value={clientSearch} onChange={(e) => setClientSearch(e.target.value)}
                placeholder="Buscar por razón social o RUT..."
                className={`${inputCls} pl-9`}
              />
            </div>
            <div className="mt-2 max-h-40 overflow-y-auto custom-scrollbar bg-slate-900/40 border border-dark-border rounded-lg divide-y divide-dark-border">
              {filteredClients.length === 0 ? (
                <p className="text-xs text-slate-500 px-3 py-2">Sin resultados</p>
              ) : filteredClients.map((c) => (
                <button
                  key={c.id}
                  onClick={() => { setClientId(c.id); setClientSearch(c.name); }}
                  className={`w-full text-left px-3 py-2 text-xs hover:bg-corporate-blue/10 transition-colors ${
                    clientId === c.id ? "bg-corporate-blue/15 text-white" : "text-slate-300"
                  }`}
                >
                  <span className="font-semibold">{c.name}</span>
                  {c.rut && <span className="text-slate-500 ml-2">{c.rut}</span>}
                </button>
              ))}
            </div>
          </Field>

          <Field label="Descripción">
            <textarea value={description} onChange={(e) => setDescription(e.target.value)}
              placeholder="Detalle de la tarea o reunión..."
              className={`${inputCls} resize-none h-20`} />
          </Field>

          <Field label="Ubicación (opcional)">
            <input type="text" value={location} onChange={(e) => setLocation(e.target.value)}
              placeholder={isMeetingType ? "Sucursal, sala, dirección, enlace virtual..." : "Sucursal, dirección, etc."}
              className={inputCls} />
          </Field>

          {error && <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">{error}</p>}
        </div>

        <div className="px-6 py-4 border-t border-dark-border flex items-center justify-end gap-2 bg-dark-surface/40">
          <button onClick={onClose}
            className="px-4 py-2 text-sm font-semibold rounded-lg"
            style={{ color: "var(--muted-text)", background: "var(--card-bg)", border: "1px solid var(--card-border)" }}>
            Cancelar
          </button>
          <button
            onClick={submit}
            disabled={submitting}
            className="px-4 py-2 bg-corporate-blue hover:bg-corporate-blueDark text-white rounded-lg text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
            {isMeetingType ? "Agendar reunión" : "Asignar tarea"}
          </button>
        </div>
      </div>
    </div>
  );
}
