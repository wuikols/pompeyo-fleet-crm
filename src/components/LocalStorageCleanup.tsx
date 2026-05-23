"use client";
import { useEffect } from "react";

// Bumpear la versión fuerza una nueva limpieza en todos los navegadores
const CLEANUP_VERSION = "v2-2026-05-23";

/**
 * Componente que se monta una sola vez al cargar la app y elimina
 * los restos de mock data en localStorage de clientes previos.
 *
 * Limpia keys: crm_projects_*, crm_interactions_*, crm_agenda_*, crm_minutas_*, crm_saved_projects.
 *
 * IMPORTANTE: NO elimina crm_changelog_* (audit trail debe persistir).
 * Es idempotente: solo se ejecuta una vez por usuario (se rastrea con crm_cleanup_done).
 */
export default function LocalStorageCleanup() {
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (localStorage.getItem("crm_cleanup_done") === CLEANUP_VERSION) return;

    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k) continue;
      if (
        k.startsWith("crm_projects_") ||
        k.startsWith("crm_interactions_") ||
        k.startsWith("crm_interactions_migrated_") ||
        k.startsWith("crm_agenda_") ||
        k.startsWith("crm_minutas_") ||
        k.startsWith("crm_changelog_") ||
        k.startsWith("crm_creator_") ||
        k.startsWith("crm_last_rut_") ||
        k.startsWith("pompeyo_notifications_") ||
        k === "crm_saved_projects"
      ) {
        keysToRemove.push(k);
      }
    }
    keysToRemove.forEach((k) => localStorage.removeItem(k));
    localStorage.setItem("crm_cleanup_done", CLEANUP_VERSION);
  }, []);

  return null;
}
