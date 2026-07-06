// Fecha real de vencimiento de una cotización: usa `validUntil` si está seteado
// (fecha puesta a mano), si no, el mismo criterio que ya usaba la tabla del módulo
// Cotizaciones — vence al primer día del mes siguiente a su creación.
export function computeQuoteExpiryDate(dateISO: Date, validUntil: Date | null | undefined): Date {
  if (validUntil) return validUntil;
  return new Date(dateISO.getFullYear(), dateISO.getMonth() + 1, 1);
}
