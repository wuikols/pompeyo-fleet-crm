"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, ShieldCheck, Trash2, X } from "lucide-react";
import { createPortal } from "react-dom";
import { useAuth } from "@/context/AuthContext";

type TargetType = "Client" | "Portfolio" | "User";

interface DeletionRequestModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetType: TargetType;
  targetIds: string[];
  targetLabel: string; // Ej: "Cliente Constructora X" o "3 clientes"
  onSuccess?: () => void;
}

const APPROVER_ROLES = new Set(["Administrador", "Jefatura", "Gerencia"]);

export default function DeletionRequestModal({
  isOpen,
  onClose,
  targetType,
  targetIds,
  targetLabel,
  onSuccess,
}: DeletionRequestModalProps) {
  const { user } = useAuth();
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const isApprover = !!user && (APPROVER_ROLES.has(user.role) || user.canApproveDeletions === true);

  // Escape para cerrar
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, onClose]);

  // Reset al cerrar
  useEffect(() => {
    if (!isOpen) {
      setReason("");
      setError("");
    }
  }, [isOpen]);

  if (!isOpen || !user) return null;

  const handleSubmit = async () => {
    if (!reason.trim()) {
      setError("El motivo es obligatorio.");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/deletion-requests", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-user-role": user.role || "",
          "x-user-id": user.id || "",
        },
        body: JSON.stringify({
          targetType,
          targetIds,
          reason: reason.trim(),
          requestedById: user.id,
          autoApprove: isApprover,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error || "Error al procesar la solicitud");
        return;
      }
      onSuccess?.();
      onClose();
    } catch {
      setError("Error de conexión. Intenta nuevamente.");
    } finally {
      setSubmitting(false);
    }
  };

  const targetLabelTypeMap: Record<TargetType, string> = {
    Client: targetIds.length === 1 ? "cliente" : "clientes",
    Portfolio: targetIds.length === 1 ? "cartera" : "carteras",
    User: targetIds.length === 1 ? "usuario" : "usuarios",
  };
  const typeNoun = targetLabelTypeMap[targetType];

  const modalContent = (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div
        className="rounded-2xl p-6 max-w-lg w-full shadow-2xl animate-in zoom-in-95 duration-200"
        style={{ background: "var(--dropdown-bg)", border: "1px solid var(--card-border)" }}
      >
        <div className="flex items-start justify-between mb-4">
          <h3 className="text-xl font-semibold flex items-center gap-2" style={{ color: "var(--heading-text)" }}>
            {isApprover ? (
              <>
                <ShieldCheck className="w-6 h-6 text-red-500" />
                Eliminar {typeNoun} (auto-aprobado)
              </>
            ) : (
              <>
                <AlertTriangle className="w-6 h-6 text-corporate-orange" />
                Solicitar eliminación de {typeNoun}
              </>
            )}
          </h3>
          <button
            type="button"
            aria-label="Cerrar"
            onClick={onClose}
            className="transition-colors cursor-pointer"
            style={{ color: "var(--muted-text)" }}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mb-4">
          <p className="text-sm mb-2" style={{ color: "var(--card-text)" }}>
            <strong style={{ color: "var(--heading-text)" }}>{targetLabel}</strong>
          </p>

          {/* Aviso irreversible — siempre visible */}
          <div className="p-3 rounded-lg flex items-start gap-2 text-xs mb-2 border border-red-500/30 bg-red-500/10">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-red-500" />
            <div className="text-red-400">
              <p className="font-semibold uppercase tracking-wide">Atención: acción irreversible</p>
              <p className="mt-0.5">
                Esta acción <strong>no se podrá revertir</strong>. Una vez confirmada, los datos eliminados no podrán recuperarse.
              </p>
            </div>
          </div>

          <div className="p-3 rounded-lg flex items-start gap-2 text-xs" style={{ background: "var(--badge-bg)", color: "var(--muted-text)" }}>
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-corporate-orange" />
            <div>
              {targetType === "Client" && (
                <p>Esta acción eliminará en cascada: contactos, oportunidades, actividades y minutas asociadas.</p>
              )}
              {targetType === "Portfolio" && (
                <p>Los clientes asociados a {targetIds.length === 1 ? "esta cartera" : "estas carteras"} pasarán a estado &quot;Sin asignar&quot;.</p>
              )}
              {targetType === "User" && (
                <p>Las oportunidades y actividades asociadas a {targetIds.length === 1 ? "este usuario" : "estos usuarios"} quedarán sin asignar.</p>
              )}
              <p className="mt-1">
                {isApprover
                  ? "Se generará un respaldo descargable antes de eliminar."
                  : "Tu solicitud será revisada por una jefatura antes de ejecutarse."}
              </p>
            </div>
          </div>
        </div>

        <div className="mb-5">
          <label htmlFor="deletion-reason" className="text-xs font-medium uppercase tracking-wider mb-1.5 block" style={{ color: "var(--muted-text)" }}>
            Motivo *
          </label>
          <textarea
            id="deletion-reason"
            value={reason}
            onChange={(e) => { setReason(e.target.value); setError(""); }}
            placeholder={isApprover ? "Justifica por qué se elimina (queda en el respaldo)..." : "Explica por qué solicitas eliminar..."}
            rows={3}
            className="w-full rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all resize-none"
            style={{ background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)" }}
          />
        </div>

        {error && (
          <div className="mb-4 flex items-center gap-2 px-3 py-2 rounded-lg bg-red-500/10 text-red-400 text-xs">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            {error}
          </div>
        )}

        <div className="flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm transition-colors cursor-pointer"
            style={{ color: "var(--muted-text)" }}
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={submitting || !reason.trim()}
            className={
              isApprover
                ? "btn-danger-solid px-5 py-2 text-white text-sm font-medium rounded-lg disabled:opacity-50 flex items-center gap-2"
                : "px-5 py-2 text-sm font-medium text-white bg-corporate-orange hover:bg-corporate-orangeDark rounded-lg transition-all cursor-pointer disabled:opacity-50 flex items-center gap-2"
            }
          >
            {submitting ? (
              "Procesando..."
            ) : isApprover ? (
              <>
                <Trash2 className="w-4 h-4" />
                Eliminar con respaldo
              </>
            ) : (
              <>
                <AlertTriangle className="w-4 h-4" />
                Enviar solicitud
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );

  return typeof document !== "undefined" ? createPortal(modalContent, document.body) : null;
}
