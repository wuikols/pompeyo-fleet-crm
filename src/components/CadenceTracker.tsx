import React from "react";
import { Clock, CheckCircle2, AlertCircle, PlayCircle, StopCircle, ArrowRight } from "lucide-react";
import { format } from "date-fns";

export default function CadenceTracker({ cadences }: { cadences: any[] }) {
  if (!cadences || cadences.length === 0) {
    return (
      <div className="py-12 text-center text-sm text-slate-500 border border-dashed border-dark-border rounded-xl">
        No hay cadencias activas para este cliente.
      </div>
    );
  }

  // Display the most recent active cadence, or the latest one
  const activeCadence = cadences.find(c => c.status === "ACTIVE") || cadences[0];

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 p-5 rounded-xl border border-dark-border bg-dark-surface/30">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <h3 className="text-lg font-bold text-white">Cadencia de Seguimiento</h3>
            <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
              activeCadence.status === "ACTIVE" 
                ? "bg-green-500/10 text-green-400 border border-green-500/20"
                : activeCadence.status === "PAUSED"
                ? "bg-yellow-500/10 text-yellow-400 border border-yellow-500/20"
                : "bg-slate-700/40 text-slate-400 border border-slate-600/30"
            }`}>
              {activeCadence.status === "ACTIVE" ? "Activa" : activeCadence.status === "PAUSED" ? "Pausada" : "Completada"}
            </span>
          </div>
          <p className="text-sm text-slate-400">
            Fase actual: <strong className="text-white">{activeCadence.currentPhase}</strong>
          </p>
        </div>
        <div className="flex gap-2">
          {/* Controls can go here if needed in the future */}
        </div>
      </div>

      <div className="space-y-3">
        {activeCadence.touches?.map((touch: any, idx: number) => {
          const isPast = touch.status === "COMPLETED";
          const isCurrent = touch.status === "PENDING" && new Date(touch.scheduledDate) <= new Date();
          const isFuture = touch.status === "PENDING" && new Date(touch.scheduledDate) > new Date();
          const isOverdue = touch.status === "PENDING" && new Date(touch.scheduledDate) < new Date(new Date().setHours(0,0,0,0));

          return (
            <div key={touch.id} className={`flex items-start gap-4 p-4 rounded-xl border transition-all ${
              isPast ? "bg-dark-surface/20 border-dark-border/50" :
              isOverdue ? "bg-red-500/5 border-red-500/20" :
              isCurrent ? "bg-corporate-blue/5 border-corporate-blue/30 shadow-[0_0_15px_rgba(0,77,230,0.1)]" :
              "bg-dark-surface/10 border-dark-border/30"
            }`}>
              <div className="mt-1">
                {isPast ? (
                  <CheckCircle2 className="w-5 h-5 text-green-500" />
                ) : isOverdue ? (
                  <AlertCircle className="w-5 h-5 text-red-500" />
                ) : isCurrent ? (
                  <PlayCircle className="w-5 h-5 text-corporate-blueLight" />
                ) : (
                  <Clock className="w-5 h-5 text-slate-600" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-4 mb-1">
                  <h4 className={`font-semibold text-sm ${isPast ? "text-slate-300" : isOverdue ? "text-red-400" : isCurrent ? "text-corporate-blueLight" : "text-slate-400"}`}>
                    Toque {touch.touchNumber}: {touch.type}
                  </h4>
                  <span className={`text-[11px] font-medium whitespace-nowrap ${
                    isPast ? "text-slate-500" : isOverdue ? "text-red-400 font-bold" : "text-slate-400"
                  }`}>
                    {new Date(touch.scheduledDate).toLocaleDateString("es-CL", { weekday: 'short', day: '2-digit', month: 'short' })}
                  </span>
                </div>
                <p className={`text-xs ${isPast ? "text-slate-500" : "text-slate-400"}`}>
                  {touch.description}
                </p>
                
                {isOverdue && (
                  <div className="mt-2 inline-flex items-center gap-1.5 px-2 py-1 rounded bg-red-500/10 text-red-400 text-[10px] font-bold uppercase tracking-wider border border-red-500/20">
                    Atrasado
                  </div>
                )}
                {isCurrent && !isOverdue && (
                  <div className="mt-2 inline-flex items-center gap-1.5 px-2 py-1 rounded bg-corporate-blue/10 text-corporate-blueLight text-[10px] font-bold uppercase tracking-wider border border-corporate-blue/20">
                    Próximo
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
