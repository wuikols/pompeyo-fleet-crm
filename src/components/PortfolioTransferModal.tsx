"use client";

import { useState, useEffect } from "react";
import { X, ArrowRightLeft, Users, CheckCircle2, AlertTriangle, Calendar } from "lucide-react";
import { useAuth } from "@/context/AuthContext";

interface PortfolioTransferModalProps {
  isOpen: boolean;
  onClose: () => void;
  clientIds?: string[];
  portfolio?: any;
  onSuccess?: () => void;
}

export default function PortfolioTransferModal({
  isOpen,
  onClose,
  clientIds: clientIdsProp,
  portfolio,
  onSuccess,
}: PortfolioTransferModalProps) {
  const { user: authUser } = useAuth();
  const [selectedUser, setSelectedUser] = useState("");
  const [reason, setReason] = useState("");
  const [assignmentType, setAssignmentType] = useState<"DEFINITIVE" | "TEMPORARY">("DEFINITIVE");
  const [expiresAt, setExpiresAt] = useState("");
  
  const [users, setUsers] = useState<any[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // Resolver los IDs de clientes a transferir
  const getClientIds = (): string[] => {
    if (clientIdsProp && clientIdsProp.length > 0) {
      return clientIdsProp;
    }
    if (portfolio?.clients && Array.isArray(portfolio.clients)) {
      return portfolio.clients.map((c: any) => c.id);
    }
    return [];
  };

  const clientIds = getClientIds();

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    if (isOpen) {
      window.addEventListener("keydown", handleKeyDown);
      setLoadingUsers(true);
      setError("");
      setReason("");
      setSelectedUser("");
      setAssignmentType("DEFINITIVE");
      setExpiresAt("");

      fetch("/api/users")
        .then((r) => r.json())
        .then((data) => setUsers(Array.isArray(data) ? data : []))
        .catch(() => setUsers([]))
        .finally(() => setLoadingUsers(false));
    }
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selectedUser) {
      setError("Debes seleccionar un ejecutivo destino");
      return;
    }
    if (!reason.trim()) {
      setError("Debes ingresar un motivo para la reasignación");
      return;
    }
    if (assignmentType === "TEMPORARY" && !expiresAt) {
      setError("Debes seleccionar una fecha de vencimiento para la asignación temporal");
      return;
    }

    setSaving(true);
    setError("");

    try {
      const res = await fetch("/api/assignments/batches", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(authUser?.id && { "x-user-id": authUser.id }),
        },
        body: JSON.stringify({
          clientIds,
          newOwnerId: selectedUser,
          reason: reason.trim(),
          type: assignmentType,
          expiresAt: assignmentType === "TEMPORARY" ? expiresAt : null,
          actorUserId: authUser?.id,
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error || "Error al procesar la reasignación");
        return;
      }

      onSuccess?.();
      onClose();
    } catch {
      setError("Error de conexión. Intenta nuevamente.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-300"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="bg-slate-900 border border-dark-border rounded-2xl w-full max-w-xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-dark-border bg-slate-900/50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-corporate-blue/20 flex items-center justify-center border border-corporate-blue/30">
              <ArrowRightLeft className="w-5 h-5 text-corporate-blue" />
            </div>
            <div>
              <h2 className="text-xl font-semibold text-white">Reasignar Ejecutivo Responsable</h2>
              <p className="text-sm text-slate-400">
                Transfiere la responsabilidad de {clientIds.length} {clientIds.length === 1 ? "cliente" : "clientes"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-white rounded-xl bg-slate-800/40 border border-slate-700/50 transition-all duration-300 cursor-pointer"
            title="Cerrar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <div className="p-6 overflow-y-auto custom-scrollbar flex-1">
          <form id="transfer-form" onSubmit={handleSubmit} className="space-y-5">
            {/* Resumen */}
            {portfolio && (
              <div className="bg-slate-800/30 border border-slate-800 rounded-xl p-4 flex items-center justify-between">
                <div>
                  <span className="text-xs text-slate-500 uppercase font-medium tracking-wider">Convenio / Origen</span>
                  <p className="font-bold text-white text-base mt-0.5">{portfolio.name}</p>
                </div>
                <div className="text-right">
                  <span className="text-xs text-slate-500 uppercase font-medium tracking-wider">Clientes a mover</span>
                  <p className="font-semibold text-corporate-blue text-base mt-0.5">{clientIds.length}</p>
                </div>
              </div>
            )}

            {/* Ejecutivo Destinatario */}
            <div className="space-y-2">
              <label htmlFor="destination-user" className="text-xs font-semibold uppercase tracking-wider text-slate-400 block">
                Nuevo Ejecutivo Responsable *
              </label>
              <select
                id="destination-user"
                title="Selecciona el nuevo responsable"
                value={selectedUser}
                onChange={(e) => setSelectedUser(e.target.value)}
                className="w-full bg-slate-850 border border-dark-border rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all cursor-pointer"
                required
              >
                <option value="">
                  {loadingUsers ? "Cargando ejecutivos..." : "Selecciona el nuevo responsable..."}
                </option>
                {users
                  .filter((u: any) => u.status === "Activo")
                  .map((u: any) => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({u.role}{u.branch ? ` · ${u.branch}` : ""})
                    </option>
                  ))}
              </select>
            </div>

            {/* Motivo de reasignación */}
            <div className="space-y-2">
              <label htmlFor="assignment-reason" className="text-xs font-semibold uppercase tracking-wider text-slate-400 block">
                Motivo de la Reasignación *
              </label>
              <textarea
                id="assignment-reason"
                rows={2}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Ej. Vacaciones del ejecutivo titular, redistribución de zona, etc."
                className="w-full bg-slate-850 border border-dark-border rounded-lg px-4 py-2 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all placeholder:text-slate-500"
                required
              />
            </div>

            {/* Tipo de Asignación */}
            <div className="space-y-2">
              <label className="text-xs font-semibold uppercase tracking-wider text-slate-400 block">
                Duración de la Asignación *
              </label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setAssignmentType("DEFINITIVE")}
                  className={`px-4 py-3 rounded-xl border-2 text-sm font-semibold transition-all cursor-pointer ${
                    assignmentType === "DEFINITIVE"
                      ? "bg-corporate-blue/10 border-corporate-blue text-corporate-blue"
                      : "bg-transparent border-dark-border text-slate-400 hover:bg-slate-800/50"
                  }`}
                >
                  Definitiva
                </button>
                <button
                  type="button"
                  onClick={() => setAssignmentType("TEMPORARY")}
                  className={`px-4 py-3 rounded-xl border-2 text-sm font-semibold transition-all cursor-pointer ${
                    assignmentType === "TEMPORARY"
                      ? "bg-corporate-blue/10 border-corporate-blue text-corporate-blue"
                      : "bg-transparent border-dark-border text-slate-400 hover:bg-slate-800/50"
                  }`}
                >
                  Temporal
                </button>
              </div>
            </div>

            {/* Fecha de Expiración (Temporal) */}
            {assignmentType === "TEMPORARY" && (
              <div className="space-y-2 animate-in slide-in-from-top-2 duration-200">
                <label htmlFor="expires-at" className="text-xs font-semibold uppercase tracking-wider text-slate-400 block flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-corporate-blue" /> Fecha de Expiración *
                </label>
                <input
                  id="expires-at"
                  type="date"
                  value={expiresAt}
                  min={new Date().toISOString().split("T")[0]}
                  onChange={(e) => setExpiresAt(e.target.value)}
                  className="w-full bg-slate-850 border border-dark-border rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all cursor-pointer"
                  required
                />
                <p className="text-xs text-slate-500">
                  Al expirar, el sistema notificará a la jefatura para extender la asignación o confirmar la reversión.
                </p>
              </div>
            )}

            {/* Advertencia de Oportunidades (Opción B) */}
            <div className="bg-amber-500/10 border border-amber-500/25 rounded-xl p-4 flex gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
              <p className="text-xs text-amber-200 leading-relaxed">
                <strong>Importante (Pipeline intacto):</strong> Las cotizaciones y negocios activos en curso permanecerán asignados al ejecutivo que los creó originalmente. Solo las nuevas cotizaciones y gestiones se asociarán al nuevo ejecutivo asignado.
              </p>
            </div>

            {error && (
              <p className="text-sm text-red-400 flex items-center gap-1.5 font-medium animate-in fade-in">
                <AlertTriangle className="w-4 h-4 shrink-0" /> {error}
              </p>
            )}
          </form>
        </div>

        {/* Footer */}
        <div className="p-6 border-t border-dark-border bg-slate-900/50 flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 text-sm font-medium rounded-lg border border-dark-border bg-transparent text-slate-500 hover:bg-slate-800/10 hover:text-slate-700 transition-colors cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="submit"
            form="transfer-form"
            disabled={saving || !selectedUser || !reason.trim() || (assignmentType === "TEMPORARY" && !expiresAt)}
            className="px-6 py-2.5 bg-corporate-blue hover:bg-corporate-blueDark text-white disabled:opacity-50 disabled:cursor-not-allowed rounded-lg font-medium shadow-[0_0_15px_rgba(0,77,230,0.4)] transition-all flex items-center gap-2 cursor-pointer"
          >
            {saving ? "Procesando..." : "Confirmar Reasignación"}
            {!saving && <CheckCircle2 className="w-4 h-4" />}
          </button>
        </div>
      </div>
    </div>
  );
}
