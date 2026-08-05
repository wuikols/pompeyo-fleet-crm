"use client";

import { AlertTriangle } from "lucide-react";

interface ConfirmModalProps {
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Modal de confirmación propio del sistema, para reemplazar window.confirm()
 * (bloqueante y con estilo del navegador) en acciones destructivas.
 */
export default function ConfirmModal({ message, confirmLabel = "Eliminar", cancelLabel = "Cancelar", onConfirm, onCancel }: ConfirmModalProps) {
  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-dark-bg/80 backdrop-blur-md" onClick={onCancel} />
      <div className="relative w-full max-w-sm bg-dark-surface border border-dark-border rounded-2xl shadow-2xl p-6 animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-start gap-3 mb-5">
          <div className="p-2 rounded-full bg-red-500/10 shrink-0">
            <AlertTriangle className="w-5 h-5 text-red-400" />
          </div>
          <p className="text-sm text-slate-200 leading-relaxed pt-1">{message}</p>
        </div>
        <div className="flex justify-end gap-3">
          <button onClick={onCancel} className="px-4 py-2 text-sm font-semibold text-slate-400 hover:text-white transition-colors">
            {cancelLabel}
          </button>
          <button onClick={onConfirm} className="px-5 py-2 bg-red-500/90 hover:bg-red-500 text-white rounded-xl text-sm font-bold transition-all">
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
