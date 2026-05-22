"use client";

import { useState, useEffect } from "react";
import { X, ArrowRightLeft, FolderKanban, Users, CheckCircle2, AlertTriangle } from "lucide-react";

interface PortfolioTransferModalProps {
  isOpen: boolean;
  onClose: () => void;
  portfolio: any;
  onSuccess?: () => void;
}

export default function PortfolioTransferModal({ isOpen, onClose, portfolio, onSuccess }: PortfolioTransferModalProps) {
  const [selectedUser, setSelectedUser] = useState("");
  const [transferType, setTransferType] = useState("total"); // "total" | "partial"
  const [users, setUsers] = useState<any[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    if (isOpen) {
      window.addEventListener("keydown", handleKeyDown);
      setLoadingUsers(true);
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

  if (!isOpen || !portfolio) return null;

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selectedUser) return;
    setSaving(true);
    setError("");
    try {
      const res = await fetch(`/api/portfolios/${portfolio.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ownerId: selectedUser }),
      });
      if (!res.ok) {
        const data = await res.json();
        setError(data.error || "Error al reasignar la cartera");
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
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div 
        className="bg-slate-900 border border-dark-border rounded-2xl w-full max-w-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-dark-border bg-slate-900/50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-corporate-blue/20 flex items-center justify-center border border-corporate-blue/30">
              <ArrowRightLeft className="w-5 h-5 text-corporate-blue" />
            </div>
            <div>
              <h2 className="text-xl font-semibold text-white">Reasignar Cartera</h2>
              <p className="text-sm text-slate-400">
                Transfiere la gestión de clientes a otro ejecutivo
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="relative p-2 text-slate-400 hover:text-white rounded-xl bg-slate-800/40 hover:bg-corporate-orange/10 border border-slate-700/50 hover:border-corporate-orange/40 transition-all duration-300 group shadow-md hover:shadow-corporate-orange/10 shrink-0 cursor-pointer"
            title="Cerrar"
          >
            <X className="w-5 h-5 transition-transform duration-300 group-hover:rotate-90 group-hover:scale-110" />
          </button>
        </div>

        {/* Form Body */}
        <div className="p-6 overflow-y-auto custom-scrollbar flex-1">
          <form id="transfer-form" onSubmit={handleSubmit} className="space-y-6">
            
            {/* Detalles de la cartera actual */}
            <div className="bg-slate-800/50 border border-slate-700 rounded-xl p-5 flex flex-col md:flex-row gap-4 items-start md:items-center justify-between">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <FolderKanban className="w-4 h-4 text-corporate-blue" />
                  <h3 className="font-bold text-white text-lg">{portfolio.name}</h3>
                </div>
                <div className="flex items-center gap-4 text-sm text-slate-400">
                  <span className="flex items-center gap-1">
                    <Users className="w-4 h-4" />
                    {portfolio.clientCount ?? 0} Clientes
                  </span>
                  <span>•</span>
                  <span>{(portfolio.totalVehicles ?? 0).toLocaleString()} Vehículos en flota</span>
                </div>
              </div>
              
              <div className="flex flex-col items-start md:items-end bg-slate-900 p-3 rounded-lg border border-dark-border w-full md:w-auto">
                <span className="text-xs font-medium uppercase tracking-wider text-slate-500 mb-1">Propietario Actual</span>
                {portfolio.owner ? (
                  <span className="text-white font-medium">{portfolio.owner.name}</span>
                ) : (
                  <span className="text-corporate-orange font-medium">Sin Asignar</span>
                )}
              </div>
            </div>

            {/* Tipo de Transferencia */}
            <div className="space-y-3">
              <label className="text-sm font-medium uppercase tracking-wider text-slate-400">Tipo de Reasignación</label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className={`flex flex-col p-4 rounded-xl border cursor-pointer transition-all ${
                  transferType === 'total' 
                    ? 'bg-corporate-blue/10 border-corporate-blue ring-1 ring-corporate-blue' 
                    : 'bg-dark-surface border-dark-border hover:bg-slate-800'
                }`}>
                  <div className="flex items-center gap-2 mb-2">
                    <input 
                      type="radio" 
                      name="transferType" 
                      value="total" 
                      checked={transferType === 'total'} 
                      onChange={() => setTransferType('total')}
                      className="text-corporate-blue focus:ring-corporate-blue bg-slate-900 border-slate-700 cursor-pointer"
                    />
                    <span className={`font-bold ${transferType === 'total' ? 'text-white' : 'text-slate-300'}`}>
                      Cartera Completa
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 ml-5">
                    Transfiere los {portfolio.clientCount ?? 0} clientes íntegramente al nuevo ejecutivo.
                  </p>
                </label>
                
                <label className={`flex flex-col p-4 rounded-xl border cursor-pointer transition-all ${
                  transferType === 'partial' 
                    ? 'bg-corporate-blue/10 border-corporate-blue ring-1 ring-corporate-blue' 
                    : 'bg-dark-surface border-dark-border hover:bg-slate-800'
                }`}>
                  <div className="flex items-center gap-2 mb-2">
                    <input 
                      type="radio" 
                      name="transferType" 
                      value="partial" 
                      checked={transferType === 'partial'} 
                      onChange={() => setTransferType('partial')}
                      className="text-corporate-blue focus:ring-corporate-blue bg-slate-900 border-slate-700 cursor-pointer"
                    />
                    <span className={`font-bold ${transferType === 'partial' ? 'text-white' : 'text-slate-300'}`}>
                      Sub-dividir (Selección manual)
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 ml-5">
                    Elige específicamente qué clientes transferir al nuevo ejecutivo.
                  </p>
                </label>
              </div>
            </div>

            {/* Aviso de división parcial */}
            {transferType === 'partial' && (
              <div className="bg-corporate-orange/10 border border-corporate-orange/20 rounded-xl p-4 flex gap-3 animate-in fade-in slide-in-from-top-2">
                <AlertTriangle className="w-5 h-5 text-corporate-orange shrink-0" />
                <p className="text-sm text-slate-300">
                  Has seleccionado sub-dividir la cartera. En el siguiente paso se abrirá el selector de clientes para que elijas cuáles {portfolio.clientCount ?? 0} clientes deseas mover.
                </p>
              </div>
            )}

            {/* Selector de Destinatario */}
            <div className="space-y-3">
              <label htmlFor="destination-user" className="text-sm font-medium uppercase tracking-wider text-slate-400">
                Ejecutivo Destino
              </label>
              <select
                id="destination-user"
                title="Selecciona el ejecutivo destino"
                value={selectedUser}
                onChange={(e) => setSelectedUser(e.target.value)}
                className="w-full bg-dark-surface border border-dark-border rounded-lg px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all appearance-none cursor-pointer"
                required
              >
                <option value="">
                  {loadingUsers ? "Cargando usuarios..." : "Selecciona el nuevo responsable..."}
                </option>
                {users
                  .filter((u: any) => u.status === "Activo" && (!portfolio.owner || u.id !== portfolio.owner.id))
                  .map((u: any) => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({u.role}{u.branch ? ` · ${u.branch}` : ""})
                    </option>
                  ))}
              </select>
              {error && (
                <p className="text-sm text-red-400 flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 shrink-0" />{error}
                </p>
              )}
            </div>

          </form>
        </div>

        {/* Footer */}
        <div className="p-6 border-t border-dark-border bg-slate-900/50 flex justify-end gap-3">
          <button 
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 text-slate-300 hover:text-white font-medium transition-colors cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="submit"
            form="transfer-form"
            disabled={!selectedUser || saving}
            className="px-6 py-2.5 bg-corporate-blue hover:bg-corporate-blueDark text-white disabled:opacity-50 disabled:cursor-not-allowed rounded-lg font-medium shadow-[0_0_15px_rgba(0,77,230,0.4)] transition-all flex items-center gap-2 cursor-pointer"
          >
            {saving ? "Guardando..." : transferType === "partial" ? "Siguiente Paso" : "Confirmar Reasignación"}
            {!saving && (transferType === "partial" ? <ArrowRightLeft className="w-4 h-4" /> : <CheckCircle2 className="w-5 h-5" />)}
          </button>
        </div>
      </div>
    </div>
  );
}
