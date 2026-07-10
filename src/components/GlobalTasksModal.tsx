"use client";

import { useState, useEffect, useMemo } from "react";
import { X, Calendar as CalendarIcon, CheckSquare, Clock, MapPin, Building2, User, ChevronRight } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { format, isToday, isTomorrow, isPast, parseISO } from "date-fns";
import { es } from "date-fns/locale";
import ClientQuickViewModal from "./ClientQuickViewModal";

interface GlobalTasksModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function GlobalTasksModal({ isOpen, onClose }: GlobalTasksModalProps) {
  const { user } = useAuth();
  const [tasks, setTasks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // States for inline actions
  const [actioningId, setActioningId] = useState<string | null>(null);
  const [actionType, setActionType] = useState<"completar" | "reagendar" | null>(null);
  const [obs, setObs] = useState("");
  const [newDate, setNewDate] = useState("");
  const [newTime, setNewTime] = useState("");
  const [saving, setSaving] = useState(false);
  const [quickViewClientId, setQuickViewClientId] = useState<string | null>(null);

  const fetchTasks = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/schedule?viewerRole=${user.role}&viewerId=${user.id}&assigneeId=${user.id}&status=pendiente`);
      if (res.ok) {
        const data = await res.json();
        
        const now = new Date();
        const nowMs = now.getTime();
        const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
        const endOfToday = startOfToday + 24 * 60 * 60 * 1000 - 1;

        const sortedData = data.sort((a: any, b: any) => {
          let aTime = 0;
          if (a.date) {
            const [aY, aM, aD] = a.date.split("-").map(Number);
            const [aHr, aMin] = (a.time || "23:59").split(":").map(Number);
            aTime = new Date(aY, aM - 1, aD, aHr, aMin).getTime();
          }
          
          let bTime = 0;
          if (b.date) {
            const [bY, bM, bD] = b.date.split("-").map(Number);
            const [bHr, bMin] = (b.time || "23:59").split(":").map(Number);
            bTime = new Date(bY, bM - 1, bD, bHr, bMin).getTime();
          }
          
          const getPriority = (t: number) => {
            if (t < nowMs) return 1; // Vencidas
            if (t >= nowMs && t <= endOfToday) return 2; // Pendientes del día
            return 3; // Futuras
          };

          const pA = getPriority(aTime);
          const pB = getPriority(bTime);
          
          if (pA !== pB) return pA - pB;
          return aTime - bTime;
        });

        setTasks(sortedData);
      }
    } catch (e) {
      console.error("Error fetching tasks:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchTasks();
      setActioningId(null);
      setActionType(null);
    }
  }, [isOpen, user]);

  const handleAction = async (taskId: string, e: React.FormEvent) => {
    e.preventDefault();
    const task = tasks.find((t) => t.id === taskId);
    if (!task) return;

    setSaving(true);
    try {
      // 1. Guardar Actividad en el historial del cliente si hay observación
      const prefix = actionType === "completar" ? "Tarea completada" : "Tarea reagendada";
      const desc = obs.trim() ? `${prefix}: ${obs.trim()}` : prefix;

      await fetch("/api/activities", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId: task.clientId,
          userId: user?.id,
          type: "Agendamiento",
          description: desc,
        }),
      });

      // 2. Actualizar el agendamiento
      if (actionType === "completar") {
        await fetch(`/api/schedule/${taskId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: "completada" }),
        });
      } else if (actionType === "reagendar") {
        await fetch(`/api/schedule/${taskId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ date: newDate, time: newTime || null }),
        });
      }

      // 3. Recargar lista
      await fetchTasks();
      setActioningId(null);
      setActionType(null);
      setObs("");
    } catch (err) {
      console.error(err);
    } finally {
      setSaving(false);
    }
  };

  const categorizedTasks = useMemo(() => {
    const today: any[] = [];
    const upcoming: any[] = [];
    const overdue: any[] = [];

    const now = new Date();
    const nowMs = now.getTime();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const endOfToday = startOfToday + 24 * 60 * 60 * 1000 - 1;

    tasks.forEach((t) => {
      let tTime = 0;
      if (t.date) {
        const [yyyy, mm, dd] = t.date.split("-").map(Number);
        const [hr, min] = (t.time || "23:59").split(":").map(Number);
        tTime = new Date(yyyy, mm - 1, dd, hr, min).getTime();
      }

      if (tTime < nowMs) {
        overdue.push(t);
      } else if (tTime >= nowMs && tTime <= endOfToday) {
        today.push(t);
      } else {
        upcoming.push(t);
      }
    });

    return { overdue, today, upcoming };
  }, [tasks]);

  if (!isOpen) return null;

  const renderSection = (title: string, list: any[], colorClass: string, bgClass: string) => {
    if (list.length === 0) return null;
    return (
      <div className="mb-6">
        <h3 className={`text-sm font-bold uppercase tracking-wider mb-3 px-2 flex items-center gap-2 ${colorClass}`}>
          {title} <span className={`px-2 py-0.5 rounded-full text-[10px] ${bgClass}`}>{list.length}</span>
        </h3>
        <div className="space-y-3">
          {list.map((task) => (
            <div key={task.id} className={`${bgClass} p-4 rounded-xl shadow-sm hover:border-corporate-blue/30 transition-colors border border-transparent`}>
              <div className="flex flex-col sm:flex-row justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xs font-bold px-2 py-0.5 bg-slate-800/50 text-slate-300 border border-slate-700 rounded-md">
                      {task.type}
                    </span>
                    <button 
                      onClick={() => setQuickViewClientId(task.clientId)}
                      className="text-sm font-semibold text-white truncate hover:text-corporate-blue hover:underline transition-colors text-left"
                    >
                      {task.client?.name}
                    </button>
                  </div>
                  <p className="text-sm text-slate-400 mt-2 line-clamp-2">{task.description}</p>
                  <div className="flex items-center gap-4 mt-3 text-xs text-slate-500 font-medium">
                    <span className="flex items-center gap-1"><CalendarIcon className="w-3.5 h-3.5" /> {format(parseISO(task.date), "dd MMM yyyy", { locale: es })}</span>
                    {task.time && <span className="flex items-center gap-1"><Clock className="w-3.5 h-3.5" /> {task.time}</span>}
                    {task.location && <span className="flex items-center gap-1"><MapPin className="w-3.5 h-3.5" /> {task.location}</span>}
                  </div>
                </div>
                
                {/* Actions */}
                <div className="shrink-0 flex flex-row sm:flex-col gap-2 justify-start sm:justify-center">
                  <button 
                    onClick={() => { setActioningId(task.id); setActionType("completar"); setObs(""); }}
                    className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-green-500/10 text-green-400 border border-green-500/20 hover:bg-green-500/20 transition-colors"
                  >
                    Completar
                  </button>
                  <button 
                    onClick={() => { setActioningId(task.id); setActionType("reagendar"); setObs(""); setNewDate(task.date); setNewTime(task.time || ""); }}
                    className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-800 text-slate-300 border border-slate-700 hover:bg-slate-700 transition-colors"
                  >
                    Reagendar
                  </button>
                </div>
              </div>

              {/* Inline Action Form */}
              {actioningId === task.id && (
                <div className="mt-4 p-4 bg-slate-900/50 rounded-lg border border-dark-border animate-in slide-in-from-top-2 fade-in">
                  <form onSubmit={(e) => handleAction(task.id, e)}>
                    <h4 className="text-sm font-bold text-white mb-3">
                      {actionType === "completar" ? "Completar Tarea" : "Reagendar Tarea"}
                    </h4>
                    
                    {actionType === "reagendar" && (
                      <div className="flex gap-3 mb-3">
                        <div className="flex-1">
                          <label className="block text-xs text-slate-400 mb-1">Nueva Fecha</label>
                          <input type="date" required value={newDate} onChange={e => setNewDate(e.target.value)}
                            className="w-full bg-slate-800 border border-slate-700 rounded px-3 py-2 text-sm text-white focus:outline-none focus:border-corporate-blue" />
                        </div>
                        <div className="flex-1">
                          <label className="block text-xs text-slate-400 mb-1">Nueva Hora</label>
                          <input type="time" value={newTime} onChange={e => setNewTime(e.target.value)}
                            className="w-full bg-slate-800 border border-slate-700 rounded px-3 py-2 text-sm text-white focus:outline-none focus:border-corporate-blue" />
                        </div>
                      </div>
                    )}
                    
                    <div className="mb-4">
                      <label className="block text-xs text-slate-400 mb-1">Observación (se guardará en historial)</label>
                      <textarea 
                        value={obs} onChange={e => setObs(e.target.value)}
                        placeholder="Ej: Cliente solicitó envío de propuesta actualizada..."
                        className="w-full bg-slate-800 border border-slate-700 rounded px-3 py-2 text-sm text-white resize-none focus:outline-none focus:border-corporate-blue"
                        rows={2}
                      />
                    </div>

                    <div className="flex justify-end gap-2">
                      <button type="button" onClick={() => setActioningId(null)}
                        className="px-4 py-2 text-xs font-medium rounded-lg text-slate-400 hover:text-white transition-colors">
                        Cancelar
                      </button>
                      <button type="submit" disabled={saving}
                        className="px-4 py-2 text-xs font-bold rounded-lg bg-corporate-blue hover:bg-corporate-blueDark text-white disabled:opacity-50 transition-colors">
                        {saving ? "Guardando..." : "Guardar Cambios"}
                      </button>
                    </div>
                  </form>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="fixed inset-y-0 right-0 z-[100] flex justify-end pointer-events-none">
      <div className="w-full max-w-xl bg-dark-bg h-full flex flex-col border-l border-dark-border shadow-[-20px_0_60px_-15px_rgba(0,0,0,0.5)] pointer-events-auto">
        
        {/* Header */}
        <div className="h-16 border-b border-dark-border bg-dark-surface flex items-center justify-between px-6 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-corporate-blue/20 flex items-center justify-center border border-corporate-blue/30">
              <CheckSquare className="w-4 h-4 text-corporate-blue" />
            </div>
            <h2 className="text-lg font-bold text-white">Gestor de Tareas</h2>
          </div>
          <button onClick={onClose} className="p-2 transition-colors rounded-lg flex items-center justify-center"
            style={{ color: "var(--muted-text)" }}
            onMouseEnter={(e) => { e.currentTarget.style.color = "var(--heading-text)"; e.currentTarget.style.backgroundColor = "var(--hover-bg)"; }}
            onMouseLeave={(e) => { e.currentTarget.style.color = "var(--muted-text)"; e.currentTarget.style.backgroundColor = "transparent"; }}>
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">
          {loading ? (
            <div className="space-y-4">
              <div className="h-6 w-32 bg-slate-800 rounded animate-pulse mb-4"></div>
              {[1, 2, 3].map((i) => (
                <div key={i} className="p-4 rounded-xl border border-dark-border bg-slate-900/40 animate-pulse">
                  <div className="flex justify-between items-start mb-2">
                    <div className="h-5 w-1/3 bg-slate-800 rounded"></div>
                    <div className="h-5 w-20 bg-slate-800 rounded"></div>
                  </div>
                  <div className="h-4 w-2/3 bg-slate-800 rounded mb-4"></div>
                  <div className="flex gap-4">
                    <div className="h-4 w-24 bg-slate-800 rounded"></div>
                    <div className="h-4 w-24 bg-slate-800 rounded"></div>
                  </div>
                </div>
              ))}
            </div>
          ) : tasks.length === 0 ? (
            <div className="flex flex-col items-center justify-center text-center h-40 text-slate-500">
              <CheckSquare className="w-12 h-12 mb-3 opacity-20" />
              <p>No tienes tareas pendientes.</p>
              <p className="text-xs mt-1">¡Buen trabajo!</p>
            </div>
          ) : (
            <div className="space-y-2">
              {renderSection("Atrasados", categorizedTasks.overdue, "text-red-400", "bg-red-400/10 border border-red-400/20")}
              {renderSection("Para Hoy", categorizedTasks.today, "text-green-400", "bg-green-400/10 border border-green-400/20")}
              {renderSection("Próximos", categorizedTasks.upcoming, "text-corporate-blue", "bg-corporate-blue/10 border border-corporate-blue/20")}
            </div>
          )}
        </div>
      </div>

      {quickViewClientId && (
        <ClientQuickViewModal
          isOpen={true}
          onClose={() => setQuickViewClientId(null)}
          clientId={quickViewClientId}
          softOverlay={true}
        />
      )}
    </div>
  );
}
