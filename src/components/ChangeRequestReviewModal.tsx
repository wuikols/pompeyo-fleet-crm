"use client";

import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, CheckCircle2, X, ShieldCheck, RotateCcw } from "lucide-react";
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
  const [editMode, setEditMode] = useState(false);
  const [edited, setEdited] = useState<Record<string, any>>({});
  const [editedReason, setEditedReason] = useState("");

  useEffect(() => {
    if (!isOpen) {
      setRejectionReason("");
      setError("");
      setEditMode(false);
      setEdited({});
      setEditedReason("");
    } else if (request) {
      // Inicializar edición con los 'after' actuales
      try {
        const p = JSON.parse(request.changes || "{}");
        const initial: Record<string, any> = {};
        for (const [k, v] of Object.entries(p as any)) {
          initial[k] = (v as any).after ?? "";
        }
        setEdited(initial);
      } catch {}
      setEditedReason(request.reason || "");
    }
  }, [isOpen, request]);

  if (!isOpen || !request) return null;

  const isApprover = !!user && ["Administrador", "Jefatura", "Gerencia"].includes(user.role);
  const isOwner = user?.id === request.requestedById;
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

  const handleResubmit = async () => {
    if (!isOwner || !user?.id) return;
    setBusy(true); setError("");
    try {
      // Reconstruir changes con los nuevos 'after' editados
      const newChanges: Record<string, { before: any; after: any }> = {};
      for (const f of fields) {
        newChanges[f] = { before: parsed[f].before, after: edited[f] };
      }
      const res = await fetch(`/api/client-change-requests/${request.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "resubmit",
          userId: user.id,
          changes: newChanges,
          reason: editedReason || null,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error || "Error al reenviar");
        return;
      }
      onResolved?.();
      onClose();
    } finally { setBusy(false); }
  };

  const FIELD_LABELS: Record<string, string> = {
    rut: "RUT",
    name: "Razón Social",
    email: "Correo electrónico",
    phone: "Teléfono / Celular",
    address: "Dirección",
    industry: "Rubro / Industria",
    size: "Tamaño Empresa",
    region: "Región",
    provincia: "Provincia",
    comuna: "Comuna",
    website: "Sitio Web",
    contacts: "Contactos",
    fleetSize: "Tramo de Flota",
    vehicles: "N° Vehículos",
    portfolio: "Cartera",
    fleetRenewalMonths: "Renovación de Flota (meses)",
  };
  const translateField = (f: string) => FIELD_LABELS[f] || f;

  const fmt = (v: any) => {
    if (v === null || v === undefined || v === "") return "—";
    if (Array.isArray(v)) {
      return v.map((c: any) => {
        if (typeof c === "object" && c !== null) {
          const parts = [c.name, c.role, c.email, c.phone].filter(Boolean);
          return parts.join(" · ");
        }
        return String(c);
      }).join(" | ");
    }
    if (typeof v === "object") {
      const parts = [(v as any).name, (v as any).role, (v as any).email, (v as any).phone].filter(Boolean);
      return parts.length > 0 ? parts.join(" · ") : JSON.stringify(v);
    }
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
            <div className="rounded-xl overflow-x-auto" style={{ border: "1px solid var(--card-border)" }}>
              <table className="w-full text-xs" style={{ minWidth: 420 }}>
                <thead>
                  <tr style={{ background: "var(--table-header-bg)" }}>
                    <th className="py-2 px-3 text-left font-semibold uppercase" style={{ color: "var(--muted-text)" }}>Campo</th>
                    <th className="py-2 px-3 text-left font-semibold uppercase" style={{ color: "var(--muted-text)" }}>Antes</th>
                    <th className="py-2 px-3 text-left font-semibold uppercase" style={{ color: "var(--muted-text)" }}>{editMode ? "Corregir valor" : "Propuesto"}</th>
                  </tr>
                </thead>
                <tbody>
                  {fields.map((f) => (
                    <tr key={f} style={{ borderTop: "1px solid var(--card-border)" }}>
                      <td className="py-2 px-3 font-medium" style={{ color: "var(--heading-text)" }}>{translateField(f)}</td>
                      <td className="py-2 px-3 line-through" style={{ color: "var(--muted-text)" }}>{fmt(parsed[f].before)}</td>
                      <td className="py-2 px-3">
                        {editMode ? (
                          <input
                            type="text"
                            value={typeof edited[f] === "object" ? JSON.stringify(edited[f]) : (edited[f] ?? "")}
                            onChange={(e) => setEdited({ ...edited, [f]: e.target.value })}
                            disabled={typeof parsed[f].after === "object"}
                            className="w-full rounded-lg px-2 py-1 text-xs focus:outline-none focus:ring-2 focus:ring-corporate-blue"
                            style={{ background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)" }}
                          />
                        ) : (
                          <span className="font-semibold text-corporate-blue">{fmt(parsed[f].after)}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {editMode && (
              <div className="mt-3">
                <label className="text-xs font-semibold uppercase tracking-wider block mb-1.5" style={{ color: "var(--muted-text)" }}>
                  Motivo actualizado (opcional)
                </label>
                <textarea
                  value={editedReason}
                  onChange={(e) => setEditedReason(e.target.value)}
                  rows={2}
                  placeholder="Aclara el motivo para que jefatura pueda aprobar..."
                  className="w-full rounded-lg px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-corporate-blue"
                  style={{ background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)" }}
                />
              </div>
            )}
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

          {/* Vendedor con solicitud rechazada → corregir y reenviar */}
          {isOwner && request.status === "rejected" && !editMode && (
            <button
              onClick={() => setEditMode(true)}
              className="px-5 py-2 text-sm font-semibold rounded-lg bg-corporate-blue text-white hover:bg-corporate-blueDark transition-all flex items-center gap-2"
            >
              <RotateCcw className="w-4 h-4" /> Corregir y reenviar
            </button>
          )}
          {isOwner && request.status === "rejected" && editMode && (
            <>
              <button
                onClick={() => setEditMode(false)}
                disabled={busy}
                className="px-4 py-2 text-sm rounded-lg transition-colors disabled:opacity-50"
                style={{ color: "var(--muted-text)" }}
              >
                Cancelar edición
              </button>
              <button
                onClick={handleResubmit}
                disabled={busy}
                className="px-5 py-2 text-sm font-semibold rounded-lg bg-corporate-blue text-white hover:bg-corporate-blueDark transition-all disabled:opacity-50 flex items-center gap-2"
              >
                <CheckCircle2 className="w-4 h-4" /> {busy ? "Reenviando..." : "Reenviar solicitud"}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );

  return typeof document !== "undefined" ? createPortal(content, document.body) : null;
}
