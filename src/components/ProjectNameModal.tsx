"use client";

import { useState, useEffect, useRef } from "react";
import { X, FolderOpen, ChevronRight } from "lucide-react";

const MESES = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"
];

interface ProjectNameModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (
    projectName: string,
    projectedUnits: number | null,
    observations: string,
    estimatedPurchaseMonth: number | null,
    estimatedPurchaseYear: number | null
  ) => void;
  clientName?: string;
}

export default function ProjectNameModal({ isOpen, onClose, onConfirm, clientName }: ProjectNameModalProps) {
  const [projectName, setProjectName] = useState("");
  const [projectedUnits, setProjectedUnits] = useState<string>("");
  const [observations, setObservations] = useState("");
  const [estimatedMonth, setEstimatedMonth] = useState<string>("");
  const [estimatedYear, setEstimatedYear] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      const now = new Date();
      const monthYear = `${MESES[now.getMonth()]} ${now.getFullYear()}`;
      const defaultName = clientName
        ? `Proyecto ${clientName} - ${monthYear}`
        : `Proyecto de Flota - ${monthYear}`;

      setProjectName(defaultName);
      setProjectedUnits("");
      setObservations("");
      setEstimatedMonth("");
      setEstimatedYear("");
      setError(null);

      setTimeout(() => {
        if (inputRef.current) {
          inputRef.current.focus();
          inputRef.current.select();
        }
      }, 100);
    }
  }, [isOpen, clientName]);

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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectName.trim() || !projectedUnits.trim() || !estimatedMonth || !estimatedYear) {
      setError("Por favor completa todos los campos requeridos.");
      return;
    }
    
    setError(null);
    const units = parseInt(projectedUnits, 10);
    const month = parseInt(estimatedMonth, 10);
    const year = parseInt(estimatedYear, 10);
    
    onConfirm(
      projectName.trim(),
      units > 0 ? units : null,
      observations.trim(),
      month,
      year
    );
  };

  const yearOptions = (() => {
    const currentYear = new Date().getFullYear();
    return [currentYear, currentYear + 1, currentYear + 2];
  })();

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-955/80 backdrop-blur-md animate-in fade-in duration-300"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        className="bg-dark-surface border border-dark-border rounded-2xl w-full max-w-md shadow-2xl flex flex-col overflow-hidden animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-6 border-b border-dark-border flex items-center justify-between bg-slate-900/50">
          <div>
            <h2 className="text-xl font-semibold text-white flex items-center gap-2">
              <FolderOpen className="w-5 h-5 text-corporate-blue" />
              Nombre del Proyecto
            </h2>
            <p className="text-sm text-slate-400 mt-1">
              Asigne un nombre y la proyección de compra para este proyecto.
            </p>
          </div>
          <button
            onClick={onClose}
            className="relative p-2 text-slate-400 hover:text-white rounded-xl bg-slate-800/40 hover:bg-corporate-orange/10 border border-slate-700/50 hover:border-corporate-orange/40 transition-all duration-300 group shadow-md shrink-0 cursor-pointer"
            title="Cerrar"
          >
            <X className="w-5 h-5 transition-transform duration-300 group-hover:rotate-90 group-hover:scale-110" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit}>
          <div className="p-6 space-y-4">
            <div>
              <label htmlFor="projectName" className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                Nombre del Proyecto <span className="text-red-400">*</span>
              </label>
              <input
                ref={inputRef}
                type="text"
                id="projectName"
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                placeholder="Ej: Proyecto Flota KIA Frontier..."
                className="w-full bg-slate-900/50 border border-dark-border rounded-lg px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue focus:border-transparent transition-all placeholder:text-slate-600 text-sm"
                required
              />
            </div>

            <div>
              <label htmlFor="projectedUnits" className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                ¿Cuántas unidades proyectas que comprará el cliente? <span className="text-red-400">*</span>
              </label>
              <input
                type="number"
                id="projectedUnits"
                value={projectedUnits}
                onChange={(e) => setProjectedUnits(e.target.value)}
                placeholder="Ej: 5"
                min="1"
                className="w-full bg-slate-900/50 border border-dark-border rounded-lg px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue focus:border-transparent transition-all placeholder:text-slate-600 text-sm"
                required
              />
              <p className="mt-1.5 text-xs text-slate-500">
                Este dato se usará para calcular la precisión de tus proyecciones de venta.
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                ¿En qué mes estimas que comprará? <span className="text-red-400">*</span>
              </label>
              <div className="flex gap-2">
                <select
                  id="estimatedMonth"
                  value={estimatedMonth}
                  onChange={(e) => setEstimatedMonth(e.target.value)}
                  className="w-full bg-slate-900/50 border border-dark-border rounded-lg px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue focus:border-transparent transition-all text-sm"
                  required
                >
                  <option value="">Mes</option>
                  {MESES.map((m, idx) => (
                    <option key={m} value={idx + 1}>{m}</option>
                  ))}
                </select>
                <select
                  id="estimatedYear"
                  value={estimatedYear}
                  onChange={(e) => setEstimatedYear(e.target.value)}
                  className="w-40 bg-slate-900/50 border border-dark-border rounded-lg px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue focus:border-transparent transition-all text-sm"
                  required
                >
                  <option value="">Año</option>
                  {yearOptions.map((y) => (
                    <option key={y} value={y}>{y}</option>
                  ))}
                </select>
              </div>
              <p className="mt-1.5 text-xs text-slate-500">
                Se usa para el resumen de &ldquo;clientes propensos a comprar&rdquo; del módulo Cotizaciones.
              </p>
            </div>

            <div>
              <label htmlFor="observations" className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                Observaciones
                <span className="ml-2 normal-case font-normal text-slate-500">(opcional)</span>
              </label>
              <textarea
                id="observations"
                value={observations}
                onChange={(e) => setObservations(e.target.value)}
                placeholder="Ej: Cliente interesado en modelos SUV, requiere financiamiento..."
                rows={3}
                className="w-full bg-slate-900/50 border border-dark-border rounded-lg px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue focus:border-transparent transition-all placeholder:text-slate-600 text-sm resize-none"
              />
              <p className="mt-1.5 text-xs text-slate-500">
                Se registrará como interacción en el perfil del cliente.
              </p>
            </div>
          </div>

          {/* Footer */}
          <div className="p-6 border-t border-dark-border bg-slate-900/50 flex flex-col gap-4">
            {error && (
              <div className="text-red-400 text-sm font-medium bg-red-500/10 p-3 rounded-lg border border-red-500/20 text-center">
                {error}
              </div>
            )}
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg font-medium transition-all text-sm cursor-pointer border border-dark-border"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-5 py-2.5 bg-corporate-blue hover:bg-corporate-blueDark text-white rounded-lg font-semibold transition-all flex items-center justify-center gap-1.5 text-sm cursor-pointer shadow-[0_0_15px_rgba(0,77,230,0.3)]"
              >
                Continuar al Editor
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
