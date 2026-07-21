/**
 * tramitesCalculator.ts
 * Utilidades para calcular los gastos de trámites en la compra de vehículos nuevos en Chile.
 * Implementa: Impuesto Verde (Ley 20.780) y Permiso de Circulación para vehículos nuevos.
 */

// ─── Constantes UTM (actualizar mensualmente) ──────────────────────────────
// UTM base para permiso de circulación: 70.588
// UTM del mes actual: base para impuesto verde.
export const UTM_ENERO_2026 = 69_889;   // UTM enero 2026 para autos pasajeros
export const UTM_MAYO_2026 = 70_588;    // UTM mayo 2026 para vehículos comerciales
export const UTM_BASE_PERMISO = UTM_ENERO_2026; // Base estandarizada según valores vigentes
export const UTM_MES_ACTUAL = 71_506;   // UTM junio 2026 — actualizar mensualmente (fuente: sii.cl/valores_y_fechas/utm)

// ─── Costos fijos por defecto (editables en el modal) ─────────────────────
export const DEFAULT_INSCRIPCION = 89_560;
export const DEFAULT_SOAP_AUTO = 8_790;          // Auto / SUV / Eléctrico / Híbrido
export const DEFAULT_SOAP_CAMIONETA = 13_890;    // Camioneta / Pick-Up
export const DEFAULT_SOAP_FURGON = 15_180;       // Furgón / Van de carga / Comercial
export const DEFAULT_CONTRATO_TAG = 15_000;
export const DEFAULT_TRAMITES = 50_000;          // Gastos administrativos concesionario

// ─── Tipos ─────────────────────────────────────────────────────────────────
export interface ImpuestoVerdeParams {
  rendimientoUrbano: number;  // km/L obtenido del código CIT
  emisionesNox: number;       // g/km obtenido del código CIT
  valorFacturaNeto: number;   // CLP neto (sin IVA) — base del cálculo
  utmMesActual: number;       // Valor UTM del mes de pago/emisión
  tipoVehiculo: string;       // Para detectar exenciones (eléctrico / comercial carga)
  cargaUtilKg?: number;       // Carga útil en kg (vehículos de carga)
}

export interface PermisoCirculacionParams {
  valorFacturaNeto: number;   // CLP neto (sin IVA)
  utmBase: number;            // Valor UTM base para el cálculo
  mesFactura: number;         // Mes de compra: 1=enero … 12=diciembre
  tipoVehiculo: string;       // Para exención eléctricos/PHEV (Ley 21.505)
}

// ─── Helpers internos ──────────────────────────────────────────────────────
function tipoEsElectrico(tipo: string): boolean {
  const t = tipo.toLowerCase();
  return (
    t.includes("eléctrico") ||
    t.includes("electrico") ||
    t === "ev" ||
    t.includes(" ev") ||
    t.includes("bev")
  );
}

function tipoEsPHEV(tipo: string): boolean {
  const t = tipo.toLowerCase();
  return (
    t.includes("phev") ||
    t.includes("híbrido enchufable") ||
    t.includes("hibrido enchufable") ||
    t.includes("plug-in")
  );
}

function tipoEsFurgon(tipo: string): boolean {
  const t = tipo.toLowerCase();
  return (
    t.includes("furgon") ||
    t.includes("furgón") ||
    t.includes("van de carga") ||
    t.includes("minibus") ||
    t.includes("minibús")
  );
}

function tipoEsCamioneta(tipo: string): boolean {
  const t = tipo.toLowerCase();
  return (
    t.includes("camioneta") ||
    t.includes("pick-up") ||
    t.includes("pickup") ||
    t.includes("comercial")
  );
}

export function tipoEsVehiculoComercial(tipo: string): boolean {
  return tipoEsFurgon(tipo) || tipoEsCamioneta(tipo);
}

// ─── Impuesto Verde — Ley 20.780 ──────────────────────────────────────────
/**
 * Calcula el Impuesto Verde en CLP.
 * Fórmula: [(35 / rendimiento_urbano) + (120 × emisiones_NOx)] × (valor_neto × 0.00000006) × UTM
 *
 * Exentos:
 *   - Vehículos 100% eléctricos
 *   - Furgones / vans de carga (uso comercial, no "uso particular" según SII)
 *   - Vehículos con carga útil > 2.000 kg
 */
export function calcularImpuestoVerde(params: ImpuestoVerdeParams): number {
  const { rendimientoUrbano, emisionesNox, valorFacturaNeto, utmMesActual, tipoVehiculo, cargaUtilKg = 0 } = params;

  if (tipoEsElectrico(tipoVehiculo)) return 0;
  if (tipoEsFurgon(tipoVehiculo)) return 0;   // Furgones: uso comercial, exentos según SII
  if (cargaUtilKg > 2000) return 0;
  if (!rendimientoUrbano || !emisionesNox || !valorFacturaNeto) return 0;

  const impuestoEnUTM =
    ((35 / rendimientoUrbano) + (120 * emisionesNox)) *
    (valorFacturaNeto * 0.00000006);

  return Math.max(0, Math.round(impuestoEnUTM * utmMesActual));
}

// ─── Permiso de Circulación — Vehículo Nuevo ──────────────────────────────
/**
 * Calcula el Permiso de Circulación para vehículo nuevo (prorrateado por meses).
 *
 * Tabla progresiva (base: UTM de enero del año en curso):
 *   Tramo 1:  0 – 60 UTM   → 1%
 *   Tramo 2: 60 – 120 UTM  → 2% sobre excedente
 *   Tramo 3: 120 – 250 UTM → 3% sobre excedente
 *   Tramo 4: 250 – 400 UTM → 4% sobre excedente
 *   Tramo 5: > 400 UTM     → 4.5% sobre excedente
 *
 * Prorrateo mensual (Ley 3.063 Rentas Municipales): "meses que le reste al ejercicio".
 * Para compra el 25/06 → 7 meses restantes (jun, jul, ago, sep, oct, nov, dic).
 * Mínimo legal: 0.5 UTM
 *
 * Exención Ley 21.505: Eléctricos y PHEV pagan $0 los primeros 2 años.
 */
export function calcularPermisoCirculacionNuevo(params: PermisoCirculacionParams): number {
  const { valorFacturaNeto, utmBase, mesFactura, tipoVehiculo } = params;

  // Exención Ley 21.505 (eléctricos y PHEV)
  if (tipoEsElectrico(tipoVehiculo) || tipoEsPHEV(tipoVehiculo)) return 0;

  if (!valorFacturaNeto || !utmBase) return 0;

  const valorEnUTM = valorFacturaNeto / utmBase;
  let permisoAnualCLP = 0;

  // Tramo 1: 0 a 60 UTM — 1%
  const t1 = Math.min(valorEnUTM, 60);
  permisoAnualCLP += t1 * utmBase * 0.01;

  // Tramo 2: 60 a 120 UTM — 2% sobre excedente
  if (valorEnUTM > 60) {
    const t2 = Math.min(valorEnUTM - 60, 60);
    permisoAnualCLP += t2 * utmBase * 0.02;
  }

  // Tramo 3: 120 a 250 UTM — 3% sobre excedente
  if (valorEnUTM > 120) {
    const t3 = Math.min(valorEnUTM - 120, 130);
    permisoAnualCLP += t3 * utmBase * 0.03;
  }

  // Tramo 4: 250 a 400 UTM — 4% sobre excedente
  if (valorEnUTM > 250) {
    const t4 = Math.min(valorEnUTM - 250, 150);
    permisoAnualCLP += t4 * utmBase * 0.04;
  }

  // Tramo 5: más de 400 UTM — 4.5% sobre excedente
  if (valorEnUTM > 400) {
    const t5 = valorEnUTM - 400;
    permisoAnualCLP += t5 * utmBase * 0.045;
  }

  // Prorrateo mensual: mes de compra cuenta como mes completo (Ley 3.063).
  // Ej: junio (mes 6) → 13 - 6 = 7 meses (jun, jul, ago, sep, oct, nov, dic).
  const mesesRestantes = Math.max(1, 13 - mesFactura);
  const permisoProrrateado = (permisoAnualCLP / 12) * mesesRestantes;

  // Mínimo legal: 0.5 UTM
  const minimoLegal = 0.5 * utmBase;

  return Math.round(Math.max(permisoProrrateado, minimoLegal));
}

// ─── SOAP por defecto según tipo de vehículo ──────────────────────────────
export function defaultSoapPorTipo(tipoVehiculo: string): number {
  if (tipoEsFurgon(tipoVehiculo)) return DEFAULT_SOAP_FURGON;
  if (tipoEsCamioneta(tipoVehiculo)) return DEFAULT_SOAP_CAMIONETA;
  return DEFAULT_SOAP_AUTO;
}

// ─── Formateador CLP ──────────────────────────────────────────────────────
export function fmtCLP(n: number): string {
  return new Intl.NumberFormat("es-CL", {
    style: "currency",
    currency: "CLP",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Math.round(n));
}
