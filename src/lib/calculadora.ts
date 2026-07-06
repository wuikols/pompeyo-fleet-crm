// Lógica pura de cálculo de precios/bonos del cotizador (extraída de CalculadoraModal.tsx
// para poder reutilizarla desde el servidor: endpoint de Recotizar y recálculo automático
// al subir una lista de precios nueva). No depende de React ni de estado de componente.

export interface CalcConfig {
  tipoVenta: "retail" | "comercial";
  excepcionTopes: boolean;
  tramoB2b: "tramo1" | "tramo2" | "gc";
  tipoConcesionario: "prof" | "noprof";
  medioPago: "contado" | "credito_convencional" | "compra_inteligente";
  stateValues: {
    retail_bonoRedVal: number;
    retail_aporteStellantisVal: number;
    retail_aporteFiVal: number;
    retail_accesoriosVal: number;
    comercial_bonoRedVal: number;
    comercial_aporteStellantisVal: number;
    comercial_aporteFiVal: number;
    comercial_accesoriosVal: number;
  };
}

// Config por defecto para cotizaciones cuyos vehículos no tienen calcConfig guardado
// (cotizaciones creadas antes de que el cotizador persistiera la configuración).
export const DEFAULT_CALC_CONFIG_BASE: Omit<CalcConfig, "stateValues"> = {
  tipoVenta: "retail",
  excepcionTopes: false,
  tramoB2b: "tramo1",
  tipoConcesionario: "prof",
  medioPago: "contado",
};

// Forma mínima de una fila de VehiclePriceList que esta lógica necesita.
export interface PriceEntryLike {
  precioSinIva?: number | null;
  precioConIva?: number | null;
  version?: string | null;
  mediosPago?: any;
  b2bData?: any;
  [key: string]: any;
}

export function getTopeRed(
  priceEntry: PriceEntryLike | null | undefined,
  ventaType: "retail" | "comercial",
  tramoB2b: CalcConfig["tramoB2b"],
  tipoConcesionario: CalcConfig["tipoConcesionario"]
): number {
  if (ventaType === "retail") {
    const mr = priceEntry?.mediosPago?.margen_red;
    return typeof mr === "number" && mr > 0 ? mr * 100 : 2.5;
  }
  let b2bRedTope = 0;
  const tramoKey = tramoB2b === "tramo1" ? "t1" : tramoB2b === "tramo2" ? "t2" : "gc";
  const b2bProfKey = tipoConcesionario === "prof" ? `prof_${tramoKey}` : `noprof_${tramoKey}`;
  if (priceEntry?.b2bData) {
    const b2b = priceEntry.b2bData;
    if (b2b.red && b2b.red[b2bProfKey] !== undefined) {
      b2bRedTope = b2b.red[b2bProfKey] * 100;
    } else if (b2b.red && b2b.red[tramoKey] !== undefined) {
      b2bRedTope = b2b.red[tramoKey] * 100;
    }
  }
  return b2bRedTope;
}

// Genera los valores por defecto (bonos en $ neto) que la calculadora precarga para un
// precio de lista dado. Equivalente exacto a loadDefaults() en CalculadoraModal.tsx.
export function computeDefaultStateValues(
  priceEntry: PriceEntryLike | null | undefined,
  opts: {
    medioPago: CalcConfig["medioPago"];
    tramoB2b: CalcConfig["tramoB2b"];
    tipoConcesionario: CalcConfig["tipoConcesionario"];
    excepcionTopes: boolean;
  },
  appliedBonosFallback?: { bonoStellantis: number; bonoRed: number; bonoFi: number } | null,
  hasInitialConfig?: boolean
): CalcConfig["stateValues"] {
  const empty: CalcConfig["stateValues"] = {
    retail_bonoRedVal: 0,
    retail_aporteStellantisVal: 0,
    retail_aporteFiVal: 0,
    retail_accesoriosVal: 0,
    comercial_bonoRedVal: 0,
    comercial_aporteStellantisVal: 0,
    comercial_aporteFiVal: 0,
    comercial_accesoriosVal: 0,
  };
  if (!priceEntry) return empty;

  const { medioPago, tramoB2b, tipoConcesionario, excepcionTopes } = opts;
  const pNeto = priceEntry.precioSinIva || 0;
  const mpData = priceEntry.mediosPago?.[medioPago] || {
    aporte_stellantis_neto: 0,
    aporte_red_neto: 0,
    aporte_fi_neto: 0,
  };

  // --- RETAIL ---
  const retailStellantis = mpData.aporte_stellantis_neto || 0;
  const retailFi = mpData.aporte_fi_neto || 0;

  const mrRaw = priceEntry.mediosPago?.margen_red;
  const ver = (priceEntry.version ?? "").toLowerCase();
  const margenCompraPctLocal = typeof mrRaw === "number" && mrRaw > 0 ? mrRaw : ver.includes("b10") ? 0.09 : 0.1;
  const topesRedRetail = margenCompraPctLocal * 100;
  const redNeto = mpData.aporte_red_neto || 0;
  const defaultBonoRedPctRetail = pNeto > 0 ? (redNeto / pNeto) * 100 : topesRedRetail;
  const safePctRetail = excepcionTopes ? defaultBonoRedPctRetail : Math.min(defaultBonoRedPctRetail, topesRedRetail);
  const retailRed = Math.round(pNeto * (safePctRetail / 100));

  // --- COMERCIAL ---
  let b2bStellantis = 0;
  let b2bRedTope = 0;
  const tramoKey = tramoB2b === "tramo1" ? "t1" : tramoB2b === "tramo2" ? "t2" : "gc";
  const b2bProfKey = tipoConcesionario === "prof" ? `prof_${tramoKey}` : `noprof_${tramoKey}`;

  if (priceEntry.b2bData) {
    const b2b = priceEntry.b2bData;
    if (b2b.stellantis && b2b.stellantis[b2bProfKey] !== undefined) {
      b2bStellantis = Math.round(pNeto * b2b.stellantis[b2bProfKey]);
    } else if (b2b.stellantis && b2b.stellantis[tramoKey] !== undefined) {
      b2bStellantis = Math.round(pNeto * b2b.stellantis[tramoKey]);
    }
    if (b2b.red && b2b.red[b2bProfKey] !== undefined) {
      b2bRedTope = b2b.red[b2bProfKey] * 100;
    } else if (b2b.red && b2b.red[tramoKey] !== undefined) {
      b2bRedTope = b2b.red[tramoKey] * 100;
    }
  }

  const comercialStellantis = priceEntry.b2bData ? b2bStellantis : retailStellantis;
  const safePctComercial = excepcionTopes ? b2bRedTope : Math.min(b2bRedTope, b2bRedTope);
  const comercialRed = Math.round(pNeto * (safePctComercial / 100));

  const next: CalcConfig["stateValues"] = {
    retail_bonoRedVal: retailRed,
    retail_aporteStellantisVal: retailStellantis,
    retail_aporteFiVal: retailFi,
    retail_accesoriosVal: 0,
    comercial_bonoRedVal: comercialRed,
    comercial_aporteStellantisVal: comercialStellantis,
    comercial_aporteFiVal: retailFi,
    comercial_accesoriosVal: 0,
  };

  // Fallback para cotizaciones guardadas ANTES de la persistencia de config: si no hay
  // config guardada pero la línea ya tiene bonos aplicados, partir de esos.
  if (!hasInitialConfig && appliedBonosFallback && (appliedBonosFallback.bonoStellantis || appliedBonosFallback.bonoRed || appliedBonosFallback.bonoFi)) {
    next.retail_aporteStellantisVal = Math.round(appliedBonosFallback.bonoStellantis || 0);
    next.retail_bonoRedVal = Math.round(appliedBonosFallback.bonoRed || 0);
    next.retail_aporteFiVal = Math.round(appliedBonosFallback.bonoFi || 0);
    next.comercial_aporteStellantisVal = Math.round(appliedBonosFallback.bonoStellantis || 0);
    next.comercial_bonoRedVal = Math.round(appliedBonosFallback.bonoRed || 0);
    next.comercial_aporteFiVal = Math.round(appliedBonosFallback.bonoFi || 0);
  }

  return next;
}

// Dado un priceEntry + config completa (incluye stateValues), calcula precio final,
// bonos y descuento de la MEJOR opción (retail vs comercial) — equivalente exacto a
// handleApply() en CalculadoraModal.tsx.
export function computeBestPricing(
  priceEntry: PriceEntryLike | null | undefined,
  config: CalcConfig
): {
  precioUnitarioNet: number;
  precioLista: number;
  bonoStellantis: number;
  bonoRed: number;
  bonoFi: number;
  descuentoPct: number;
  bestIsRetail: boolean;
} {
  const precioListaNeto = priceEntry ? priceEntry.precioSinIva || 0 : 0;
  const { stateValues, excepcionTopes, tramoB2b, tipoConcesionario } = config;

  const retStellantis = stateValues.retail_aporteStellantisVal;
  const retRedRaw = stateValues.retail_bonoRedVal;
  const topeRetail = getTopeRed(priceEntry, "retail", tramoB2b, tipoConcesionario);
  const retRed =
    !excepcionTopes && precioListaNeto > 0
      ? Math.min(retRedRaw, Math.round(precioListaNeto * (topeRetail / 100)))
      : retRedRaw;
  const retFi = stateValues.retail_aporteFiVal;
  const retTotalDesc = Math.round(retStellantis) + retRed + Math.round(retFi);
  const retPrecioNeto = precioListaNeto - retTotalDesc;

  const comStellantis = stateValues.comercial_aporteStellantisVal;
  const comRedRaw = stateValues.comercial_bonoRedVal;
  const topeComercial = getTopeRed(priceEntry, "comercial", tramoB2b, tipoConcesionario);
  const comRed =
    !excepcionTopes && precioListaNeto > 0
      ? Math.min(comRedRaw, Math.round(precioListaNeto * (topeComercial / 100)))
      : comRedRaw;
  const comFi = stateValues.comercial_aporteFiVal;
  const comTotalDesc = Math.round(comStellantis) + comRed + Math.round(comFi);
  const comPrecioNeto = precioListaNeto - comTotalDesc;

  const bestIsRetail = retPrecioNeto <= comPrecioNeto;

  const stellantis = bestIsRetail ? retStellantis : comStellantis;
  const red = bestIsRetail ? retRed : comRed;
  const fi = bestIsRetail ? retFi : comFi;
  const precioNeto = bestIsRetail ? retPrecioNeto : comPrecioNeto;
  const totalDesc = stellantis + red + fi;

  return {
    precioUnitarioNet: Math.round(precioNeto),
    precioLista: precioListaNeto,
    bonoStellantis: Math.round(stellantis),
    bonoRed: Math.round(red),
    bonoFi: Math.round(fi),
    descuentoPct: precioListaNeto > 0 ? (totalDesc / precioListaNeto) * 100 : 0,
    bestIsRetail,
  };
}
