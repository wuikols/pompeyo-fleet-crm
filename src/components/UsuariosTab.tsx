"use client";

import { useState, useEffect } from "react";
import {
  Users, Plus, Search, ShieldAlert, Shield, UserCheck, Trash2,
  KeySquare, Edit2, AlertTriangle, Power,
} from "lucide-react";
import UserModal from "@/components/UserModal";
import AttributionsModal from "@/components/AttributionsModal";
import DeletionRequestModal from "@/components/DeletionRequestModal";
import { useAuth } from "@/context/AuthContext";
import { updateSessionUser } from "@/lib/auth";

const roleColors: Record<string, string> = {
  Administrador: "bg-purple-500/10 text-purple-400 border-purple-500/20",
  Jefatura: "bg-orange-500/10 text-orange-400 border-orange-500/20",
  Vendedor: "bg-corporate-blue/10 text-corporate-blue border-corporate-blue/20",
};

export default function UsuariosTab() {
  const { user, refresh } = useAuth();

  const [users, setUsers] = useState<any[]>([]);
  const [isUserModalOpen, setIsUserModalOpen] = useState(false);
  const [isAttributionsModalOpen, setIsAttributionsModalOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<any>(null);
  const [userToToggle, setUserToToggle] = useState<any>(null);
  const [userToDelete, setUserToDelete] = useState<any>(null);
  const [search, setSearch] = useState("");

  // Bulk
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [bulkProcessing, setBulkProcessing] = useState(false);

  const fetchUsers = async () => {
    try {
      const response = await fetch("/api/users");
      if (response.ok) {
        const data = await response.json();
        setUsers(data);
      }
    } catch (error) {
      console.error("Error al cargar usuarios:", error);
    }
  };

  useEffect(() => {
    if (user) fetchUsers();
  }, [user]);

  if (!user) return null;

  const hasAccess = user.role === "Administrador" || user.role === "Jefatura" || user.canManageUsers === true;
  if (!hasAccess) {
    return (
      <div className="flex flex-col items-center justify-center p-12 bg-slate-900/50 border border-dark-border rounded-2xl max-w-2xl mx-auto mt-12 text-center space-y-4">
        <ShieldAlert className="w-16 h-16 text-red-500" />
        <h2 className="text-2xl font-bold text-white">Acceso Denegado</h2>
        <p className="text-slate-400">
          No tienes permisos suficientes para acceder a la gestión de usuarios.
        </p>
      </div>
    );
  }

  const filtered = users.filter((u) => {
    const q = search.toLowerCase();
    return (
      (u.name || "").toLowerCase().includes(q) ||
      (u.email || "").toLowerCase().includes(q) ||
      (u.rut || "").toLowerCase().includes(q) ||
      (u.position || "").toLowerCase().includes(q) ||
      (u.role || "").toLowerCase().includes(q)
    );
  });

  const handleToggleStatus = async () => {
    if (!userToToggle) return;
    try {
      const newStatus = userToToggle.status === "Activo" ? "Inactivo" : "Activo";
      const response = await fetch(`/api/users/${userToToggle.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      if (response.ok) await fetchUsers();
      else alert("Error al cambiar el estado del usuario");
    } catch (error) {
      console.error("Error al cambiar estado:", error);
    } finally {
      setUserToToggle(null);
    }
  };


  // Bulk: helpers (no se permite eliminar al usuario logueado para evitar bloqueos)
  const visibleIds = filtered.filter((u) => u.id !== user.id).map((u) => u.id);
  const allSelected = visibleIds.length > 0 && visibleIds.every((id) => selectedIds.has(id));
  const someSelected = visibleIds.some((id) => selectedIds.has(id));
  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };
  const toggleSelectAll = () => setSelectedIds(allSelected ? new Set() : new Set(visibleIds));
  const clearSelection = () => setSelectedIds(new Set());


  const handleSaveUser = async (formData: any) => {
    try {
      const url = selectedUser ? `/api/users/${selectedUser.id}` : "/api/users";
      const method = selectedUser ? "PATCH" : "POST";
      const bodyData = { ...formData };
      if (selectedUser && !bodyData.password) delete bodyData.password;

      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(bodyData),
      });

      if (response.ok) {
        if (selectedUser && selectedUser.id === user.id) {
          updateSessionUser(bodyData);
          refresh();
        }
        await fetchUsers();
      } else {
        const errData = await response.json();
        alert(errData.error || "Error al guardar el usuario");
      }
    } catch (error) {
      console.error("Error al guardar usuario:", error);
    }
  };

  const admins = users.filter((u) => u.role === "Administrador").length;
  const jefaturas = users.filter((u) => u.role === "Jefatura").length;
  const vendedores = users.filter((u) => u.role === "Vendedor").length;
  const activos = users.filter((u) => u.status === "Activo").length;

  return (
    <div className="space-y-6 animate-in fade-in">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-glass-gradient backdrop-blur-xl border border-dark-border rounded-2xl p-6 shadow-glass">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-xl bg-corporate-orange/20 flex items-center justify-center border border-corporate-orange/30 shrink-0">
            <Users className="w-7 h-7 text-corporate-orange" />
          </div>
          <div>
            <h2 className="text-2xl font-semibold text-white tracking-tight">Gestión de Colaboradores</h2>
            <p className="text-slate-400 font-medium mt-1">Administra accesos, roles y atribuciones del sistema.</p>
          </div>
        </div>
        <button
          onClick={() => { setSelectedUser(null); setIsUserModalOpen(true); }}
          className="px-4 py-2.5 bg-corporate-blue hover:bg-corporate-blueDark text-white rounded-lg font-medium shadow-[0_0_15px_rgba(0,77,230,0.4)] transition-all flex items-center gap-2 shrink-0 cursor-pointer"
        >
          <Plus className="w-5 h-5" />
          Nuevo Usuario
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Administradores", value: admins, icon: Shield, color: "text-purple-400", bg: "bg-purple-500/10" },
          { label: "Jefaturas", value: jefaturas, icon: UserCheck, color: "text-corporate-orange", bg: "bg-corporate-orange/10" },
          { label: "Ejecutivos", value: vendedores, icon: Users, color: "text-corporate-blue", bg: "bg-corporate-blue/10" },
          { label: "Activos", value: activos, icon: UserCheck, color: "text-green-400", bg: "bg-green-500/10" },
        ].map((k) => (
          <div key={k.label} className="bg-slate-900/50 backdrop-blur-xl border border-dark-border rounded-2xl p-5 flex items-start gap-4">
            <div className={`p-3 ${k.bg} rounded-xl`}>
              <k.icon className={`w-6 h-6 ${k.color}`} />
            </div>
            <div>
              <p className="text-sm font-medium text-slate-400 uppercase tracking-wider mb-1">{k.label}</p>
              <p className={`text-2xl font-semibold ${k.color}`}>{k.value}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Table */}
      <div className="bg-glass-gradient backdrop-blur-xl border border-dark-border rounded-2xl shadow-glass overflow-hidden">
        <div className="p-5 border-b border-dark-border flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 w-4 h-4" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por nombre, correo, RUT o cargo..."
              className="w-full bg-dark-surface border border-dark-border rounded-lg pl-10 pr-4 py-2 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all"
            />
          </div>
          <p className="text-sm text-slate-400 shrink-0">{filtered.length} de {users.length} usuarios</p>
        </div>

        <div className="overflow-x-auto min-h-[300px]">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-dark-border bg-slate-900/40 text-xs font-medium uppercase tracking-wider text-slate-400">
                <th className="px-4 py-4 w-12">
                  <input
                    type="checkbox"
                    title="Seleccionar todos"
                    checked={allSelected}
                    ref={(el) => { if (el) el.indeterminate = !allSelected && someSelected; }}
                    onChange={toggleSelectAll}
                    className="w-4 h-4 cursor-pointer accent-corporate-blue"
                  />
                </th>
                <th className="px-6 py-4">Usuario</th>
                <th className="px-6 py-4">RUT</th>
                <th className="px-6 py-4">Rol</th>
                <th className="px-6 py-4">Sucursal / C. Costo</th>
                <th className="px-6 py-4">Cargo / Teléfono</th>
                <th className="px-6 py-4">Estado</th>
                <th className="px-6 py-4 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-dark-border text-slate-300">
              {filtered.map((u) => {
                const isSelf = u.id === user.id;
                const isSelected = selectedIds.has(u.id);
                return (
                <tr key={u.id} className={`hover:bg-dark-surface/40 transition-colors group ${isSelected ? "bulk-row-selected" : ""}`}>
                  <td className="px-4 py-4 w-12">
                    {isSelf ? (
                      <span className="text-[10px] text-slate-600 italic" title="No puedes seleccionarte a ti mismo">—</span>
                    ) : (
                      <input
                        type="checkbox"
                        title={`Seleccionar ${u.name}`}
                        checked={isSelected}
                        onChange={() => toggleSelect(u.id)}
                        className="w-4 h-4 cursor-pointer accent-corporate-blue"
                      />
                    )}
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm border shrink-0 overflow-hidden ${u.status === "Activo" ? "bg-corporate-blue/20 border-corporate-blue/30 text-corporate-blue" : "bg-slate-800 border-slate-700 text-slate-500"}`}>
                        {u.photoUrl
                          ? <img src={u.photoUrl} alt={u.name} className="w-full h-full object-cover" />
                          : u.name.split(" ").map((n: string) => n[0]).join("").substring(0, 2)
                        }
                      </div>
                      <div>
                        <p className="font-bold text-white text-base group-hover:text-corporate-blue transition-colors">{u.name}</p>
                        <p className="text-sm text-slate-500">{u.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 font-mono text-sm text-slate-300">{u.rut || "—"}</td>
                  <td className="px-6 py-4">
                    <span className={`inline-flex items-center px-2.5 py-1 rounded-md text-[10px] uppercase font-bold tracking-wider border ${roleColors[u.role] ?? ""}`}>
                      {u.role}
                    </span>
                    {(u.role === "Administrador" || u.role === "Jefatura") && (
                      <div className="mt-1.5">
                        <span className="flex items-center gap-1 w-fit px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-slate-800 text-slate-300 border border-slate-700">
                          <KeySquare className="w-3 h-3" /> Puede Reasignar
                        </span>
                      </div>
                    )}
                  </td>
                  <td className="px-6 py-4">
                    <p className="text-white font-medium">{u.branch}</p>
                    <p className="text-xs text-slate-500">{u.costCenter}</p>
                  </td>
                  <td className="px-6 py-4">
                    <p className="text-slate-300">{u.position}</p>
                    <p className="text-xs text-slate-500">{u.phone}</p>
                  </td>
                  <td className="px-6 py-4">
                    <span className={`px-2.5 py-1 rounded-md text-[10px] font-medium uppercase tracking-wider border ${u.status === "Activo" ? "bg-green-500/10 text-green-400 border-green-500/20" : "bg-red-500/10 text-red-400 border-red-500/20"}`}>
                      {u.status}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        onClick={() => { setSelectedUser(u); setIsAttributionsModalOpen(true); }}
                        className="p-2 rounded-lg transition-all cursor-pointer text-slate-400 hover:text-orange-400 hover:bg-orange-500/10"
                        title="Permisos"
                      >
                        <ShieldAlert className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => { setSelectedUser(u); setIsUserModalOpen(true); }}
                        className="p-2 rounded-lg transition-all cursor-pointer text-slate-400 hover:text-blue-400 hover:bg-blue-500/10"
                        title="Editar"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => setUserToToggle(u)}
                        className={`p-2 rounded-lg transition-all cursor-pointer text-slate-400 ${u.status === "Activo" ? "hover:text-red-400 hover:bg-red-500/10" : "hover:text-green-400 hover:bg-green-500/10"}`}
                        title={u.status === "Activo" ? "Suspender" : "Reactivar"}
                      >
                        <Power className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => setUserToDelete(u)}
                        className="p-2 rounded-lg transition-all cursor-pointer text-slate-400 hover:text-red-400 hover:bg-red-500/10"
                        title="Eliminar permanentemente"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Bulk: barra flotante */}
      {selectedIds.size > 0 && (
        <div className="bulk-action-bar fixed bottom-6 left-1/2 -translate-x-1/2 z-[90] rounded-2xl px-5 py-3 flex items-center gap-4 animate-in slide-in-from-bottom-4 duration-200">
          <span className="text-sm font-semibold" style={{ color: "var(--heading-text)" }}>
            {selectedIds.size} {selectedIds.size === 1 ? "usuario seleccionado" : "usuarios seleccionados"}
          </span>
          <div className="h-6 w-px" style={{ background: "var(--card-border)" }} />
          <button
            type="button"
            onClick={() => setBulkDeleteOpen(true)}
            className="btn-danger"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Eliminar
          </button>
          <button
            type="button"
            onClick={clearSelection}
            className="text-xs transition-colors cursor-pointer ml-2"
            style={{ color: "var(--muted-text)" }}
          >
            Cancelar
          </button>
        </div>
      )}

      {/* Bulk Delete: solicitud de eliminación masiva */}
      <DeletionRequestModal
        isOpen={bulkDeleteOpen}
        onClose={() => setBulkDeleteOpen(false)}
        targetType="User"
        targetIds={Array.from(selectedIds)}
        targetLabel={`${selectedIds.size} ${selectedIds.size === 1 ? "usuario" : "usuarios"} seleccionado${selectedIds.size === 1 ? "" : "s"}`}
        onSuccess={() => { setBulkDeleteOpen(false); clearSelection(); fetchUsers(); }}
      />

      {/* Modals */}
      <UserModal isOpen={isUserModalOpen} onClose={() => setIsUserModalOpen(false)} initialData={selectedUser} onSave={handleSaveUser} />
      <AttributionsModal isOpen={isAttributionsModalOpen} onClose={() => setIsAttributionsModalOpen(false)} user={selectedUser} onSaveSuccess={fetchUsers} />

      {/* Toggle Status Confirm */}
      {userToToggle && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="bg-dark-surface border border-dark-border rounded-2xl p-6 max-w-sm w-full shadow-2xl animate-in zoom-in-95 duration-200">
            <h3 className="text-xl font-semibold text-white mb-2 flex items-center gap-2">
              <AlertTriangle className="w-6 h-6 text-corporate-orange" />
              {userToToggle.status === "Activo" ? "Suspender Usuario" : "Reactivar Usuario"}
            </h3>
            <p className="text-slate-400 mt-3 mb-6">
              {userToToggle.status === "Activo"
                ? `¿Deseas suspender el acceso de ${userToToggle.name}?`
                : `¿Deseas reactivar el acceso de ${userToToggle.name}?`}
            </p>
            <div className="flex justify-end gap-3">
              <button onClick={() => setUserToToggle(null)} className="px-4 py-2 text-sm text-slate-400 hover:text-white transition-colors cursor-pointer">Cancelar</button>
              <button
                onClick={handleToggleStatus}
                className={`px-5 py-2 text-sm font-medium text-white rounded-lg transition-all cursor-pointer ${userToToggle.status === "Activo" ? "bg-red-500 hover:bg-red-600" : "bg-green-600 hover:bg-green-700"}`}
              >
                {userToToggle.status === "Activo" ? "Suspender" : "Reactivar"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete: solicitud de eliminación individual */}
      <DeletionRequestModal
        isOpen={!!userToDelete}
        onClose={() => setUserToDelete(null)}
        targetType="User"
        targetIds={userToDelete ? [userToDelete.id] : []}
        targetLabel={userToDelete ? `Usuario: ${userToDelete.name}` : ""}
        onSuccess={() => { setUserToDelete(null); fetchUsers(); }}
      />
    </div>
  );
}
