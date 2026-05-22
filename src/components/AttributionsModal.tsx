"use client";

import { useState, useEffect } from "react";
import { X, ShieldAlert, KeySquare, CheckCircle2, UserX, Database, Download } from "lucide-react";

interface AttributionsModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: any;
  onSaveSuccess?: () => void;
}

export default function AttributionsModal({ isOpen, onClose, user, onSaveSuccess }: AttributionsModalProps) {
  const [attributions, setAttributions] = useState({
    canReassignPortfolios: false,
    canApproveDeletions: false,
    canExportData: false,
    canManageUsers: false,
  });

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    if (isOpen) {
      window.addEventListener("keydown", handleKeyDown);
    }
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose]);

  useEffect(() => {
    if (user) {
      setAttributions({
        canReassignPortfolios: !!user.canReassignPortfolios,
        canApproveDeletions: !!user.canApproveDeletions,
        canExportData: !!user.canExportData,
        canManageUsers: !!user.canManageUsers,
      });
    }
  }, [user, isOpen]);

  if (!isOpen || !user) return null;

  const handleToggle = (key: keyof typeof attributions) => {
    setAttributions(prev => ({
      ...prev,
      [key]: !prev[key]
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const response = await fetch(`/api/users/${user.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          canReassignPortfolios: attributions.canReassignPortfolios,
          canApproveDeletions: attributions.canApproveDeletions,
          canExportData: attributions.canExportData,
          canManageUsers: attributions.canManageUsers,
        }),
      });

      if (response.ok) {
        if (onSaveSuccess) {
          onSaveSuccess();
        }
        onClose();
      } else {
        const err = await response.json();
        alert(err.error || "Error al guardar atribuciones");
      }
    } catch (error) {
      console.error("Error al guardar atribuciones:", error);
      alert("Error al conectar con el servidor");
    }
  };

  const Switch = ({ checked, onChange }: { checked: boolean, onChange: () => void }) => (
    <button
      type="button"
      onClick={onChange}
      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-corporate-blue focus:ring-offset-2 focus:ring-offset-slate-900 ${
        checked ? 'bg-corporate-blue' : 'bg-slate-700'
      }`}
    >
      <span
        className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
          checked ? 'translate-x-6' : 'translate-x-1'
        }`}
      />
    </button>
  );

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
            <div className="w-10 h-10 rounded-xl bg-corporate-orange/20 flex items-center justify-center border border-corporate-orange/30">
              <ShieldAlert className="w-5 h-5 text-corporate-orange" />
            </div>
            <div>
              <h2 className="text-xl font-semibold text-white">Gestionar Atribuciones</h2>
              <p className="text-sm text-slate-400">
                {user.name} <span className="text-slate-600 mx-2">•</span> <span className="text-corporate-blue">{user.role}</span>
              </p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="relative p-2 text-slate-400 hover:text-white rounded-xl bg-slate-800/40 hover:bg-corporate-orange/10 border border-slate-700/50 hover:border-corporate-orange/40 transition-all duration-300 group shadow-md hover:shadow-corporate-orange/10 shrink-0 cursor-pointer"
            title="Cerrar"
          >
            <X className="w-5 h-5 transition-transform duration-300 group-hover:rotate-90 group-hover:scale-110" />
          </button>
        </div>

        {/* Form Body */}
        <div className="p-6 overflow-y-auto custom-scrollbar flex-1">
          <form id="attributions-form" onSubmit={handleSubmit} className="space-y-6">
            
            {/* Aviso */}
            <div className="bg-corporate-orange/10 border border-corporate-orange/20 rounded-xl p-4 flex gap-3">
              <ShieldAlert className="w-5 h-5 text-corporate-orange shrink-0" />
              <p className="text-sm text-slate-300">
                Las atribuciones permiten sobreescribir los permisos predeterminados del rol <strong className="text-white">{user.role}</strong>. Ten precaución al asignar permisos elevados a usuarios sin cargo de jefatura.
              </p>
            </div>

            <div className="space-y-4">
              <h3 className="text-sm font-medium uppercase tracking-wider text-slate-400 mb-2">Permisos Administrativos</h3>
              
              <div className="flex items-center justify-between p-4 rounded-xl border border-dark-border bg-dark-surface/50 hover:bg-dark-surface transition-colors">
                <div className="flex gap-4">
                  <div className="p-2 bg-blue-500/10 rounded-lg shrink-0 h-fit">
                    <KeySquare className="w-5 h-5 text-blue-400" />
                  </div>
                  <div>
                    <h4 className="font-bold text-white mb-1">Reasignar Carteras</h4>
                    <p className="text-sm text-slate-400">Permite transferir clientes entre ejecutivos y administrar las subcarteras.</p>
                  </div>
                </div>
                <Switch 
                  checked={attributions.canReassignPortfolios} 
                  onChange={() => handleToggle('canReassignPortfolios')} 
                />
              </div>

              <div className="flex items-center justify-between p-4 rounded-xl border border-dark-border bg-dark-surface/50 hover:bg-dark-surface transition-colors">
                <div className="flex gap-4">
                  <div className="p-2 bg-red-500/10 rounded-lg shrink-0 h-fit">
                    <UserX className="w-5 h-5 text-red-400" />
                  </div>
                  <div>
                    <h4 className="font-bold text-white mb-1">Aprobar Eliminaciones</h4>
                    <p className="text-sm text-slate-400">Permite autorizar las solicitudes de borrado de clientes enviadas por los vendedores.</p>
                  </div>
                </div>
                <Switch 
                  checked={attributions.canApproveDeletions} 
                  onChange={() => handleToggle('canApproveDeletions')} 
                />
              </div>

              <div className="flex items-center justify-between p-4 rounded-xl border border-dark-border bg-dark-surface/50 hover:bg-dark-surface transition-colors">
                <div className="flex gap-4">
                  <div className="p-2 bg-green-500/10 rounded-lg shrink-0 h-fit">
                    <Download className="w-5 h-5 text-green-400" />
                  </div>
                  <div>
                    <h4 className="font-bold text-white mb-1">Exportar Base de Datos</h4>
                    <p className="text-sm text-slate-400">Permite descargar reportes masivos y listados de clientes en formato Excel/CSV.</p>
                  </div>
                </div>
                <Switch 
                  checked={attributions.canExportData} 
                  onChange={() => handleToggle('canExportData')} 
                />
              </div>

              <div className="flex items-center justify-between p-4 rounded-xl border border-dark-border bg-dark-surface/50 hover:bg-dark-surface transition-colors">
                <div className="flex gap-4">
                  <div className="p-2 bg-purple-500/10 rounded-lg shrink-0 h-fit">
                    <Database className="w-5 h-5 text-purple-400" />
                  </div>
                  <div>
                    <h4 className="font-bold text-white mb-1">Gestionar Usuarios</h4>
                    <p className="text-sm text-slate-400">Acceso total para crear, editar, desactivar y administrar atribuciones de todo el personal.</p>
                  </div>
                </div>
                <Switch 
                  checked={attributions.canManageUsers} 
                  onChange={() => handleToggle('canManageUsers')} 
                />
              </div>

            </div>

          </form>
        </div>

        {/* Footer */}
        <div className="p-6 border-t border-dark-border bg-slate-900/50 flex justify-end gap-3">
          <button 
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 text-slate-300 hover:text-white font-medium transition-colors"
          >
            Cancelar
          </button>
          <button 
            type="submit"
            form="attributions-form"
            className="px-6 py-2.5 bg-corporate-blue hover:bg-corporate-blueDark text-white rounded-lg font-medium shadow-[0_0_15px_rgba(0,77,230,0.4)] transition-all flex items-center gap-2"
          >
            <CheckCircle2 className="w-5 h-5" />
            Guardar Atribuciones
          </button>
        </div>
      </div>
    </div>
  );
}
