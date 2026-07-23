"use client";

import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { useAuth } from "@/context/AuthContext";
import type { PermissionsMap, Action } from "@/lib/permissions";

interface PermissionsContextType {
  permissions: PermissionsMap;
  isLoading: boolean;
  can: (module: string, action: Action) => boolean;
  ownOnly: (module: string) => boolean;
  teamOnly: (module: string) => boolean;
  refresh: () => void;
}

const PermissionsContext = createContext<PermissionsContextType>({
  permissions: {},
  isLoading: true,
  can: () => false,
  ownOnly: () => true,
  teamOnly: () => false,
  refresh: () => {},
});

export function PermissionsProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [permissions, setPermissions] = useState<PermissionsMap>({});
  const [isLoading, setIsLoading] = useState(true);

  const fetchPermissions = useCallback(async () => {
    if (!user?.id) { setPermissions({}); setIsLoading(false); return; }
    try {
      const res = await fetch(`/api/me/permissions?userId=${user.id}`);
      if (res.ok) {
        const data = await res.json();
        setPermissions(data);
      }
    } catch { /* silently fail — app still works */ }
    setIsLoading(false);
  }, [user?.id]);

  useEffect(() => { fetchPermissions(); }, [fetchPermissions]);

  // Administrador always gets full access regardless of DB state
  const isAdmin = user?.role === "Administrador";

  const can = useCallback((module: string, action: Action): boolean => {
    // Módulo desactivado = ausente del mapa (getEffectivePermissions ya
    // filtra isActive:true) — se oculta para TODOS, admin incluido.
    // Configuración es la única excepción: no usa este sistema (ver Sidebar.tsx).
    const mod = permissions[module];
    if (!mod) return false;
    if (isAdmin) return true;
    
    const map: Record<Action, boolean> = {
      view:    mod.canView,
      create:  mod.canCreate,
      edit:    mod.canEdit,
      delete:  mod.canDelete,
      export:  mod.canExport,
      approve: mod.canApprove,
    };
    return map[action] ?? false;
  }, [isAdmin, permissions]);

  const ownOnly = useCallback((module: string): boolean => {
    if (isAdmin) return false;
    return permissions[module]?.ownOnly ?? true;
  }, [isAdmin, permissions]);

  const teamOnly = useCallback((module: string): boolean => {
    if (isAdmin) return false;
    return permissions[module]?.teamOnly ?? false;
  }, [isAdmin, permissions]);

  return (
    <PermissionsContext.Provider value={{ permissions, isLoading, can, ownOnly, teamOnly, refresh: fetchPermissions }}>
      {children}
    </PermissionsContext.Provider>
  );
}

export function usePermissions() {
  return useContext(PermissionsContext);
}
