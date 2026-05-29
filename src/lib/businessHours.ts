/**
 * Determina si la IA debe responder automáticamente según horario laboral chileno.
 * Horario humano:
 *   Lunes–Jueves: 09:00–18:30
 *   Viernes:      09:00–18:00
 *   Sábado, Domingo: IA siempre
 *   Festivos (ver CHILE_HOLIDAYS): IA todo el día
 */

/**
 * Festivos chilenos (formato "YYYY-MM-DD"). Editable: agrega/quita fechas según el año.
 * En cualquiera de estos días la IA atiende el 100% del día.
 */
export const CHILE_HOLIDAYS: string[] = [
  // 2026
  "2026-01-01", // Año Nuevo
  "2026-04-03", // Viernes Santo
  "2026-04-04", // Sábado Santo
  "2026-05-01", // Día del Trabajo
  "2026-05-21", // Día de las Glorias Navales
  "2026-06-20", // Día Nacional de los Pueblos Indígenas
  "2026-06-29", // San Pedro y San Pablo
  "2026-07-16", // Virgen del Carmen
  "2026-08-15", // Asunción de la Virgen
  "2026-09-18", // Independencia Nacional
  "2026-09-19", // Glorias del Ejército
  "2026-10-12", // Encuentro de Dos Mundos
  "2026-10-31", // Iglesias Evangélicas y Protestantes
  "2026-11-01", // Día de Todos los Santos
  "2026-12-08", // Inmaculada Concepción
  "2026-12-25", // Navidad
];

/** Devuelve "YYYY-MM-DD" de una fecha en hora chilena */
function chileISODate(chileDate: Date): string {
  const y = chileDate.getFullYear();
  const m = String(chileDate.getMonth() + 1).padStart(2, "0");
  const d = String(chileDate.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function shouldIaRespond(now: Date = new Date()): boolean {
  // Chile = UTC-3 (sin DST desde 2015) — en producción usar date-fns-tz si se requiere DST
  const chileOffset = -3 * 60; // minutos
  const utcMs = now.getTime() + now.getTimezoneOffset() * 60_000;
  const chileDate = new Date(utcMs + chileOffset * 60_000);

  // Festivos → IA todo el día
  if (CHILE_HOLIDAYS.includes(chileISODate(chileDate))) return true;

  const day     = chileDate.getDay();   // 0=Dom, 1=Lun, …, 5=Vie, 6=Sáb
  const hour    = chileDate.getHours();
  const minute  = chileDate.getMinutes();
  const hhmm    = hour * 60 + minute;  // minutos desde medianoche

  // Fines de semana → IA siempre
  if (day === 0 || day === 6) return true;

  const start = 9 * 60;             // 09:00
  const endLV = day === 5 ? 18 * 60 : 18 * 60 + 30; // Vie: 18:00 / L-J: 18:30

  // Dentro del horario laboral → humano atiende (IA no responde)
  if (hhmm >= start && hhmm < endLV) return false;

  // Fuera del horario → IA responde
  return true;
}

/** Devuelve un texto legible del estado actual */
export function officeStatusText(): string {
  const ia = shouldIaRespond();
  return ia ? "Fuera de horario — IA activa" : "En horario — Equipo disponible";
}
