"use client";

import { useState, useEffect } from "react";
import { X, Calendar } from "lucide-react";

const MESES = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"
];

interface EditProjectMonthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (month: number | null, year: number | null) => Promise<void>;
  currentMonth: number | null;
  currentYear: number | null;
  projectName: string;
}

export default function EditProjectMonthModal({
  isOpen,
  onClose,
  onConfirm,
  currentMonth,
  currentYear,
  projectName
}: EditProjectMonthModalProps) {
  const [month, setMonth] = useState<string>("");
  const [year, setYear] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setMonth(currentMonth ? currentMonth.toString() : "");
      setYear(currentYear ? currentYear.toString() : "");
    }
  }, [isOpen, currentMonth, currentYear]);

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    
    const selectedMonth = month ? parseInt(month, 10) : null;
    const selectedYear = year ? parseInt(year, 10) : null;
    
    try {
      await onConfirm(selectedMonth, selectedYear);
    } finally {
      setIsSubmitting(false);
    }
  };

  const yearOptions = (() => {
    const currentYr = new Date().getFullYear();
    return [currentYr, currentYr + 1, currentYr + 2, currentYr + 3];
  })();

  return (
    <div
      className="fixed inset-0 z-[160] flex items-center justify-center p-4 bg-slate-955/80 backdrop-blur-md animate-in fade-in duration-300"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        className="bg-dark-surface border border-dark-border rounded-2xl w-full max-w-sm shadow-2xl flex flex-col overflow-hidden animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-5 border-b border-dark-border flex items-center justify-between bg-slate-900/50">
          <div>
            <h2 className="text-lg font-semibold text-white flex items-center gap-2">
              <Calendar className="w-5 h-5 text-corporate-blue" />
              Editar Mes Venta
            </h2>
          </div>
          <button
            onClick={onClose}
            className="relative p-2 rounded-lg transition-all duration-300 cursor-pointer shrink-0 border group"
            style={{ color: "var(--muted-text)", borderColor: "var(--card-border)", backgroundColor: "var(--dropdown-bg)" }}
            onMouseEnter={(e) => { e.currentTarget.style.color = "var(--heading-text)"; e.currentTarget.style.backgroundColor = "var(--hover-bg)"; }}
            onMouseLeave={(e) => { e.currentTarget.style.color = "var(--muted-text)"; e.currentTarget.style.backgroundColor = "var(--dropdown-bg)"; }}
            title="Cerrar"
          >
            <X className="w-4 h-4 transition-transform duration-300 group-hover:rotate-90 group-hover:scale-110" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit}>
          <div className="p-6 space-y-4">
            <div>
              <p className="text-sm text-slate-400 mb-4">
                Proyecto: <span className="font-semibold text-white">{projectName}</span>
              </p>
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                Mes estimado de compra
              </label>
              <div className="flex gap-2">
                <select
                  value={month}
                  onChange={(e) => setMonth(e.target.value)}
                  className="w-full bg-slate-900/50 border border-dark-border rounded-lg px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue focus:border-transparent transition-all text-sm cursor-pointer"
                >
                  <option value="">Mes</option>
                  {MESES.map((m, idx) => (
                    <option key={m} value={idx + 1}>{m}</option>
                  ))}
                </select>
                <select
                  value={year}
                  onChange={(e) => setYear(e.target.value)}
                  className="w-32 bg-slate-900/50 border border-dark-border rounded-lg px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue focus:border-transparent transition-all text-sm cursor-pointer"
                >
                  <option value="">Año</option>
                  {yearOptions.map((y) => (
                    <option key={y} value={y}>{y}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="p-5 border-t border-dark-border bg-slate-900/50 flex justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg font-medium transition-all text-sm cursor-pointer border border-dark-border"
              disabled={isSubmitting}
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 bg-corporate-blue hover:bg-corporate-blueDark text-white rounded-lg font-semibold transition-all text-sm cursor-pointer shadow-[0_0_15px_rgba(0,77,230,0.3)] disabled:opacity-50"
            >
              {isSubmitting ? "Guardando..." : "Guardar"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

