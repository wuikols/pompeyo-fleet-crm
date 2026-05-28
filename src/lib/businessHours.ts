/**
 * Determina si la IA debe responder automáticamente según horario laboral chileno.
 * Horario humano:
 *   Lunes–Jueves: 09:00–18:30
 *   Viernes:      09:00–18:00
 *   Sábado, Domingo: IA siempre
 */
export function shouldIaRespond(now: Date = new Date()): boolean {
  // Chile = UTC-3 (sin DST desde 2015) — en producción usar date-fns-tz si se requiere DST
  const chileOffset = -3 * 60; // minutos
  const utcMs = now.getTime() + now.getTimezoneOffset() * 60_000;
  const chileDate = new Date(utcMs + chileOffset * 60_000);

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
