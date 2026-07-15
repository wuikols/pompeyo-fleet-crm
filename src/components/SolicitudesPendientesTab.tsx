"use client";

import { useState, useEffect, useCallback } from "react";
import {
  ShieldAlert, Clock, CheckCircle2, XCircle, Download, AlertTriangle,
  User as UserIcon, Building2, FolderKanban, RefreshCw, Edit3, ShieldCheck,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";

const APPROVER_ROLES = new Set(["Administrador", "Jefatura", "Gerencia"]);

// ── Traducciones de campos de cliente ──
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
  "contacts[0].email": "Email del Contacto Principal",
  "contacts[0].phone": "Celular del Contacto Principal",
  "contacts[0].name": "Nombre del Contacto Principal",
  "contacts[0].position": "Cargo del Contacto Principal",
};
const translateField = (f: string) => FIELD_LABELS[f] || f;

const formatChangeValue = (field: string, val: unknown, isAfter: boolean) => {
  if (val == null || val === "") return "—";
  if (field === "contacts" && Array.isArray(val)) {
    if (val.length === 0) return "Sin contactos";
    return (
      <ul className="space-y-1.5 my-1">
        {val.map((c: any, idx: number) => {
          const roleStr = c.role || c.position || "";
          return (
            <li key={idx} className="border-b border-dark-border/40 last:border-0 pb-1 last:pb-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className={`font-medium ${isAfter ? "text-corporate-blue" : "text-slate-400 line-through"}`}>
                  {c.name}
                </span>
                {roleStr && (
                  <span className={`text-[10px] px-1.5 py-0.5 rounded ${
                    isAfter 
                      ? "bg-corporate-blue/10 text-corporate-blue border border-corporate-blue/20" 
                      : "bg-slate-800 text-slate-400 line-through"
                  }`}>
                    {roleStr}
                  </span>
                )}
                {c.isPrimary && (
                  <span className={`text-[10px] px-1.5 py-0.5 rounded border ${
                    isAfter
                      ? "bg-corporate-blue/20 text-corporate-blue border-corporate-blue/30"
                      : "bg-slate-800/50 text-slate-400 border-slate-700/50 line-through"
                  }`}>
                    Principal
                  </span>
                )}
              </div>
              <div className={`text-[11px] space-y-0.5 mt-0.5 ${isAfter ? "text-slate-300" : "text-slate-500 line-through"}`}>
                {c.email && <div>Email: {c.email}</div>}
                {c.phone && <div>Tel: {c.phone}</div>}
              </div>
            </li>
          );
        })}
      </ul>
    );
  }
  return String(val);
};

// ── Tipos ──

type DeletionRequest = {
  id: string;
  targetType: string;
  targetIds: string[];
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

type ChangeRequest = {
  id: string;
  clientId: string;
  requestedById: string;
  changes: string; // JSON
  reason: string | null;
  status: "pending" | "approved" | "rejected";
  reviewedById: string | null;
  reviewedAt: string | null;
  rejectionReason: string | null;
  createdAt: string;
  client?: { id: string; name: string; rut: string } | null;
  requestedBy?: { id: string; name: string; email: string } | null;
  reviewedBy?: { id: string; name: string; email: string } | null;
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

  // ── Sección activa: eliminaciones o cambios ──
  const [section, setSection] = useState<"eliminaciones" | "cambios">("cambios");

  // ── DELETION REQUESTS ──
  const [delRequests, setDelRequests] = useState<DeletionRequest[]>([]);
  const [delLoading, setDelLoading] = useState(true);
  const [delTab, setDelTab] = useState<"pending" | "approved" | "rejected">("pending");
  const [delRejectingId, setDelRejectingId] = useState<string | null>(null);
  const [delRejectReason, setDelRejectReason] = useState("");
  const [delProcessing, setDelProcessing] = useState<string | null>(null);

  // ── CHANGE REQUESTS ──
  const [chgRequests, setChgRequests] = useState<ChangeRequest[]>([]);
  const [chgLoading, setChgLoading] = useState(true);
  const [chgTab, setChgTab] = useState<"pending" | "approved" | "rejected">("pending");
  const [chgRejectingId, setChgRejectingId] = useState<string | null>(null);
  const [chgRejectReason, setChgRejectReason] = useState("");
  const [chgProcessing, setChgProcessing] = useState<string | null>(null);

  // ── Fetch Deletion Requests ──
  const fetchDel = useCallback(async () => {
    if (!user || !isApprover) return;
    setDelLoading(true);
    try {
      const res = await fetch(`/api/deletion-requests?status=${delTab}`, {
        headers: { "x-user-role": user.role || "", "x-user-id": user.id || "" },
      });
      if (res.ok) {
        const data = await res.json();
        setDelRequests(Array.isArray(data) ? data : []);
      }
    } catch (err) {
      console.error("Error al cargar solicitudes de eliminación:", err);
    } finally {
      setDelLoading(false);
    }
  }, [user, isApprover, delTab]);

  // ── Fetch Change Requests ──
  const fetchChg = useCallback(async () => {
    if (!user || !isApprover) return;
    setChgLoading(true);
    try {
      const url = chgTab === "pending"
        ? `/api/client-change-requests?pendingForManager=true`
        : `/api/client-change-requests?status=${chgTab}`;
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        setChgRequests(Array.isArray(data) ? data : []);
      }
    } catch (err) {
      console.error("Error al cargar solicitudes de cambio:", err);
    } finally {
      setChgLoading(false);
    }
  }, [user, isApprover, chgTab]);

  useEffect(() => { if (section === "eliminaciones") fetchDel(); }, [fetchDel, section]);
  useEffect(() => { if (section === "cambios") fetchChg(); }, [fetchChg, section]);

  if (!user) return null;
  if (!isApprover) {
    return (
      <div className="flex flex-col items-center justify-center p-12 bg-slate-900/50 border border-dark-border rounded-2xl max-w-2xl mx-auto mt-12 text-center space-y-4">
        <ShieldAlert className="w-16 h-16 text-red-500" />
        <h2 className="text-2xl font-bold text-white">Acceso Denegado</h2>
        <p className="text-slate-400">
          Solo los roles Administrador / Jefatura / Gerencia o usuarios con permiso explícito pueden revisar solicitudes.
        </p>
      </div>
    );
  }

  // ── Acciones Deletion ──
  const approveDel = async (id: string) => {
    setDelProcessing(id);
    try {
      const res = await fetch(`/api/deletion-requests/${id}/approve`, {
        method: "POST",
        headers: { "x-user-role": user.role || "", "x-user-id": user.id || "" },
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        alert(data.error || "Error al aprobar");
      } else {
        await fetchDel();
      }
    } catch {
      alert("Error de conexión");
    } finally {
      setDelProcessing(null);
    }
  };

  const rejectDel = async (id: string) => {
    setDelProcessing(id);
    try {
      const res = await fetch(`/api/deletion-requests/${id}/reject`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-user-role": user.role || "", "x-user-id": user.id || "" },
        body: JSON.stringify({ rejectionReason: delRejectReason || null }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        alert(data.error || "Error al rechazar");
      } else {
        setDelRejectingId(null);
        setDelRejectReason("");
        await fetchDel();
      }
    } catch {
      alert("Error de conexión");
    } finally {
      setDelProcessing(null);
    }
  };

  const downloadBackup = async (id: string) => {
    try {
      const res = await fetch(`/api/deletion-requests/${id}/backup`, {
        headers: { "x-user-role": user.role || "", "x-user-id": user.id || "" },
      });
      if (!res.ok) { alert("Error al descargar respaldo"); return; }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = `backup-${id}.json`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => { URL.revokeObjectURL(url); }, 5000);
    } catch { alert("Error al descargar respaldo"); }
  };

  // ── Acciones Change Requests ──
  const approveChg = async (id: string) => {
    setChgProcessing(id);
    try {
      const res = await fetch(`/api/client-change-requests/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "approve", reviewerId: user.id }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        alert(data.error || "Error al aprobar");
      } else {
        await fetchChg();
      }
    } catch {
      alert("Error de conexión");
    } finally {
      setChgProcessing(null);
    }
  };

  const rejectChg = async (id: string) => {
    if (!chgRejectReason.trim()) {
      alert("Debes indicar el motivo del rechazo.");
      return;
    }
    setChgProcessing(id);
    try {
      const res = await fetch(`/api/client-change-requests/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "reject",
          reviewerId: user.id,
          rejectionReason: chgRejectReason.trim(),
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        alert(data.error || "Error al rechazar");
      } else {
        setChgRejectingId(null);
        setChgRejectReason("");
        await fetchChg();
      }
    } catch {
      alert("Error de conexión");
    } finally {
      setChgProcessing(null);
    }
  };

  const fmtDate = (iso: string | null) =>
    iso ? new Date(iso).toLocaleString("es-CL", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—";

  // ── RENDER ──
  return (
    <div className="space-y-6 animate-in fade-in">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold text-white tracking-tight flex items-center gap-3">
            <ShieldAlert className="text-corporate-orange w-7 h-7" />
            Solicitudes
          </h2>
          <p className="text-slate-400 mt-1">Revisa y aprueba las solicitudes pendientes de eliminación y de modificación de datos.</p>
        </div>
        <button
          type="button"
          onClick={() => section === "eliminaciones" ? fetchDel() : fetchChg()}
          className="px-4 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white rounded-lg text-sm font-medium transition-all flex items-center gap-2 self-start md:self-auto cursor-pointer"
        >
          <RefreshCw className="w-4 h-4" />
          Refrescar
        </button>
      </div>

      {/* ── Selector de sección: Cambios de Datos / Eliminaciones ── */}
      <div className="flex gap-3 border-b border-dark-border">
        <button
          type="button"
          onClick={() => setSection("cambios")}
          className={`px-4 py-2.5 text-sm font-semibold transition-all border-b-2 -mb-px flex items-center gap-2 ${
            section === "cambios"
              ? "border-corporate-blue text-white"
              : "border-transparent text-slate-400 hover:text-white"
          }`}
        >
          <Edit3 className="w-4 h-4" />
          Modificación de Datos
        </button>
        <button
          type="button"
          onClick={() => setSection("eliminaciones")}
          className={`px-4 py-2.5 text-sm font-semibold transition-all border-b-2 -mb-px flex items-center gap-2 ${
            section === "eliminaciones"
              ? "border-corporate-blue text-white"
              : "border-transparent text-slate-400 hover:text-white"
          }`}
        >
          <ShieldAlert className="w-4 h-4" />
          Solicitudes de Eliminación
        </button>
      </div>

      {/* ══════════════ SECCIÓN: CAMBIOS DE DATOS ══════════════ */}
      {section === "cambios" && (
        <div className="space-y-4">
          {/* Sub-tabs de estado */}
          <div className="flex gap-2">
            {(["pending", "approved", "rejected"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setChgTab(t)}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all border ${
                  chgTab === t
                    ? "bg-corporate-blue/10 text-corporate-blue border-corporate-blue/30"
                    : "bg-dark-surface/50 border-dark-border text-slate-400 hover:text-white"
                }`}
              >
                {t === "pending" && "Pendientes"}
                {t === "approved" && "Aprobadas"}
                {t === "rejected" && "Rechazadas"}
              </button>
            ))}
          </div>

          {chgLoading ? (
            <div className="py-12 text-center text-slate-500">Cargando solicitudes de cambio...</div>
          ) : chgRequests.length === 0 ? (
            <div className="py-16 text-center text-slate-500 border border-dashed border-dark-border rounded-2xl">
              <Clock className="w-12 h-12 mx-auto mb-3 opacity-30" />
              <p className="font-medium">
                {chgTab === "pending" && "No hay solicitudes de cambio pendientes."}
                {chgTab === "approved" && "No hay solicitudes de cambio aprobadas."}
                {chgTab === "rejected" && "No hay solicitudes de cambio rechazadas."}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {chgRequests.map((r) => {
                const isPending = r.status === "pending";
                let parsed: Record<string, { before: unknown; after: unknown }> = {};
                try { parsed = JSON.parse(r.changes || "{}"); } catch { /* empty */ }
                const fields = Object.keys(parsed);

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
                        <ShieldCheck className="w-5 h-5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 mb-1">
                          <h3 className="font-semibold text-white">
                            Modificación de Datos · {r.client?.name || "Cliente"}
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

                        {/* Tabla de cambios */}
                        <div className="rounded-lg overflow-x-auto border border-dark-border mt-2 mb-2">
                          <table className="w-full text-xs" style={{ minWidth: 420 }}>
                            <thead>
                              <tr className="bg-dark-surface/60">
                                <th className="py-1.5 px-3 text-left font-semibold text-slate-400 uppercase tracking-wider">Campo</th>
                                <th className="py-1.5 px-3 text-left font-semibold text-slate-400 uppercase tracking-wider">Antes</th>
                                <th className="py-1.5 px-3 text-left font-semibold text-slate-400 uppercase tracking-wider">Propuesto</th>
                              </tr>
                            </thead>
                            <tbody>
                              {fields.map((f) => (
                                <tr key={f} className="border-t border-dark-border">
                                  <td className="py-1.5 px-3 font-medium text-white">{translateField(f)}</td>
                                  <td className={`py-1.5 px-3 text-slate-400 ${f !== "contacts" ? "line-through" : ""}`}>
                                    {formatChangeValue(f, parsed[f]?.before, false)}
                                  </td>
                                  <td className={`py-1.5 px-3 text-corporate-blue ${f !== "contacts" ? "font-semibold" : ""}`}>
                                    {formatChangeValue(f, parsed[f]?.after, true)}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>

                        {r.reason && (
                          <p className="text-xs text-slate-400 mb-1">
                            <span className="font-semibold text-slate-300">Motivo:</span> {r.reason}
                          </p>
                        )}

                        <div className="text-xs text-slate-500 space-y-1">
                          <p>
                            <span className="opacity-70">Solicitado por:</span>{" "}
                            <strong className="text-slate-300">{r.requestedBy?.name ?? "Usuario"}</strong> · {fmtDate(r.createdAt)}
                          </p>
                          {r.reviewedBy && (
                            <p>
                              <span className="opacity-70">Revisado por:</span>{" "}
                              <strong className="text-slate-300">{r.reviewedBy.name}</strong> · {fmtDate(r.reviewedAt)}
                            </p>
                          )}
                          {r.rejectionReason && (
                            <p className="text-red-400">
                              <span className="opacity-70">Motivo de rechazo:</span> {r.rejectionReason}
                            </p>
                          )}
                        </div>

                        {/* Formulario de rechazo inline */}
                        {chgRejectingId === r.id && (
                          <div className="mt-3 p-3 rounded-lg border border-red-500/30 bg-red-500/5">
                            <label htmlFor={`chg-reject-${r.id}`} className="text-xs font-medium text-red-400 mb-1.5 block">
                              Motivo de rechazo (obligatorio)
                            </label>
                            <textarea
                              id={`chg-reject-${r.id}`}
                              rows={2}
                              value={chgRejectReason}
                              onChange={(e) => setChgRejectReason(e.target.value)}
                              placeholder="Indica el motivo del rechazo..."
                              className="w-full bg-slate-900/50 border border-dark-border rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-red-500 resize-none mb-2"
                            />
                            <div className="flex justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => { setChgRejectingId(null); setChgRejectReason(""); }}
                                className="px-3 py-1.5 text-xs text-slate-400 hover:text-white cursor-pointer"
                              >
                                Cancelar
                              </button>
                              <button
                                type="button"
                                onClick={() => rejectChg(r.id)}
                                disabled={chgProcessing === r.id}
                                className="px-3 py-1.5 text-xs font-medium rounded-lg bg-red-600 hover:bg-red-700 text-white disabled:opacity-50 cursor-pointer"
                              >
                                {chgProcessing === r.id ? "Rechazando..." : "Confirmar rechazo"}
                              </button>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Botones de acción */}
                      <div className="flex flex-col gap-2 shrink-0">
                        {isPending && chgRejectingId !== r.id && (
                          <>
                            <button
                              type="button"
                              onClick={() => approveChg(r.id)}
                              disabled={chgProcessing === r.id}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-green-600/10 hover:bg-green-600 border border-green-600/30 hover:border-green-600 text-green-400 hover:text-white rounded-lg text-xs font-medium transition-all cursor-pointer disabled:opacity-50"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              {chgProcessing === r.id ? "Aprobando..." : "Aprobar"}
                            </button>
                            <button
                              type="button"
                              onClick={() => setChgRejectingId(r.id)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-red-600/10 hover:bg-red-600 border border-red-600/30 hover:border-red-600 text-red-400 hover:text-white rounded-lg text-xs font-medium transition-all cursor-pointer"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              Rechazar
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ══════════════ SECCIÓN: ELIMINACIONES ══════════════ */}
      {section === "eliminaciones" && (
        <div className="space-y-4">
          {/* Sub-tabs de estado */}
          <div className="flex gap-2">
            {(["pending", "approved", "rejected"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setDelTab(t)}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all border ${
                  delTab === t
                    ? "bg-corporate-blue/10 text-corporate-blue border-corporate-blue/30"
                    : "bg-dark-surface/50 border-dark-border text-slate-400 hover:text-white"
                }`}
              >
                {t === "pending" && "Pendientes"}
                {t === "approved" && "Aprobadas"}
                {t === "rejected" && "Rechazadas"}
              </button>
            ))}
          </div>

          {delLoading ? (
            <div className="py-12 text-center text-slate-500">Cargando solicitudes de eliminación...</div>
          ) : delRequests.length === 0 ? (
            <div className="py-16 text-center text-slate-500 border border-dashed border-dark-border rounded-2xl">
              <Clock className="w-12 h-12 mx-auto mb-3 opacity-30" />
              <p className="font-medium">
                {delTab === "pending" && "No hay solicitudes de eliminación pendientes."}
                {delTab === "approved" && "No hay solicitudes de eliminación aprobadas."}
                {delTab === "rejected" && "No hay solicitudes de eliminación rechazadas."}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {delRequests.map((r) => {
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
                        {delRejectingId === r.id && (
                          <div className="mt-3 p-3 rounded-lg border border-red-500/30 bg-red-500/5">
                            <label htmlFor={`del-reject-${r.id}`} className="text-xs font-medium text-red-400 mb-1.5 block">Motivo de rechazo (opcional)</label>
                            <textarea
                              id={`del-reject-${r.id}`}
                              rows={2}
                              value={delRejectReason}
                              onChange={(e) => setDelRejectReason(e.target.value)}
                              placeholder="Por qué se rechaza la solicitud..."
                              className="w-full bg-slate-900/50 border border-dark-border rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-red-500 resize-none mb-2"
                            />
                            <div className="flex justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => { setDelRejectingId(null); setDelRejectReason(""); }}
                                className="px-3 py-1.5 text-xs text-slate-400 hover:text-white cursor-pointer"
                              >
                                Cancelar
                              </button>
                              <button
                                type="button"
                                onClick={() => rejectDel(r.id)}
                                disabled={delProcessing === r.id}
                                className="px-3 py-1.5 text-xs font-medium rounded-lg bg-red-600 hover:bg-red-700 text-white disabled:opacity-50 cursor-pointer"
                              >
                                {delProcessing === r.id ? "Rechazando..." : "Confirmar rechazo"}
                              </button>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Acciones */}
                      <div className="flex flex-col gap-2 shrink-0">
                        {isPending && delRejectingId !== r.id && (
                          <>
                            <button
                              type="button"
                              onClick={() => approveDel(r.id)}
                              disabled={delProcessing === r.id}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-green-600/10 hover:bg-green-600 border border-green-600/30 hover:border-green-600 text-green-400 hover:text-white rounded-lg text-xs font-medium transition-all cursor-pointer disabled:opacity-50"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              {delProcessing === r.id ? "Aprobando..." : "Aprobar"}
                            </button>
                            <button
                              type="button"
                              onClick={() => setDelRejectingId(r.id)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-red-600/10 hover:bg-red-600 border border-red-600/30 hover:border-red-600 text-red-400 hover:text-white rounded-lg text-xs font-medium transition-all cursor-pointer"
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
      )}
    </div>
  );
}
