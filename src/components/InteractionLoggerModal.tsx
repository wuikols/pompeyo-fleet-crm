"use client";

import { useState, useEffect } from "react";
import { X, Calendar, Phone, Mail, FileText, CheckCircle2 } from "lucide-react";

interface InteractionLoggerModalProps {
  isOpen: boolean;
  onClose: () => void;
  clientName?: string;
}

export function InteractionLoggerModal({ isOpen, onClose, clientName = "Nuevo Cliente" }: InteractionLoggerModalProps) {
  const [type, setType] = useState<"Llamada" | "Reunión" | "Email" | "Nota">("Llamada");
  const [date, setDate] = useState("");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    if (isOpen) {
      window.addEventListener("keydown", handleKeyDown);
    }
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-300"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div 
        className="bg-dark-surface border border-dark-border rounded-2xl w-full max-w-lg shadow-2xl flex flex-col overflow-hidden animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        
        {/* Header */}
        <div className="p-6 border-b border-dark-border flex items-center justify-between bg-slate-900/50">
          <div>
            <h2 className="text-xl font-semibold text-white flex items-center gap-2">
              <Calendar className="w-5 h-5 text-corporate-blue" />
              Registrar Interacción
            </h2>
            <p className="text-sm text-slate-400 mt-1">
              Oportunidad: <span className="font-medium text-slate-300">{clientName}</span>
            </p>
          </div>
          <button 
            onClick={onClose}
            className="relative p-2 text-slate-400 hover:text-white rounded-xl bg-slate-800/40 hover:bg-corporate-orange/10 border border-slate-700/50 hover:border-corporate-orange/40 transition-all duration-300 group shadow-md hover:shadow-corporate-orange/10 shrink-0 cursor-pointer"
            title="Cerrar"
          >
            <X className="w-5 h-5 transition-transform duration-300 group-hover:rotate-90 group-hover:scale-110" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-6 overflow-y-auto">
          
          {/* Tipo de Interacción */}
          <div className="space-y-3">
            <label className="text-sm font-medium text-slate-300">Tipo de Contacto</label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[
                { id: "Llamada", icon: Phone, color: "text-green-400", bg: "bg-green-400/10" },
                { id: "Reunión", icon: Calendar, color: "text-blue-400", bg: "bg-blue-400/10" },
                { id: "Email", icon: Mail, color: "text-purple-400", bg: "bg-purple-400/10" },
                { id: "Nota", icon: FileText, color: "text-corporate-orange", bg: "bg-corporate-orange/10" },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setType(item.id as any)}
                  className={`flex flex-col items-center justify-center gap-2 p-3 rounded-xl border transition-all cursor-pointer ${
                    type === item.id 
                      ? "border-corporate-blue bg-corporate-blue/10" 
                      : "border-dark-border bg-slate-900/50 hover:bg-dark-surface"
                  }`}
                >
                  <item.icon className={`w-5 h-5 ${item.color}`} />
                  <span className="text-xs font-medium text-slate-300">{item.id}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <label className="text-sm font-medium text-slate-300">Fecha y Hora (Opcional)</label>
            <input 
              type="datetime-local" 
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full bg-slate-900/50 border border-dark-border rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue focus:border-transparent transition-all"
            />
          </div>

          <div className="space-y-3">
            <label className="text-sm font-medium text-slate-300">Resumen / Notas</label>
            <textarea 
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={4}
              placeholder="Detalles de lo conversado..."
              className="w-full bg-slate-900/50 border border-dark-border rounded-lg px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue focus:border-transparent transition-all placeholder:text-slate-500 resize-none"
            />
          </div>

        </div>

        {/* Footer */}
        <div className="p-6 border-t border-dark-border bg-slate-900/50 flex justify-end gap-3">
          <button 
            onClick={onClose}
            className="px-4 py-2 font-medium text-slate-300 hover:text-white transition-colors cursor-pointer"
          >
            Omitir por ahora
          </button>
          <button 
            onClick={() => {
              // Simulate save
              setTimeout(onClose, 500);
            }}
            className="px-6 py-2 bg-corporate-blue hover:bg-corporate-blueDark text-white rounded-lg font-medium shadow-[0_0_15px_rgba(0,77,230,0.4)] transition-all flex items-center gap-2 cursor-pointer"
          >
            <CheckCircle2 className="w-5 h-5" />
            Guardar Registro
          </button>
        </div>

      </div>
    </div>
  );
}
