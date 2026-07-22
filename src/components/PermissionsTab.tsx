"use client";

import { useState, useEffect, useCallback } from "react";
import { usePermissions } from "@/context/PermissionsContext";
import {
  ShieldCheck, Plus, Trash2, RefreshCw, Save, AlertCircle,
  ChevronDown, Users, Eye, Edit, PlusCircle, Trash, Download, CheckSquare,
  Loader2, Info, UserCog, X, CheckCircle,
} from "lucide-react";

interface AppModule {
  id: string; key: string; label: string; description?: string;
  icon?: string; isSystem: boolean; isActive: boolean; order: number;
}

interface RolePermission {
  id: string; moduleId: string; module: AppModule;
  canView: boolean; canCreate: boolean; canEdit: boolean;
  canDelete: boolean; canExport: boolean; canApprove: boolean; ownOnly: boolean; teamOnly: boolean;
}

interface Role {
  id: string; name: string; label: string; isSystem: boolean; color?: string;
  permissions: RolePermission[];
}

interface UserOverride {
  moduleId: string; module: AppModule;
  canView: boolean | null; canCreate: boolean | null; canEdit: boolean | null;
  canDelete: boolean | null; canExport: boolean | null; canApprove: boolean | null;
  ownOnly: boolean | null; teamOnly: boolean | null;
}

interface UserWithOverrides {
  id: string; name: string; role: string; customRoleId?: string;
  permOverrides: UserOverride[];
}

interface UserOption { id: string; name: string; role: string; }

type ActionKey = "canView" | "canCreate" | "canEdit" | "canDelete" | "canExport" | "canApprove";

const ACTIONS: { key: ActionKey; label: string; short: string; icon: React.ReactNode }[] = [
  { key: "canView",    label: "Ver",      short: "Ver",     icon: <Eye className="w-3.5 h-3.5" /> },
  { key: "canCreate",  label: "Crear",    short: "Crear",   icon: <PlusCircle className="w-3.5 h-3.5" /> },
  { key: "canEdit",    label: "Editar",   short: "Editar",  icon: <Edit className="w-3.5 h-3.5" /> },
  { key: "canDelete",  label: "Eliminar", short: "Elim.",   icon: <Trash className="w-3.5 h-3.5" /> },
  { key: "canExport",  label: "Exportar", short: "Export.", icon: <Download className="w-3.5 h-3.5" /> },
  { key: "canApprove", label: "Aprobar",  short: "Apro.",   icon: <CheckSquare className="w-3.5 h-3.5" /> },
];

function Toggle({ value, onChange, disabled = false }: { value: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => onChange(!value)}
      className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors focus:outline-none disabled:opacity-30 disabled:cursor-not-allowed ${value ? "bg-corporate-blue" : ""}`}
      style={!value ? { background: "var(--card-border)" } : {}}
    >
      <span className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${value ? "translate-x-[18px]" : "translate-x-[2px]"}`} />
    </button>
  );
}

export default function PermissionsTab() {
  const { refresh: refreshPermissions } = usePermissions();
  const [roles, setRoles] = useState<Role[]>([]);
  const [modules, setModules] = useState<AppModule[]>([]);
  const [users, setUsers] = useState<UserOption[]>([]);
  const [selectedRoleId, setSelectedRoleId] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [toast, setToast] = useState<{ type: "ok" | "err"; msg: string } | null>(null);
  const [needsSeed, setNeedsSeed] = useState(false);
  const [successModal, setSuccessModal] = useState(false);

  // Draft: edited permissions for selected role (before saving)
  const [draft, setDraft] = useState<Record<string, RolePermission>>({});
  // Draft: módulos activados/desactivados, pendiente hasta presionar Guardar
  const [moduleActiveDraft, setModuleActiveDraft] = useState<Record<string, boolean>>({});

  // New role form
  const [showNewRole, setShowNewRole] = useState(false);
  const [newRoleName, setNewRoleName] = useState("");
  const [newRoleLabel, setNewRoleLabel] = useState("");
  const [newRoleColor, setNewRoleColor] = useState("#6366f1");

  // New module form
  const [showNewModule, setShowNewModule] = useState(false);
  const [newModKey, setNewModKey] = useState("");
  const [newModLabel, setNewModLabel] = useState("");
  const [newModDesc, setNewModDesc] = useState("");

  // User overrides panel
  const [selectedUserId, setSelectedUserId] = useState<string>("");
  const [userOverrideData, setUserOverrideData] = useState<UserWithOverrides | null>(null);
  const [userDraft, setUserDraft] = useState<Record<string, Partial<UserOverride> & { clear?: boolean }>>({});

  const showToast = (type: "ok" | "err", msg: string) => {
    setToast({ type, msg });
    setTimeout(() => setToast(null), 3500);
  };

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [rolesRes, modsRes, usersRes] = await Promise.all([
        fetch("/api/permissions/roles"),
        fetch("/api/permissions/modules"),
        fetch("/api/users"),
      ]);
      const rolesData: Role[] = rolesRes.ok ? await rolesRes.json() : [];
      const modsData: AppModule[] = modsRes.ok ? await modsRes.json() : [];
      const usersData: UserOption[] = usersRes.ok ? await usersRes.json() : [];
      setRoles(rolesData);
      setModules(modsData);
      setUsers(usersData);
      if (rolesData.length === 0 || modsData.length === 0) setNeedsSeed(true);
      else setNeedsSeed(false);
      if (rolesData.length > 0 && !selectedRoleId) setSelectedRoleId(rolesData[0].id);
    } catch { showToast("err", "Error al cargar configuración de permisos"); }
    setLoading(false);
  }, [selectedRoleId]);

  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Build draft when selected role changes
  useEffect(() => {
    if (!selectedRoleId) return;
    const role = roles.find(r => r.id === selectedRoleId);
    if (!role) return;
    const map: Record<string, RolePermission> = {};
    for (const p of role.permissions) map[p.moduleId] = { ...p };
    // Fill missing modules with all-false defaults
    for (const mod of modules) {
      if (!map[mod.id]) {
        map[mod.id] = {
          id: "", moduleId: mod.id, module: mod,
          canView: false, canCreate: false, canEdit: false,
          canDelete: false, canExport: false, canApprove: false, ownOnly: false, teamOnly: false,
        };
      }
    }
    setDraft(map);
  }, [selectedRoleId, roles, modules]);

  // Sincroniza el draft de isActive con lo que vino del servidor
  useEffect(() => {
    const map: Record<string, boolean> = {};
    for (const mod of modules) map[mod.id] = mod.isActive;
    setModuleActiveDraft(map);
  }, [modules]);

  const handleSeedDefaults = async () => {
    setSeeding(true);
    try {
      const res = await fetch("/api/permissions/seed", { method: "POST" });
      const data = await res.json();
      if (res.ok) { showToast("ok", data.message); await load(); }
      else showToast("err", data.error || "Error al inicializar");
    } catch { showToast("err", "Error de red"); }
    setSeeding(false);
  };

  const handleSaveRole = async () => {
    if (!selectedRoleId) return;
    setSaving(true);
    try {
      const permissions = Object.values(draft).map(p => ({
        moduleId: p.moduleId,
        canView: p.canView, canCreate: p.canCreate, canEdit: p.canEdit,
        canDelete: p.canDelete, canExport: p.canExport, canApprove: p.canApprove,
        ownOnly: p.ownOnly, teamOnly: p.teamOnly,
      }));
      const res = await fetch(`/api/permissions/roles/${selectedRoleId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ permissions }),
      });
      if (!res.ok) { showToast("err", "Error al guardar permisos"); setSaving(false); return; }

      // Persistir cambios de isActive pendientes (solo los que cambiaron)
      const changedModules = modules.filter(mod => moduleActiveDraft[mod.id] !== undefined && moduleActiveDraft[mod.id] !== mod.isActive);
      for (const mod of changedModules) {
        await fetch(`/api/permissions/modules/${mod.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ isActive: moduleActiveDraft[mod.id] }),
        });
      }

      await load();
      await refreshPermissions();
      setSuccessModal(true);
    } catch { showToast("err", "Error de red"); }
    setSaving(false);
  };

  const handleCreateRole = async () => {
    if (!newRoleName.trim() || !newRoleLabel.trim()) return;
    try {
      const res = await fetch("/api/permissions/roles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newRoleName.trim(), label: newRoleLabel.trim(), color: newRoleColor }),
      });
      const data = await res.json();
      if (res.ok) {
        showToast("ok", "Rol creado"); setShowNewRole(false);
        setNewRoleName(""); setNewRoleLabel(""); await load();
        setSelectedRoleId(data.id);
      } else showToast("err", data.error || "Error al crear rol");
    } catch { showToast("err", "Error de red"); }
  };

  const handleDeleteRole = async (roleId: string) => {
    if (!confirm("¿Eliminar este rol? Los usuarios asignados perderán sus permisos personalizados.")) return;
    try {
      const res = await fetch(`/api/permissions/roles/${roleId}`, { method: "DELETE" });
      const data = await res.json();
      if (res.ok) { showToast("ok", "Rol eliminado"); await load(); setSelectedRoleId(""); }
      else showToast("err", data.error || "Error al eliminar");
    } catch { showToast("err", "Error de red"); }
  };

  const handleCreateModule = async () => {
    if (!newModKey.trim() || !newModLabel.trim()) return;
    try {
      const res = await fetch("/api/permissions/modules", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: newModKey, label: newModLabel, description: newModDesc }),
      });
      const data = await res.json();
      if (res.ok) {
        showToast("ok", "Módulo creado"); setShowNewModule(false);
        setNewModKey(""); setNewModLabel(""); setNewModDesc(""); await load();
      } else showToast("err", data.error || "Error al crear módulo");
    } catch { showToast("err", "Error de red"); }
  };

  const toggleAction = (moduleId: string, action: ActionKey, value: boolean) => {
    setDraft(prev => ({
      ...prev,
      [moduleId]: { ...prev[moduleId], [action]: value },
    }));
  };

  const toggleOwnOnly = (moduleId: string, value: boolean) => {
    setDraft(prev => ({ ...prev, [moduleId]: { ...prev[moduleId], ownOnly: value } }));
  };

  const toggleTeamOnly = (moduleId: string, value: boolean) => {
    setDraft(prev => ({ ...prev, [moduleId]: { ...prev[moduleId], teamOnly: value } }));
  };

  const toggleRowAll = (moduleId: string, allOn: boolean) => {
    setDraft(prev => ({
      ...prev,
      [moduleId]: {
        ...prev[moduleId],
        canView: allOn, canCreate: allOn, canEdit: allOn,
        canDelete: allOn, canExport: allOn, canApprove: allOn,
      },
    }));
  };

  // User overrides
  const loadUserOverrides = async (userId: string) => {
    if (!userId) { setUserOverrideData(null); setUserDraft({}); return; }
    try {
      const res = await fetch(`/api/permissions/users/${userId}`);
      if (res.ok) {
        const data: UserWithOverrides = await res.json();
        setUserOverrideData(data);
        const d: Record<string, Partial<UserOverride>> = {};
        for (const ov of data.permOverrides) d[ov.moduleId] = { ...ov };
        setUserDraft(d);
      }
    } catch { showToast("err", "Error al cargar overrides"); }
  };

  const handleSaveUserOverrides = async () => {
    if (!selectedUserId) return;
    setSaving(true);
    try {
      const overrides = Object.entries(userDraft).map(([moduleId, ov]) => ({ moduleId, ...ov }));
      const res = await fetch(`/api/permissions/users/${selectedUserId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ overrides }),
      });
      if (res.ok) showToast("ok", "Excepciones guardadas");
      else showToast("err", "Error al guardar excepciones");
    } catch { showToast("err", "Error de red"); }
    setSaving(false);
  };

  // Solo actualiza el draft local — se persiste recién al presionar "Guardar"
  const setModuleActiveInDraft = (moduleId: string, isActive: boolean) => {
    setModuleActiveDraft(prev => ({ ...prev, [moduleId]: isActive }));
  };

  const selectedRole = roles.find(r => r.id === selectedRoleId);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-7 h-7 animate-spin" style={{ color: "var(--muted-text)" }} />
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in">

      {/* Toast */}
      {toast && (
        <div className={`fixed bottom-6 right-6 z-[200] flex items-center gap-2 px-4 py-3 rounded-xl shadow-xl text-sm font-medium animate-in slide-in-from-bottom-4 ${toast.type === "ok" ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30" : "bg-red-500/20 text-red-300 border border-red-500/30"}`}>
          {toast.type === "ok" ? <ShieldCheck className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
          {toast.msg}
        </div>
      )}

      {/* Modal de éxito al guardar */}
      {successModal && (
        <div className="fixed inset-0 z-[300] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-300"
          onClick={() => setSuccessModal(false)}>
          <div onClick={e => e.stopPropagation()}
            className="rounded-2xl p-6 max-w-sm w-full text-center space-y-3 animate-in zoom-in-95 duration-200"
            style={{ background: "var(--card-bg)", border: "1px solid var(--card-border)" }}>
            <CheckCircle className="w-12 h-12 mx-auto text-emerald-400" />
            <h3 className="text-lg font-semibold" style={{ color: "var(--heading-text)" }}>Modificación exitosa</h3>
            <p className="text-sm" style={{ color: "var(--muted-text)" }}>Los permisos y el estado de los módulos se guardaron correctamente.</p>
            <button onClick={() => setSuccessModal(false)}
              className="px-5 py-2 rounded-xl bg-corporate-blue hover:bg-corporate-blueDark text-white font-medium text-sm transition-all">
              Aceptar
            </button>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-xl font-semibold flex items-center gap-2" style={{ color: "var(--heading-text)" }}>
            <ShieldCheck className="w-6 h-6 text-corporate-blue" /> Gestión de Permisos
          </h2>
          <p className="text-sm mt-0.5" style={{ color: "var(--muted-text)" }}>
            Define qué puede hacer cada rol en cada módulo del sistema.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={load} className="p-2 rounded-lg transition-all" style={{ border: "1px solid var(--card-border)", color: "var(--muted-text)" }}>
            <RefreshCw className="w-4 h-4" />
          </button>
          {needsSeed && (
            <button onClick={handleSeedDefaults} disabled={seeding}
              className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium bg-amber-500/10 text-amber-300 border border-amber-500/30 hover:bg-amber-500/15 transition-all disabled:opacity-50">
              {seeding ? <Loader2 className="w-4 h-4 animate-spin" /> : <Info className="w-4 h-4" />}
              Inicializar permisos por defecto
            </button>
          )}
        </div>
      </div>

      {/* ── SECCIÓN 1: Permisos por Rol ── */}
      <div className="rounded-2xl overflow-hidden" style={{ background: "var(--card-bg)", border: "1px solid var(--card-border)" }}>

        {/* Selector de roles */}
        <div className="px-5 py-4 flex flex-wrap items-center gap-2" style={{ borderBottom: "1px solid var(--card-border)", background: "var(--table-header-bg)" }}>
          <span className="text-xs font-semibold uppercase tracking-wider mr-2" style={{ color: "var(--muted-text)" }}>Rol:</span>
          {roles.map(role => (
            <button key={role.id} onClick={() => setSelectedRoleId(role.id)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${selectedRoleId === role.id ? "text-white" : ""}`}
              style={selectedRoleId === role.id
                ? { background: role.color || "#004de6", color: "#fff" }
                : { background: "var(--badge-bg)", color: "var(--muted-text)", border: "1px solid var(--card-border)" }
              }
            >
              <span className="w-2 h-2 rounded-full" style={{ background: role.color || "#94a3b8" }} />
              {role.label}
              {!role.isSystem && selectedRoleId === role.id && (
                <button onClick={e => { e.stopPropagation(); handleDeleteRole(role.id); }}
                  className="ml-1 opacity-70 hover:opacity-100"><X className="w-3 h-3" /></button>
              )}
            </button>
          ))}
          <button onClick={() => setShowNewRole(v => !v)}
            className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium transition-all"
            style={{ background: "var(--badge-bg)", color: "var(--muted-text)", border: "1px solid var(--card-border)" }}>
            <Plus className="w-3.5 h-3.5" /> Nuevo rol
          </button>
        </div>

        {/* Form nuevo rol */}
        {showNewRole && (
          <div className="px-5 py-4 flex flex-wrap items-end gap-3" style={{ borderBottom: "1px solid var(--card-border)", background: "var(--badge-bg)" }}>
            <div>
              <label className="text-xs font-medium mb-1 block" style={{ color: "var(--muted-text)" }}>Clave interna *</label>
              <input value={newRoleName} onChange={e => setNewRoleName(e.target.value)} placeholder="ej: supervisor"
                className="rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-corporate-blue"
                style={{ background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)", width: 160 }} />
            </div>
            <div>
              <label className="text-xs font-medium mb-1 block" style={{ color: "var(--muted-text)" }}>Nombre visible *</label>
              <input value={newRoleLabel} onChange={e => setNewRoleLabel(e.target.value)} placeholder="ej: Supervisor"
                className="rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-corporate-blue"
                style={{ background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)", width: 160 }} />
            </div>
            <div>
              <label className="text-xs font-medium mb-1 block" style={{ color: "var(--muted-text)" }}>Color</label>
              <input type="color" value={newRoleColor} onChange={e => setNewRoleColor(e.target.value)}
                className="h-9 w-16 rounded-lg cursor-pointer"
                style={{ border: "1px solid var(--card-border)", background: "var(--input-bg)" }} />
            </div>
            <button onClick={handleCreateRole} disabled={!newRoleName.trim() || !newRoleLabel.trim()}
              className="px-4 py-2 rounded-lg text-sm font-medium bg-corporate-blue text-white hover:bg-corporate-blueDark transition-all disabled:opacity-50">
              Crear rol
            </button>
            <button onClick={() => setShowNewRole(false)} className="px-3 py-2 rounded-lg text-sm transition-all" style={{ color: "var(--muted-text)" }}>
              Cancelar
            </button>
          </div>
        )}

        {/* Matriz de permisos */}
        {selectedRole && (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left" style={{ borderCollapse: "collapse", minWidth: 700 }}>
                <thead>
                  <tr style={{ background: "var(--table-header-bg)", borderBottom: "1px solid var(--card-border)" }}>
                    <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--muted-text)", minWidth: 200 }}>Módulo</th>
                    {ACTIONS.map(a => (
                      <th key={a.key} className="px-2 py-3 text-center text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--muted-text)", minWidth: 72 }}>
                        <span className="flex items-center justify-center gap-1">{a.icon} {a.short}</span>
                      </th>
                    ))}
                    <th className="px-2 py-3 text-center text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--muted-text)", minWidth: 90 }}>Solo propios</th>
                    <th className="px-2 py-3 text-center text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--muted-text)", minWidth: 90 }}>Solo equipo</th>
                    <th className="px-2 py-3 text-center text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--muted-text)", minWidth: 80 }}>Todo / Nada</th>
                    <th className="px-2 py-3 text-center text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--muted-text)", minWidth: 70 }}>Activo</th>
                  </tr>
                </thead>
                <tbody>
                  {modules.map((mod, idx) => {
                    const p = draft[mod.id];
                    if (!p) return null;
                    const allOn = ACTIONS.every(a => p[a.key]);
                    const activeDraftValue = moduleActiveDraft[mod.id] ?? mod.isActive;
                    const moduleOff = !activeDraftValue;
                    return (
                      <tr key={mod.id}
                        style={{ borderBottom: "1px solid var(--card-border)", background: idx % 2 === 0 ? "transparent" : "var(--table-header-bg)", opacity: moduleOff ? 0.45 : 1 }}>
                        <td className="px-4 py-3">
                          <div>
                            <p className="text-sm font-medium" style={{ color: "var(--heading-text)" }}>{mod.label}</p>
                            {mod.description && <p className="text-xs mt-0.5" style={{ color: "var(--muted-text)" }}>{mod.description}</p>}
                          </div>
                        </td>
                        {ACTIONS.map(a => (
                          <td key={a.key} className="px-2 py-3 text-center">
                            <Toggle value={!moduleOff && !!p[a.key]} onChange={v => toggleAction(mod.id, a.key, v)} disabled={moduleOff} />
                          </td>
                        ))}
                        <td className="px-2 py-3 text-center">
                          <Toggle value={!moduleOff && !!p.ownOnly} onChange={v => toggleOwnOnly(mod.id, v)} disabled={moduleOff} />
                        </td>
                        <td className="px-2 py-3 text-center">
                          <Toggle value={!moduleOff && !!p.teamOnly} onChange={v => toggleTeamOnly(mod.id, v)} disabled={moduleOff} />
                        </td>
                        <td className="px-2 py-3 text-center">
                          <Toggle value={!moduleOff && allOn} onChange={() => toggleRowAll(mod.id, !allOn)} disabled={moduleOff} />
                        </td>
                        <td className="px-2 py-3 text-center">
                          <span title={mod.key === "configuracion" ? "Configuración no puede desactivarse" : undefined}>
                            <Toggle
                              value={activeDraftValue}
                              onChange={v => setModuleActiveInDraft(mod.id, v)}
                              disabled={saving || mod.key === "configuracion"}
                            />
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Footer guardar + nuevo módulo */}
            <div className="px-5 py-4 flex flex-wrap items-center justify-between gap-3" style={{ borderTop: "1px solid var(--card-border)" }}>
              <button onClick={() => setShowNewModule(v => !v)}
                className="flex items-center gap-1.5 text-sm font-medium transition-all"
                style={{ color: "var(--muted-text)" }}>
                <Plus className="w-4 h-4" /> Agregar módulo futuro
              </button>
              <button onClick={handleSaveRole} disabled={saving}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-corporate-blue hover:bg-corporate-blueDark text-white font-medium text-sm transition-all disabled:opacity-50">
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                Guardar permisos de «{selectedRole.label}»
              </button>
            </div>
          </>
        )}
      </div>

      {/* Form nuevo módulo */}
      {showNewModule && (
        <div className="rounded-2xl p-5 space-y-4" style={{ background: "var(--card-bg)", border: "1px solid var(--card-border)" }}>
          <h3 className="text-sm font-semibold flex items-center gap-2" style={{ color: "var(--heading-text)" }}>
            <Plus className="w-4 h-4 text-corporate-blue" /> Nuevo módulo del sistema
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="text-xs font-medium mb-1 block" style={{ color: "var(--muted-text)" }}>Clave interna *</label>
              <input value={newModKey} onChange={e => setNewModKey(e.target.value)} placeholder="ej: postventa_v2"
                className="w-full rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-corporate-blue"
                style={{ background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)" }} />
            </div>
            <div>
              <label className="text-xs font-medium mb-1 block" style={{ color: "var(--muted-text)" }}>Nombre visible *</label>
              <input value={newModLabel} onChange={e => setNewModLabel(e.target.value)} placeholder="ej: Postventa V2"
                className="w-full rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-corporate-blue"
                style={{ background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)" }} />
            </div>
            <div>
              <label className="text-xs font-medium mb-1 block" style={{ color: "var(--muted-text)" }}>Descripción</label>
              <input value={newModDesc} onChange={e => setNewModDesc(e.target.value)} placeholder="Descripción breve"
                className="w-full rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-corporate-blue"
                style={{ background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)" }} />
            </div>
          </div>
          <div className="flex gap-3">
            <button onClick={handleCreateModule} disabled={!newModKey.trim() || !newModLabel.trim()}
              className="px-4 py-2 rounded-lg text-sm font-medium bg-corporate-blue text-white hover:bg-corporate-blueDark transition-all disabled:opacity-50">
              Crear módulo
            </button>
            <button onClick={() => setShowNewModule(false)} className="px-3 py-2 rounded-lg text-sm" style={{ color: "var(--muted-text)" }}>
              Cancelar
            </button>
          </div>
        </div>
      )}

      {/* ── SECCIÓN 2: Excepciones por Usuario ── */}
      <div className="rounded-2xl overflow-hidden" style={{ background: "var(--card-bg)", border: "1px solid var(--card-border)" }}>
        <div className="px-5 py-4" style={{ borderBottom: "1px solid var(--card-border)", background: "var(--table-header-bg)" }}>
          <h3 className="font-semibold text-sm flex items-center gap-2" style={{ color: "var(--heading-text)" }}>
            <UserCog className="w-4 h-4 text-corporate-orange" /> Excepciones por Usuario Individual
          </h3>
          <p className="text-xs mt-0.5" style={{ color: "var(--muted-text)" }}>
            Sobreescribe permisos de un usuario específico, independientemente de su rol.
          </p>
        </div>
        <div className="p-5 space-y-4">
          <div className="flex items-center gap-3 flex-wrap">
            <label className="text-xs font-medium" style={{ color: "var(--muted-text)" }}>Seleccionar usuario:</label>
            <select value={selectedUserId} onChange={e => { setSelectedUserId(e.target.value); loadUserOverrides(e.target.value); }}
              className="rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-corporate-blue"
              style={{ background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)", minWidth: 220 }}>
              <option value="">— Elegir usuario —</option>
              {users.map(u => (
                <option key={u.id} value={u.id}>{u.name} ({u.role})</option>
              ))}
            </select>
          </div>

          {selectedUserId && userOverrideData && (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left" style={{ borderCollapse: "collapse", minWidth: 700 }}>
                  <thead>
                    <tr style={{ background: "var(--table-header-bg)", borderBottom: "1px solid var(--card-border)" }}>
                      <th className="px-4 py-2 text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--muted-text)", minWidth: 200 }}>Módulo</th>
                      {ACTIONS.map(a => (
                        <th key={a.key} className="px-2 py-2 text-center text-xs font-semibold uppercase" style={{ color: "var(--muted-text)", minWidth: 72 }}>
                          <span className="flex items-center justify-center gap-1">{a.icon} {a.short}</span>
                        </th>
                      ))}
                      <th className="px-2 py-2 text-center text-xs font-semibold uppercase" style={{ color: "var(--muted-text)", minWidth: 90 }}>Solo propios</th>
                      <th className="px-2 py-2 text-center text-xs font-semibold uppercase" style={{ color: "var(--muted-text)", minWidth: 90 }}>Solo equipo</th>
                      <th className="px-2 py-2 text-center text-xs font-semibold uppercase" style={{ color: "var(--muted-text)", minWidth: 80 }}>Limpiar</th>
                    </tr>
                  </thead>
                  <tbody>
                    {modules.map((mod, idx) => {
                      const ov = userDraft[mod.id];
                      const hasOverride = !!ov && !ov.clear;
                      // Get role defaults for display
                      const rolePerms = roles.find(r => r.name === userOverrideData.role)?.permissions.find(p => p.module.key === mod.key);
                      return (
                        <tr key={mod.id} style={{ borderBottom: "1px solid var(--card-border)", background: idx % 2 === 0 ? "transparent" : "var(--table-header-bg)", opacity: hasOverride ? 1 : 0.7 }}>
                          <td className="px-4 py-2.5">
                            <p className="text-sm font-medium" style={{ color: "var(--heading-text)" }}>{mod.label}</p>
                            {hasOverride && <span className="text-[10px] font-bold text-amber-400">EXCEPCIÓN ACTIVA</span>}
                          </td>
                          {ACTIONS.map(a => {
                            const ovKey = a.key as ActionKey;
                            const currentVal = hasOverride && ov[ovKey] !== undefined && ov[ovKey] !== null
                              ? ov[ovKey] as boolean
                              : !!(rolePerms as any)?.[a.key];
                            const isOverridden = hasOverride && ov[ovKey] !== undefined && ov[ovKey] !== null;
                            return (
                              <td key={a.key} className="px-2 py-2.5 text-center">
                                <Toggle
                                  value={currentVal}
                                  onChange={v => {
                                    setUserDraft(prev => ({
                                      ...prev,
                                      [mod.id]: { ...(prev[mod.id] || {}), [a.key]: v, clear: false },
                                    }));
                                  }}
                                />
                                {isOverridden && <div className="w-1 h-1 rounded-full bg-amber-400 mx-auto mt-0.5" />}
                              </td>
                            );
                          })}
                          <td className="px-2 py-2.5 text-center">
                            <Toggle
                              value={hasOverride && ov.ownOnly !== undefined && ov.ownOnly !== null ? ov.ownOnly as boolean : !!rolePerms?.ownOnly}
                              onChange={v => setUserDraft(prev => ({ ...prev, [mod.id]: { ...(prev[mod.id] || {}), ownOnly: v, clear: false } }))}
                            />
                          </td>
                          <td className="px-2 py-2.5 text-center">
                            <Toggle
                              value={hasOverride && ov.teamOnly !== undefined && ov.teamOnly !== null ? ov.teamOnly as boolean : !!rolePerms?.teamOnly}
                              onChange={v => setUserDraft(prev => ({ ...prev, [mod.id]: { ...(prev[mod.id] || {}), teamOnly: v, clear: false } }))}
                            />
                          </td>
                          <td className="px-2 py-2.5 text-center">
                            {hasOverride && (
                              <button onClick={() => setUserDraft(prev => ({ ...prev, [mod.id]: { clear: true } }))}
                                className="p-1 rounded hover:bg-red-500/10 transition-colors" title="Eliminar excepción — usar permisos del rol">
                                <X className="w-3.5 h-3.5 text-red-400" />
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div className="flex justify-end pt-2">
                <button onClick={handleSaveUserOverrides} disabled={saving}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-corporate-blue hover:bg-corporate-blueDark text-white font-medium text-sm transition-all disabled:opacity-50">
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  Guardar excepciones de «{userOverrideData.name}»
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
