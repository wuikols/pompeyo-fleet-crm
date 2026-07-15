"use client";

import { useState, useEffect } from "react";
import { Check, ChevronRight, AlertCircle, CheckCircle } from "lucide-react";

export type SalesStage = 
  | "Contacto Inicial"
  | "Análisis"
  | "Cotización Enviada"
  | "Negociación"
  | "Cierre";

const STAGES: SalesStage[] = [
  "Contacto Inicial",
  "Análisis",
  "Cotización Enviada",
  "Negociación",
  "Cierre"
];

interface SalesPathProps {
  projectId: string;
  currentStage: SalesStage;
  onStageChange?: (newStage: SalesStage) => void;
  readOnly?: boolean;
  isLost?: boolean;
}

export function SalesPath({ projectId, currentStage, onStageChange, readOnly = false, isLost = false }: SalesPathProps) {
  const [activeStage, setActiveStage] = useState<SalesStage>(currentStage);
  const [selectedStage, setSelectedStage] = useState<SalesStage>(currentStage);
  const [isUpdating, setIsUpdating] = useState(false);
  const [toast, setToast] = useState<{ type: "ok" | "err"; msg: string } | null>(null);

  useEffect(() => {
    setActiveStage(currentStage);
    setSelectedStage(currentStage);
  }, [currentStage]);

  const showToast = (type: "ok" | "err", msg: string) => {
    setToast({ type, msg });
    setTimeout(() => setToast(null), 3000);
  };

  const handleStageClick = (stage: SalesStage) => {
    if (readOnly) return;
    setSelectedStage(stage);
  };

  const handleMarkAsCurrent = async () => {
    if (readOnly || isUpdating || selectedStage === activeStage) return;

    setIsUpdating(true);
    try {
      const res = await fetch(`/api/quote-projects/${projectId}/stage`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ salesStage: selectedStage }),
      });

      if (!res.ok) {
        throw new Error("No se pudo actualizar la etapa");
      }

      setActiveStage(selectedStage);
      showToast("ok", `Etapa actualizada a ${selectedStage}`);
      if (onStageChange) {
        onStageChange(selectedStage);
      }
    } catch (error: any) {
      showToast("err", error.message || "Error al actualizar");
    } finally {
      setIsUpdating(false);
    }
  };

  const effectiveActiveStage = isLost ? "Cierre" : activeStage;
  const effectiveSelectedStage = isLost ? "Cierre" : selectedStage;

  const activeIndex = STAGES.indexOf(effectiveActiveStage);
  const selectedIndex = STAGES.indexOf(effectiveSelectedStage);

  return (
    <div className="w-full bg-[var(--card-bg)] border border-[var(--card-border)] rounded-xl shadow-sm mb-6 p-4">
      {/* Toast Notification */}
      {toast && (
        <div className={`fixed top-6 right-6 z-[200] flex items-center gap-3 px-4 py-3 rounded-xl shadow-2xl text-sm font-medium animate-in slide-in-from-right-4 duration-300 ${
          toast.type === "ok" 
            ? "bg-emerald-900/90 text-emerald-200 border border-emerald-700" 
            : "bg-red-900/90 text-red-200 border border-red-700"
        }`}>
          {toast.type === "ok" ? <CheckCircle className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
          {toast.msg}
        </div>
      )}

      {/* Path Bar */}
      <div className="flex h-10 w-full overflow-x-auto sm:overflow-hidden rounded-md scrollbar-thin" style={{ background: 'var(--table-header-bg)' }}>
        {STAGES.map((stage, idx) => {
          const isCompleted = idx < activeIndex;
          const isCurrent = idx === activeIndex;
          const isSelected = stage === selectedStage;
          
          let bgClass = "bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400";
          let bgStyle: any = {};
          let hoverClassCustom = "hover-opacity"; // We can handle hover via opacity or just leave it
          
          if (isCompleted) {
            bgClass = "bg-emerald-500 text-white";
            bgStyle = {};
          } else if (isCurrent) {
            bgClass = isLost 
              ? "bg-red-600 text-white shadow-[inset_0_-2px_0_rgba(0,0,0,0.2)]"
              : "bg-corporate-blue text-white shadow-[inset_0_-2px_0_rgba(0,0,0,0.2)]";
            bgStyle = {};
          } else if (isSelected) {
            bgClass = "bg-corporate-blue/10 text-corporate-blue border border-corporate-blue/20";
            bgStyle = {};
          }
          
          const label = (isLost && stage === "Cierre") ? "Perdida" : stage;
          const isHoverable = !readOnly && !isCurrent;
          return (
            <div
              key={stage}
              onClick={() => handleStageClick(stage)}
              className={`relative flex-1 min-w-[110px] sm:min-w-0 flex items-center justify-center text-sm font-medium group ${bgClass} ${isHoverable ? 'cursor-pointer hover:opacity-80 transition-opacity' : ''}`}
              style={{
                ...bgStyle,
                clipPath: idx === 0 
                  ? "polygon(0 0, calc(100% - 12px) 0, 100% 50%, calc(100% - 12px) 100%, 0 100%)" 
                  : idx === STAGES.length - 1 
                  ? "polygon(0 0, 100% 0, 100% 100%, 0 100%, 12px 50%)" 
                  : "polygon(0 0, calc(100% - 12px) 0, 100% 50%, calc(100% - 12px) 100%, 0 100%, 12px 50%)",
                // Pequeño margen negativo para que encajen las flechas
                marginLeft: idx > 0 ? "-6px" : "0",
                zIndex: isSelected ? 10 : STAGES.length - idx
              }}
            >
              <span className="flex items-center gap-1.5 pl-3 pr-4 truncate" style={{ color: bgClass.includes('text-white') ? 'white' : 'var(--card-text)' }}>
                {isCompleted ? <Check className="w-4 h-4 shrink-0" /> : null}
                <span className="truncate">{label}</span>
              </span>
            </div>
          );
        })}
      </div>

      {/* Manual Override Controls */}
      {!readOnly && selectedStage !== activeStage && (
        <div className="mt-4 flex items-center justify-between p-3 rounded-lg border animate-in fade-in slide-in-from-top-2" style={{ background: 'var(--input-bg)', borderColor: 'var(--card-border)' }}>
          <div className="flex items-center gap-2">
            <span className="text-sm" style={{ color: 'var(--muted-text)' }}>
              Has seleccionado la etapa <strong style={{ color: 'var(--heading-text)' }}>{selectedStage}</strong>.
            </span>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setSelectedStage(activeStage)}
              className="px-3 py-1.5 text-sm font-medium transition-colors"
              style={{ color: 'var(--muted-text)' }}
              onMouseEnter={(e) => e.currentTarget.style.color = 'var(--heading-text)'}
              onMouseLeave={(e) => e.currentTarget.style.color = 'var(--muted-text)'}
            >
              Cancelar
            </button>
            <button
              onClick={handleMarkAsCurrent}
              disabled={isUpdating}
              className="px-4 py-1.5 bg-corporate-blue hover:bg-corporate-blueDark text-white text-sm font-medium rounded-md shadow-sm transition-all disabled:opacity-50 flex items-center gap-2"
            >
              {isUpdating ? "Actualizando..." : "Marcar como Estado Actual"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
