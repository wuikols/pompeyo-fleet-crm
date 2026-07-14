"use client";

import React, { useMemo } from "react";
import { Check, X, RotateCcw, Clock, Calendar, CheckCircle2, Circle, Trash2 } from "lucide-react";

interface TimelineEvent {
  id: string;
  source: "activity" | "schedule";
  type: string;
  description: string;
  timestamp: number; // For sorting
  dateStr: string;
  timeStr: string;
  status?: string;
  user?: string;
  minutaId?: string;
  raw: any;
}

interface GlobalTimelineProps {
  activities: any[];
  scheduleItems: any[];
  onCompleteSchedule: (item: any) => void;
  onCancelSchedule: (item: any) => void;
  onViewMinuta: (minutaId: string) => void;
  canDelete?: boolean;
  onDeleteInteraction?: (id: string) => void;
  onDeleteSchedule?: (id: string) => void;
}

export default function GlobalTimeline({ activities, scheduleItems, onCompleteSchedule, onCancelSchedule, onViewMinuta, canDelete, onDeleteInteraction, onDeleteSchedule }: GlobalTimelineProps) {
  
  // Merge and sort events
  const events = useMemo(() => {
    const list: TimelineEvent[] = [];

    // Add past activities
    activities.forEach(a => {
      // Usar dateIso que viene del padre, o rawDate
      const ts = new Date(a.dateIso || a.rawDate || a.date).getTime() || 0;
      list.push({
        id: `act_${a.id}`,
        source: "activity",
        type: a.type,
        description: a.description,
        timestamp: ts,
        dateStr: a.date,
        timeStr: "",
        user: a.user,
        minutaId: a.minutaId,
        raw: a
      });
    });

    // Add schedule items
    scheduleItems.forEach(s => {
      const ts = new Date(`${s.date}T${s.time || "00:00"}:00`).getTime() || 0;
      list.push({
        id: `sch_${s.id}`,
        source: "schedule",
        type: s.type,
        description: s.description,
        timestamp: ts,
        dateStr: s.date,
        timeStr: s.time || "",
        status: s.status, // "pendiente", "completada", "cancelada"
        user: s.createdBy || "Sistema",
        raw: s
      });
    });

    // Sort descending (newest / furthest future first)
    return list.sort((a, b) => b.timestamp - a.timestamp);
  }, [activities, scheduleItems]);

  const getEventIcon = (ev: TimelineEvent) => {
    if (ev.source === "schedule") {
      if (ev.status === "completada") return <CheckCircle2 className="w-4 h-4 text-emerald-400" />;
      if (ev.status === "cancelada") return <X className="w-4 h-4 text-red-400" />;
      if (ev.status === "reagendada") return <RotateCcw className="w-4 h-4 text-blue-400" />;
      return <Circle className="w-4 h-4 text-corporate-orange" />;
    }
    // Activity icons
    if (ev.type === "Llamada") return <div className="w-3 h-3 rounded-full bg-blue-400" />;
    if (ev.type === "Correo") return <div className="w-3 h-3 rounded-full bg-purple-400" />;
    if (ev.type === "WhatsApp") return <div className="w-3 h-3 rounded-full bg-green-400" />;
    if (ev.type === "Minuta") return <div className="w-3 h-3 rounded-full bg-violet-400" />;
    return <div className="w-3 h-3 rounded-full bg-slate-400" />;
  };

  const now = Date.now();

  return (
    <div className="relative border-l-2 border-dark-border ml-4 space-y-6 py-4">
      {events.length === 0 && (
        <div className="pl-6 text-sm text-slate-500 py-4">No hay historial registrado para este cliente.</div>
      )}
      
      {events.map(ev => {
        const isFuture = ev.timestamp > now;
        const isSchedule = ev.source === "schedule";
        
        return (
          <div key={ev.id} className="pl-6 relative group">
            {/* Timeline Dot */}
            <div className="absolute -left-2 top-2 w-4 h-4 rounded-full bg-dark-bg flex items-center justify-center ring-4 ring-dark-bg">
              {getEventIcon(ev)}
            </div>

            {/* Event Card */}
            <div className={`p-4 rounded-xl border transition-colors ${
              isFuture && ev.status === "pendiente" 
                ? "bg-corporate-orange/5 border-corporate-orange/20" 
                : "bg-dark-surface/40 hover:bg-dark-surface/60 border-dark-border"
            }`}>
              <div className="flex items-center justify-between mb-2">
                <span className={`text-[10px] sm:text-xs font-bold px-2 py-0.5 rounded uppercase tracking-wider border ${
                  isSchedule ? "bg-corporate-orange/10 text-corporate-orange border-corporate-orange/20" : "bg-slate-500/10 text-slate-400 border-slate-500/20"
                }`}>
                  {isSchedule ? `Agendamiento ${ev.type}` : ev.type}
                </span>
                <span className="text-xs text-slate-400 flex items-center gap-1">
                  <Clock className="w-3 h-3" /> {ev.dateStr} {ev.timeStr ? `· ${ev.timeStr}` : ""}
                </span>
              </div>
              
              <p className={`text-sm mb-2 ${ev.status === "cancelada" ? "line-through text-slate-500" : ev.status === "reagendada" ? "text-blue-200" : "text-slate-200"}`}>
                {ev.description}
              </p>

              {/* Actions for pending schedules */}
              {isSchedule && ev.status === "pendiente" && (
                <div className="flex items-center gap-2 mt-3 pt-3 border-t border-dark-border/50">
                  <button
                    onClick={() => onCompleteSchedule(ev.raw)}
                    className="flex items-center gap-1 text-[10px] font-bold px-2.5 py-1 rounded transition-all bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 hover:bg-emerald-500/20"
                  >
                    <Check className="w-3 h-3" /> Marcar Completada
                  </button>
                  <button
                    onClick={() => onCancelSchedule(ev.raw)}
                    className="flex items-center gap-1 text-[10px] font-bold px-2.5 py-1 rounded transition-all bg-red-500/10 text-red-400 border border-red-500/20 hover:bg-red-500/20"
                  >
                    <X className="w-3 h-3" /> Cancelar
                  </button>
                </div>
              )}

              {/* View Minuta Link */}
              {!isSchedule && ev.minutaId && (
                <button
                  onClick={() => onViewMinuta(ev.minutaId!)}
                  className="mt-2 text-xs font-bold text-corporate-blueLight hover:underline cursor-pointer"
                >
                  Ver Minuta Asociada
                </button>
              )}

              <div className="flex items-center justify-between mt-2">
                <p className="text-[10px] font-medium text-slate-500">
                  {isSchedule ? "Agendado por: " : "Registrado por: "}
                  <span className="text-slate-400">{ev.user}</span>
                </p>
                {canDelete && (
                  <button
                    onClick={() => {
                      if (isSchedule && onDeleteSchedule) {
                        onDeleteSchedule(ev.raw.id);
                      } else if (!isSchedule && onDeleteInteraction) {
                        onDeleteInteraction(ev.raw.id);
                      }
                    }}
                    title="Eliminar registro"
                    className="p-1 rounded-md text-red-500/50 hover:bg-red-500/10 hover:text-red-400 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
