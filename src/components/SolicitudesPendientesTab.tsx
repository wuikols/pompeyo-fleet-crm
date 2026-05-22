"use client";

import { useState, useEffect, useCallback } from "react";
import {
  ShieldAlert, Clock, CheckCircle2, XCircle, Download, AlertTriangle,
  User as UserIcon, Building2, FolderKanban, RefreshCw,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";

const APPROVER_ROLES = new Set(["Administrador", "Jefatura", "Gerencia"]);

type DeletionRequest = {
  id: string;
  targetType: string;
  targetIds: string[]; // ya parsed por el endpoint
  reason: string;
  status: "pending" | "approved" | "rejected";
  requestedById: string;
  requestedAt: string;
  reviewedById: string | null;
  reviewedAt: string | null;
  rejectionReason: string | null;
  backupSnapshot: string | null;
  requestedBy: { id: string; name: string; email: string; role: string } | null;
  reviewedBy: { id: string; name: string; email: string; role: string } | null;
};

const typeLabel: Record<string, string> = {
  Client: "Cliente",
  Portfolio: "Cartera",
  User: "Usuario",
};

const typeIcon: Record<string, React.ElementType> = {
  Client: Building2,
  Portfolio: FolderKanban,
  User: UserIcon,
};

export default function SolicitudesPendientesTab() {
  const { user } = useAuth();
  const isApprover = !!user && (APPROVER_ROLES.has(user.role) || user.canApproveDeletions === true);

  const [requests, setRequests] = useState<DeletionRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"pending" | "approved" | "rejected">("pending");
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [processing, setProcessing] = useState<string | null>(null);

  const fetchRequests = useCallback(async () => {
    if (!user || !isApprover) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/deletion-requests?status=${tab}`, {
        headers: { "x-user-role": user.role || "", "x-user-id": user.id || "" },
      });
      if (res.ok) {
        const data = await res.json();
        setRequests(Array.isArray(data) ? data : []);
      }
    } catch (err) {
      console.error("Error al cargar solicitudes:", err);
    } finally {
      setLoading(false);
    }
  }, [user, isApprover, tab]);

  useEffect(() => {
    fetchRequests();
  }, [fetchRequests]);

  if (!user) return null;
  if (!isApprover) {
    return (
      <div className="flex flex-col items-center justify-center p-12 bg-slate-900/50 border border-dark-border rounded-2xl max-w-2xl mx-auto mt-12 text-center space-y-4">
        <ShieldAlert className="w-16 h-16 text-red-500" />
        <h2 className="text-2xl font-bold text-white">Acceso Denegado</h2>
        <p className="text-slate-400">
          Solo los roles Administrador / Jefatura / Gerencia o usuarios con permiso explícito pueden revisar solicitudes de eliminación.
        </p>
      </div>
    );
  }

  const approve = async (id: string) => {
    setProcessing(id);
    try {
      const res = await fetch(`/api/deletion-requests/${id}/approve`, {
        method: "POST",
        headers: { "x-user-role": user.role || "", "x-user-id": user.id || "" },
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        alert(data.error || "Error al aprobar");
      } else {
        await fetchRequests();
      }
    } catch {
      alert("Error de conexión");
    } finally {
      setProcessing(null);
    }
  };

  const reject = async (id: string) => {
    setProcessing(id);
    try {
      const res = await fetch(`/api/deletion-requests/${id}/reject`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-user-role": user.role || "", "x-user-id": user.id || "" },
        body: JSON.stringify({ rejectionReason: rejectReason || null }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        alert(data.error || "Error al rechazar");
      } else {
        setRejectingId(null);
        setRejectReason("");
        await fetchRequests();
      }
    } catch {
      alert("Error de conexión");
    } finally {
      setProcessing(null);
    }
  };

  const downloadBackup = async (id: string) => {
    try {
      const res = await fetch(`/api/deletion-requests/${id}/backup`, {
        headers: { "x-user-role": user.role || "", "x-user-id": user.id || "" },
      });
      if (!res.ok) {
        alert("Error al descargar respaldo");
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `backup-${id}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      alert("Error al descargar respaldo");
    }
  };

  const fmtDate = (iso: string | null) =>
    iso ? new Date(iso).toLocaleString("es-CL", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—";

  return (
    <div className="space-y-6 animate-in fade-in">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold text-white tracking-tight flex items-center gap-3">
            <ShieldAlert className="text-corporate-orange w-7 h-7" />
            Solicitudes de Eliminación
          </h2>
          <p className="text-slate-400 mt-1">Revisa y aprueba las solicitudes pendientes. Cada aprobación genera un respaldo descargable.</p>
        </div>
        <button
          type="button"
          onClick={fetchRequests}
          className="px-4 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white rounded-lg text-sm font-medium transition-all flex items-center gap-2 self-start md:self-auto cursor-pointer"
        >
          <RefreshCw className="w-4 h-4" />
          Refrescar
        </button>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-dark-border">
        {(["pending", "approved", "rejected"] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`px-4 py-2 text-sm font-medium transition-all border-b-2 -mb-px ${
              tab === t ? "border-corporate-blue text-white" : "border-transparent text-slate-400 hover:text-white"
            }`}
          >
            {t === "pending" && "Pendientes"}
            {t === "approved" && "Aprobadas"}
            {t === "rejected" && "Rechazadas"}
          </button>
        ))}
      </div>

      {/* Lista */}
      {loading ? (
        <div className="py-12 text-center text-slate-500">Cargando solicitudes...</div>
      ) : requests.length === 0 ? (
        <div className="py-16 text-center text-slate-500 border border-dashed border-dark-border rounded-2xl">
          <Clock className="w-12 h-12 mx-auto mb-3 opacity-30" />
          <p className="font-medium">
            {tab === "pending" && "No hay solicitudes pendientes."}
            {tab === "approved" && "No hay solicitudes aprobadas."}
            {tab === "rejected" && "No hay solicitudes rechazadas."}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {requests.map((r) => {
            const Icon = typeIcon[r.targetType] ?? AlertTriangle;
            const isPending = r.status === "pending";
            return (
              <div key={r.id} className="bg-glass-gradient backdrop-blur-xl border border-dark-border rounded-2xl p-5 shadow-glass">
                <div className="flex items-start gap-4">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                    isPending
                      ? "bg-corporate-orange/10 border-corporate-orange/30 text-corporate-orange"
                      : r.status === "approved"
                      ? "bg-green-500/10 border-green-500/30 text-green-400"
                      : "bg-red-500/10 border-red-500/30 text-red-400"
                  }`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <h3 className="font-semibold text-white">
                        {typeLabel[r.targetType] ?? r.targetType}
                        {r.targetIds.length > 1 ? ` × ${r.targetIds.length}` : ""}
                      </h3>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                        isPending
                          ? "bg-corporate-orange/10 text-corporate-orange border border-corporate-orange/30"
                          : r.status === "approved"
                          ? "bg-green-500/10 text-green-400 border border-green-500/30"
                          : "bg-red-500/10 text-red-400 border border-red-500/30"
                      }`}>
                        {isPending ? "Pendiente" : r.status === "approved" ? "Aprobada" : "Rechazada"}
                      </span>
                    </div>
                    <p className="text-sm text-slate-300 mb-2">{r.reason}</p>
                    <div className="text-xs text-slate-500 space-y-1">
                      <p><span className="opacity-70">Solicitado por:</span> <strong className="text-slate-300">{r.requestedBy?.name ?? "Usuario eliminado"}</strong> ({r.requestedBy?.role ?? "—"}) · {fmtDate(r.requestedAt)}</p>
                      {r.reviewedBy && (
                        <p><span className="opacity-70">Revisado por:</span> <strong className="text-slate-300">{r.reviewedBy.name}</strong> · {fmtDate(r.reviewedAt)}</p>
                      )}
                      {r.rejectionReason && (
                        <p className="text-red-400"><span className="opacity-70">Motivo de rechazo:</span> {r.rejectionReason}</p>
                      )}
                      <p className="opacity-60">IDs: <code className="font-mono text-[10px]">{r.targetIds.slice(0, 3).join(", ")}{r.targetIds.length > 3 ? `, +${r.targetIds.length - 3} más` : ""}</code></p>
                    </div>

                    {/* Reject inline form */}
                    {rejectingId === r.id && (
                      <div className="mt-3 p-3 rounded-lg border border-red-500/30 bg-red-500/5">
                        <label htmlFor={`reject-${r.id}`} className="text-xs font-medium text-red-400 mb-1.5 block">Motivo de rechazo (opcional)</label>
                        <textarea
                          id={`reject-${r.id}`}
                          rows={2}
                          value={rejectReason}
                          onChange={(e) => setRejectReason(e.target.value)}
                          placeholder="Por qué se rechaza la solicitud..."
                          className="w-full bg-slate-900/50 border border-dark-border rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-red-500 resize-none mb-2"
                        />
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => { setRejectingId(null); setRejectReason(""); }}
                            className="px-3 py-1.5 text-xs text-slate-400 hover:text-white cursor-pointer"
                          >
                            Cancelar
                          </button>
                          <button
                            type="button"
                            onClick={() => reject(r.id)}
                            disabled={processing === r.id}
                            className="btn-danger-solid px-3 py-1.5 text-xs font-medium rounded-lg disabled:opacity-50"
                          >
                            {processing === r.id ? "Rechazando..." : "Confirmar rechazo"}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Acciones */}
                  <div className="flex flex-col gap-2 shrink-0">
                    {isPending && rejectingId !== r.id && (
                      <>
                        <button
                          type="button"
                          onClick={() => approve(r.id)}
                          disabled={processing === r.id}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-green-600/10 hover:bg-green-600 border border-green-600/30 hover:border-green-600 text-green-400 hover:text-white rounded-lg text-xs font-medium transition-all cursor-pointer disabled:opacity-50"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {processing === r.id ? "Aprobando..." : "Aprobar"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setRejectingId(r.id)}
                          className="btn-danger"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          Rechazar
                        </button>
                      </>
                    )}
                    {r.status === "approved" && r.backupSnapshot && (
                      <button
                        type="button"
                        onClick={() => downloadBackup(r.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white rounded-lg text-xs font-medium transition-all cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5 text-corporate-blue" />
                        Descargar respaldo
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
