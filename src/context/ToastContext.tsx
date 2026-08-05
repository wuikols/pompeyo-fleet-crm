"use client";

import React, { createContext, useContext, useState, useCallback, useRef } from "react";
import { CheckCircle2, AlertCircle, X } from "lucide-react";

type ToastType = "success" | "error";
interface ToastState { type: ToastType; message: string; }

interface ToastContextType {
  showToast: (type: ToastType, message: string) => void;
}

const ToastContext = createContext<ToastContextType>({ showToast: () => {} });

/**
 * Toast único compartido por toda la app — antes cada pantalla (Cotizador, Negocios,
 * Permisos, Leads, Precios, Homologación, ficha de cliente...) reimplementaba su propio
 * toast con colores/posición/duración distintos (algunos ni siquiera flotaban). Ahora
 * todos usan useToast() de acá, con el mismo look y comportamiento en cualquier pantalla.
 */
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toast, setToast] = useState<ToastState | null>(null);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((type: ToastType, message: string) => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    setToast({ type, message });
    timeoutRef.current = setTimeout(() => setToast(null), 4000);
  }, []);

  const close = useCallback(() => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    setToast(null);
  }, []);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      {toast && (
        <div className="fixed top-6 right-6 z-[250] animate-in slide-in-from-top-4 fade-in duration-300 pointer-events-none">
          <div
            className={`pointer-events-auto flex items-center gap-3 px-4 py-3 rounded-xl shadow-2xl text-sm font-medium border ${
              toast.type === "success"
                ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-400"
                : "bg-red-500/10 border-red-500/20 text-red-400"
            }`}
            style={{ backdropFilter: "blur(12px)" }}
          >
            {toast.type === "success" ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
            <span>{toast.message}</span>
            <button onClick={close} className="ml-1 opacity-70 hover:opacity-100 transition-opacity shrink-0" aria-label="Cerrar">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
