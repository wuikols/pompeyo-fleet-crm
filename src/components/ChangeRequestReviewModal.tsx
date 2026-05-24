"use client";

import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, CheckCircle2, X, ShieldCheck } from "lucide-react";
import { useAuth } from "@/context/AuthContext";

interface ChangeRequestReviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  request: any | null; // ClientChangeRequest enriched
  onResolved?: () => void;
}

export default function ChangeRequestReviewModal({ isOpen, onClose, request, onResolved }: ChangeRequestReviewModalProps) {
  const { user } = useAuth();
  const [rejectionReason, setRejectionReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isOpen) {
      setRejectionReason("");
      setError("");
    }
  }, [isOpen]);

  if (!isOpen || !request) return null;

  const isApprover = !!user && ["Administrador", "Jefatura", "Gerencia"].includes(user.role);
  let parsed: Record<string, { before: any; after: any }> = {};
  try { parsed = JSON.parse(request.changes || "{}"); } catch {}
  const fields = Object.keys(parsed);

  const handleApprove = async () => {
    if (!isApprover) return;
    setBusy(true); setError("");
    try {
      const res = await fetch(`/api/client-change-requests/${request.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "approve", reviewerId: user!.id }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error || "Error al aprobar");
        return;
      }
      onResolved?.();
      onClose();
    } finally { setBusy(false); }
  };

  const handleReject = async () => {
    if (!isApprover) return;
    if (!rejectionReason.trim()) {
      setError("Debes indicar el motivo del rechazo.");
      return;
    }
    setBusy(true); setError("");
    try {
      const res = await fetch(`/api/client-change-requests/${request.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "reject",
          reviewerId: user!.id,
          rejectionReason: rejectionReason.trim(),
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error || "Error al rechazar");
        return;
      }
      onResolved?.();
      onClose();
    } finally { setBusy(false); }
  };

  const fmt = (v: any) => {
    if (v === null || v === undefined || v === "") return "—";
    if (typeof v === "object") return JSON.stringify(v);
    return String(v);
  };

  const content = (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div
        className="rounded-2xl w-full max-w-2xl shadow-2xl flex flex-col overflow-hidden animate-in zoom-in-95 duration-200 max-h-[90vh]"
        style={{ background: "var(--dropdown-bg)", border: "1px solid var(--card-border)" }}
      >
        {/* Header */}
        <div className="p-5 flex items-start justify-between" style={{ borderBottom: "1px solid var(--card-border)" }}>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-corporate-blue/15 rounded-lg flex items-center justify-center border border-corporate-blue/20">
              <ShieldCheck className="w-5 h-5 text-corporate-blue" />
            </div>
            <div>
              <h2 className="text-lg font-semibold" style={{ color: "var(--heading-text)" }}>Solicitud de cambio · {request.client?.name || "Cliente"}</h2>
              <p className="text-xs mt-0.5" style={{ color: "var(--muted-text)" }}>
                Solicitada por <strong>{request.requestedBy?.name || "Vendedor"}</strong> ·{" "}
                {new Date(request.createdAt).toLocaleString("es-CL", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg transition-colors" style={{ color: "var(--muted-text)" }}>
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {request.reason && (
            <div className="rounded-lg p-3 text-xs" style={{ background: "var(--badge-bg)" }}>
              <p className="font-semibold mb-1" style={{ color: "var(--muted-text)" }}>Motivo del vendedor:</p>
              <p style={{ color: "var(--card-text)" }}>{request.reason}</p>
            </div>
          )}

          {request.status === "rejected" && request.rejectionReason && (
            <div className="rounded-lg p-3 text-xs bg-red-500/10 border border-red-500/20">
              <p className="font-semibold mb-1 text-red-400">Rechazada por {request.reviewedBy?.name}:</p>
              <p className="text-red-300">{request.rejectionReason}</p>
            </div>
          )}

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: "var(--muted-text)" }}>
              Campos a modificar ({fields.length})
            </h3>
            <div className="rounded-xl overflow-hidden" style={{ border: "1px solid var(--card-border)" }}>
              <table className="w-full text-xs">
                <thead>
                  <tr style={{ background: "var(--table-header-bg)" }}>
                    <th className="py-2 px-3 text-left font-semibold uppercase" style={{ color: "var(--muted-text)" }}>Campo</th>
                    <th className="py-2 px-3 text-left font-semibold uppercase" style={{ color: "var(--muted-text)" }}>Antes</th>
                    <th className="py-2 px-3 text-left font-semibold uppercase" style={{ color: "var(--muted-text)" }}>Propuesto</th>
                  </tr>
                </thead>
                <tbody>
                  {fields.map((f) => (
                    <tr key={f} style={{ borderTop: "1px solid var(--card-border)" }}>
                      <td className="py-2 px-3 font-medium" style={{ color: "var(--heading-text)" }}>{f}</td>
                      <td className="py-2 px-3 line-through" style={{ color: "var(--muted-text)" }}>{fmt(parsed[f].before)}</td>
                      <td className="py-2 px-3 font-semibold text-corporate-blue">{fmt(parsed[f].after)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Rechazo */}
          {isApprover && request.status === "pending" && (
            <div>
              <label className="text-xs font-semibold uppercase tracking-wider block mb-1.5" style={{ color: "var(--muted-text)" }}>
                Motivo de rechazo (requerido para rechazar)
              </label>
              <textarea
                value={rejectionReason}
                onChange={(e) => { setRejectionReason(e.target.value); setError(""); }}
                rows={3}
                placeholder="Explica por qué rechazas la solicitud para que el vendedor pueda corregir y reenviar..."
                className="w-full rounded-lg px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all"
                style={{ background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)" }}
              />
            </div>
          )}

          {error && (
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-red-500/10 text-red-400 text-xs">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              {error}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 flex justify-end gap-3" style={{ borderTop: "1px solid var(--card-border)", background: "var(--table-header-bg)" }}>
          <button
            onClick={onClose}
            disabled={busy}
            className="px-4 py-2 text-sm rounded-lg transition-colors disabled:opacity-50"
            style={{ color: "var(--muted-text)", background: "var(--card-bg)", border: "1px solid var(--card-border)" }}
          >
            Cerrar
          </button>
          {isApprover && request.status === "pending" && (
            <>
              <button
                onClick={handleReject}
                disabled={busy || !rejectionReason.trim()}
                className="px-5 py-2 text-sm font-semibold rounded-lg bg-red-500/10 text-red-400 border border-red-500/30 hover:bg-red-500/20 transition-all disabled:opacity-50 flex items-center gap-2"
              >
                <X className="w-4 h-4" /> Rechazar
              </button>
              <button
                onClick={handleApprove}
                disabled={busy}
                className="px-5 py-2 text-sm font-semibold rounded-lg bg-green-500/10 text-green-400 border border-green-500/30 hover:bg-green-500/20 transition-all disabled:opacity-50 flex items-center gap-2"
              >
                <CheckCircle2 className="w-4 h-4" /> {busy ? "Aplicando..." : "Aprobar y aplicar"}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );

  return typeof document !== "undefined" ? createPortal(content, document.body) : null;
}
