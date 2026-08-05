// Tipos de actividad compartidos entre servidor (disparadores automáticos) y
// cliente (selects de los distintos modales de "Nueva interacción").
//
// IMPORTANTE: solo los tipos en CONTACT_ACTIVITY_TYPES cuentan como contacto
// efectivo y disparan el avance automático PROSPECTO → REUNION_REALIZADA
// ("Clientes Contactados"). Los tipos en NON_CONTACT_ACTIVITY_TYPES quedan
// en el historial del cliente pero NO mueven la etapa — son intentos sin
// respuesta, no contactabilidad real.

export const CONTACT_ACTIVITY_TYPES = [
  "Reunión", "Llamada", "Cita en Sucursal",
  "Reunión Terreno", "Reunión Sucursal", "Reunión OnLine", "Llamada, WP, Mail",
];

export const NON_CONTACT_ACTIVITY_TYPES = [
  "Llamada sin respuesta", "WhatsApp no respondido", "Correo sin respuesta", "Intento de contacto sin éxito",
];

// Tipos que solo aparecen como "medio de contacto" en el modal de Interacciones
// (no están en CONTACT_ACTIVITY_TYPES porque enviar un correo/WhatsApp no confirma
// que el cliente realmente lo vio o respondió).
export const OTHER_CONTACT_MEDIUM_TYPES = ["Correo", "WhatsApp"];

// Tipos generados por el sistema (no elegibles directamente en un formulario) o de
// uso libre ("Otro"), que igual pueden aparecer en el historial de un cliente.
export const SYSTEM_OR_GENERIC_ACTIVITY_TYPES = ["Nota", "Minuta", "Otro"];

// Catálogo completo — unifica los 3 orígenes (Interacciones, Agenda, Negocios) para que
// filtros e íconos cubran TODO tipo real que puede terminar en el historial de un cliente.
// No implica que las 3 pantallas deban ofrecer las mismas opciones al crear: cada una sigue
// eligiendo su propio subconjunto relevante, esto solo evita que listas de "solo lectura"
// (filtros, íconos) queden desactualizadas respecto a lo que realmente se puede guardar.
export const ALL_ACTIVITY_TYPES = [
  ...CONTACT_ACTIVITY_TYPES,
  ...OTHER_CONTACT_MEDIUM_TYPES,
  ...NON_CONTACT_ACTIVITY_TYPES,
  ...SYSTEM_OR_GENERIC_ACTIVITY_TYPES,
];
