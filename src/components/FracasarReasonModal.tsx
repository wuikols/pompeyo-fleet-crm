"use client";

import { useState } from "react";
import { X, XCircle, AlertTriangle } from "lucide-react";

interface FracasarReasonModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (reason: string) => void;
  saving?: boolean;
}

// Cuadro para marcar una cotización como "Fracasada" pidiendo el motivo. Extraído de
// QuoteProjectEditor.tsx (donde vivía inline dentro de QuoteColumn) para poder
// reutilizarlo también desde el aviso flotante de "cotización por vencer" (Header.tsx).
export default function FracasarReasonModal({ isOpen, onClose, onConfirm, saving }: FracasarReasonModalProps) {
  const [fracasarReason, setFracasarReason] = useState("");

  if (!isOpen) return null;

  const handleClose = () => {
    setFracasarReason("");
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[160] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={handleClose} />
      <div className="relative w-full max-w-md rounded-2xl shadow-2xl animate-in fade-in zoom-in-95 duration-200" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
        <div className="flex items-center justify-between px-5 py-4" style={{ borderBottom: '1px solid var(--card-border)' }}>
          <h3 className="font-bold text-sm flex items-center gap-2" style={{ color: 'var(--heading-text)' }}>
            <XCircle className="w-4 h-4 text-red-400" /> Fracasar cotización
          </h3>
          <button onClick={handleClose} className="p-1.5 rounded-lg" style={{ color: 'var(--muted-text)' }}>
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 space-y-3">
          <p className="text-xs" style={{ color: 'var(--muted-text)' }}>
            La cotización quedará marcada como <strong className="text-red-400">Fracasada</strong>. Indica el <strong style={{ color: 'var(--heading-text)' }}>motivo</strong> (queda en la cotización y en la auditoría del cliente).
          </p>
          <textarea
            value={fracasarReason}
            onChange={(e) => setFracasarReason(e.target.value)}
            placeholder="Ej.: El cliente compró en otra marca por mejor precio / no concretó por presupuesto…"
            rows={4}
            autoFocus
            className="w-full rounded-lg px-3 py-2 text-sm outline-none resize-none"
            style={{ background: 'var(--input-bg, var(--card-bg))', border: '1px solid var(--card-border)', color: 'var(--heading-text)' }}
          />
          <div className="flex items-start gap-2 px-3 py-2 rounded-lg bg-red-500/10 border border-red-500/20">
            <AlertTriangle className="w-3.5 h-3.5 text-red-400 mt-0.5 shrink-0" />
            <p className="text-xs text-red-300">
              <strong>Esta acción es irreversible.</strong> Deberá crear un nuevo proyecto. La cotización fracasada no suma KPI.
            </p>
          </div>
        </div>
        <div className="px-5 py-4 flex items-center justify-end gap-2" style={{ borderTop: '1px solid var(--card-border)' }}>
          <button
            onClick={handleClose}
            className="px-4 py-2 rounded-lg text-sm font-medium transition-colors"
            style={{ background: 'var(--table-row-hover)', color: 'var(--muted-text)', border: '1px solid var(--card-border)' }}
          >
            Cancelar
          </button>
          <button
            onClick={() => { const reason = fracasarReason.trim(); setFracasarReason(""); onConfirm(reason); }}
            disabled={saving || !fracasarReason.trim()}
            className="px-5 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-sm font-bold transition-colors disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-2"
          >
            <XCircle className="w-4 h-4" /> Confirmar fracaso
          </button>
        </div>
      </div>
    </div>
  );
}
