/**
 * Helpers de lectura para el shape nuevo de QuoteProject (con quotes anidadas).
 * Centraliza la extracción de folio/quote para evitar repetir el patrón
 * `project.quotes?.find(q => q.kind === "...")` en todos los componentes.
 */

export type QuoteKind = "PRELIMINAR" | "FINAL";

export interface QuoteLike {
  id?: string;
  folio: string;
  kind: QuoteKind | string;
  status?: string;
  amount?: number;
  vehicleCount?: number;
  lockedAt?: string | Date | null;
}

export interface QuoteProjectLike {
  id?: string;
  name?: string;
  stage?: string;
  quotes?: QuoteLike[] | null;
}

export function getPreliminar<T extends QuoteLike>(project?: { quotes?: T[] | null } | null): T | undefined {
  return project?.quotes?.find((q) => q.kind === "PRELIMINAR");
}

export function getFinal<T extends QuoteLike>(project?: { quotes?: T[] | null } | null): T | undefined {
  return project?.quotes?.find((q) => q.kind === "FINAL");
}

/** Folio principal del proyecto: la preliminar (siempre existe). */
export function projectFolio(project?: QuoteProjectLike | null): string {
  return getPreliminar(project)?.folio ?? "";
}

/** Folio "vivo" — final si existe, si no la preliminar. */
export function activeFolio(project?: QuoteProjectLike | null): string {
  return getFinal(project)?.folio ?? getPreliminar(project)?.folio ?? "";
}

export const STAGE_LABELS: Record<string, string> = {
  vigente: "Vigente",
  compra_real: "Compra real",
  rechazada: "Rechazada",
  vencida: "Vencida",
};

/** Mapea status de una Quote individual a etiqueta legible. */
export const QUOTE_STATUS_LABELS: Record<string, string> = {
  vigente: "Vigente",
  compra_real: "Compra real",
  rechazada: "Rechazada",
  vencida: "Vencida",
};
