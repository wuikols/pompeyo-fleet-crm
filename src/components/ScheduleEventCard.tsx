"use client";

import React, { useState } from "react";
import { Building2, MapPinned, Clock, Check, X, RotateCcw, FileText, Plus, Trash2, History } from "lucide-react";

interface ScheduleEventCardProps {
  item: any;
  statusMeta: (status: string) => { label: string; color: string; bg: string; border: string };
  onComplete: (item: any) => void;
  onCancel: (item: any) => void;
  onReopen: (item: any) => void;
  onReschedule: (item: any) => void;
  onViewMinuta: (minutaId: string) => void;
  onCreateMinuta: (itemId: string) => void;
  onDelete?: (item: any) => void;
}

export default function ScheduleEventCard({
  item,
  statusMeta,
  onComplete,
  onCancel,
  onReopen,
  onReschedule,
  onViewMinuta,
  onCreateMinuta,
  onDelete
}: ScheduleEventCardProps) {
  const sm = statusMeta(item.status);
  const isClosed = item.status === "completada" || item.status === "cancelada" || item.status === "reagendada";

  // Format date as DD/MM/AAAA
  const formattedDate = (() => {
    if (!item.date) return "";
    const parts = item.date.split("-");
    if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
    return item.date;
  })();

  const [showHistory, setShowHistory] = useState(false);
  const hasHistory = item.history && item.history.length > 0;

  return (
    <div
      key={item.id}
      className={`p-4 rounded-2xl flex items-start gap-4 transition-all duration-300 border backdrop-blur-sm ${
        isClosed 
          ? "bg-dark-surface/40 border-dark-border/50 opacity-75" 
          : "bg-gradient-to-b from-dark-surface/80 to-dark-surface/40 border-dark-border shadow-md shadow-black/20 hover:border-corporate-blue/30"
      }`}
    >
      <div className={`mt-1 w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-inner ${
        item.type.includes("Piso") || item.type.includes("Presencial") 
          ? "bg-corporate-blue/10 border border-corporate-blue/20 text-corporate-blue" 
          : "bg-corporate-orange/10 border border-corporate-orange/20 text-corporate-orange"
      }`}>
        {item.type.includes("Terreno") || item.type.includes("Técnica") ? (
          <MapPinned className="w-5 h-5" />
        ) : (
          <Building2 className="w-5 h-5" />
        )}
      </div>
      
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between mb-1.5 gap-2">
          <p className="font-bold text-[15px] truncate text-slate-100">{item.type}</p>
          <span
            className="text-[10px] font-bold px-2.5 py-1 rounded-md uppercase border shrink-0 tracking-wider"
            style={{ background: sm.bg, color: sm.color, borderColor: sm.border }}
          >
            {sm.label}
          </span>
        </div>
        
        <p className={`text-sm mb-2.5 line-clamp-2 ${isClosed ? "text-slate-500 line-through" : "text-slate-300"}`}>
          {item.description}
        </p>

        {hasHistory && (
          <button 
            onClick={() => setShowHistory(!showHistory)}
            className="text-xs text-corporate-blue hover:underline mb-2 flex items-center gap-1"
          >
            <History className="w-3 h-3" /> 
            {showHistory ? "Ocultar historial" : "Ver historial"}
          </button>
        )}
        
        {showHistory && hasHistory && (
          <div className="mb-3 pl-2 border-l-2 border-corporate-blue/30 space-y-2 bg-dark-surface/50 p-2 rounded-md">
            {item.history.map((entry: any, i: number) => (
              <div key={i} className="text-xs text-slate-300">
                <div className="flex gap-2 items-center flex-wrap">
                  <span className="font-semibold text-slate-200 capitalize">{entry.action}:</span>
                  <span className="text-slate-400">
                    {new Date(entry.date).toLocaleString('es-CL', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                  </span>
                  <span className="text-slate-500">por {entry.user}</span>
                </div>
                {entry.comment && <p className="mt-0.5 text-slate-400 italic">"{entry.comment}"</p>}
              </div>
            ))}
          </div>
        )}
        
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 flex-wrap">
          <span className="flex items-center gap-1.5 text-xs font-medium text-slate-400 bg-dark-bg/50 px-2 py-1 rounded-md border border-dark-border/50">
            <Clock className="w-3.5 h-3.5 text-corporate-blue" />
            {formattedDate}{item.time ? ` · ${item.time}` : ""}
          </span>
          
          <div className="flex items-center gap-2 flex-wrap">
            {/* Primary Actions */}
            {!isClosed && (
              <button
                onClick={() => onComplete(item)}
                className="flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-lg transition-all bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 hover:bg-emerald-500/20 hover:scale-105"
              >
                <Check className="w-3 h-3" /> Completar
              </button>
            )}
            
            {/* Reabrir Action (for closed items) */}
            {isClosed && (
              <button
                onClick={() => onReopen(item)}
                className="flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-lg transition-all bg-dark-bg text-slate-400 border border-dark-border hover:text-slate-200 hover:border-slate-600"
              >
                <RotateCcw className="w-3 h-3" /> Reabrir
              </button>
            )}

            {/* Minuta Action (Contextual Primary) */}
            {item.type.includes("Reunión") && (
              item.minutaId ? (
                <button
                  onClick={() => onViewMinuta(item.minutaId)}
                  className="flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-lg transition-all bg-corporate-blue/10 text-blue-400 border border-corporate-blue/20 hover:bg-corporate-blue/20 hover:scale-105"
                >
                  <FileText className="w-3 h-3" /> Ver Minuta
                </button>
              ) : (
                <button
                  onClick={() => onCreateMinuta(item.id)}
                  className="flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-lg transition-all bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 hover:bg-emerald-500/20 hover:scale-105"
                >
                  <Plus className="w-3 h-3" /> Crear Minuta
                </button>
              )
            )}

            {/* Secondary Actions */}
            {!isClosed && (
              <div className="flex items-center gap-1.5 ml-1 pl-2 border-l border-dark-border/60">
                <button
                  onClick={() => onReschedule(item)}
                  className="flex items-center justify-center p-1.5 rounded-md transition-all text-orange-400 hover:bg-orange-500/10 hover:text-orange-300"
                  title="Reagendar"
                >
                  <Clock className="w-4 h-4" />
                </button>
                <button
                  onClick={() => onCancel(item)}
                  className="flex items-center justify-center p-1.5 rounded-md transition-all text-red-400 hover:bg-red-500/10 hover:text-red-300"
                  title="Cancelar"
                >
                  <X className="w-4 h-4" />
                </button>
                {onDelete && (
                  <button
                    onClick={() => onDelete(item)}
                    className="flex items-center justify-center p-1.5 rounded-md transition-all text-red-500/50 hover:bg-red-500/10 hover:text-red-400"
                    title="Eliminar agendamiento"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            )}
            {/* Delete for closed items (admin only) */}
            {isClosed && onDelete && (
              <div className="flex items-center gap-1.5 ml-1 pl-2 border-l border-dark-border/60">
                <button
                  onClick={() => onDelete(item)}
                  className="flex items-center justify-center p-1.5 rounded-md transition-all text-red-500/50 hover:bg-red-500/10 hover:text-red-400"
                  title="Eliminar agendamiento"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
