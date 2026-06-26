"use client";

import React, { useState, useEffect, useRef } from "react";
import { X, Save, AlertCircle, Calculator } from "lucide-react";
import { useTheme } from "@/components/ThemeProvider";

// Configuración persistida del cotizador (para reabrirlo idéntico)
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

interface CalculadoraModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialVehicleName?: string;
  priceEntry: any | null; // The DB entry from VehiclePriceList
  initialConfig?: CalcConfig | null; // Config guardada para reabrir igual
  appliedBonos?: { bonoStellantis: number; bonoRed: number; bonoFi: number } | null; // Bonos ya aplicados en la línea (fallback sin config)
  onApply: (calculated: {
    precioNetoFinal: number;
    bonoStellantisFinal: number;
    bonoRedFinal: number;
    bonoFiFinal: number;
    descuentoPct: number;
    config: CalcConfig;
  }) => void;
}

export default function CalculadoraModal({ isOpen, onClose, initialVehicleName, priceEntry, initialConfig, appliedBonos, onApply }: CalculadoraModalProps) {
  const { theme } = useTheme();
  const [activeTab, setActiveTab] = useState<"aportes" | "resultados">("aportes");

  // --- Estado Global de la Calculadora (Configuración Rápida en Cabecera) ---
  const [tipoVenta, setTipoVenta] = useState<"retail" | "comercial">("retail");
  const [tramoB2b, setTramoB2b] = useState<"tramo1" | "tramo2" | "gc">("tramo1");
  const [tipoConcesionario, setTipoConcesionario] = useState<"prof" | "noprof">("prof");
  const [medioPago, setMedioPago] = useState<"contado" | "credito_convencional" | "compra_inteligente">("contado");
  const [excepcionTopes, setExcepcionTopes] = useState(false);
  const [umbralRojo, setUmbralRojo] = useState(3.0); // 3% por defecto
  const [editingField, setEditingField] = useState<string | null>(null);
  const [editingValue, setEditingValue] = useState<string>("");

  // Inputs separados por tipo de venta
  const [stateValues, setStateValues] = useState({
    retail_bonoRedVal: 0,
    retail_aporteStellantisVal: 0,
    retail_aporteFiVal: 0,
    retail_accesoriosVal: 0,
    comercial_bonoRedVal: 0,
    comercial_aporteStellantisVal: 0,
    comercial_aporteFiVal: 0,
    comercial_accesoriosVal: 0,
  });

  // --- Cargar Valores por Defecto ---
  const loadDefaults = () => {
    if (!priceEntry) return;

    const pNeto = priceEntry.precioSinIva || 0;
    const mpData = priceEntry.mediosPago?.[medioPago] || { aporte_stellantis_neto: 0, aporte_red_neto: 0, aporte_fi_neto: 0 };

    // --- RETAIL ---
    // Sin Math.round: conservamos 3 decimales para que neto*1.19 redondee exacto al bruto del Excel
    const retailStellantis = mpData.aporte_stellantis_neto || 0;
    const retailFi = mpData.aporte_fi_neto || 0;

    const mrRaw = priceEntry.mediosPago?.margen_red;
    const ver = (priceEntry.version ?? '').toLowerCase();
    const margenCompraPctLocal = (typeof mrRaw === 'number' && mrRaw > 0) ? mrRaw : (ver.includes('b10') ? 0.09 : 0.10);
    const topesRedRetail = margenCompraPctLocal * 100;
    const redNeto = mpData.aporte_red_neto || 0;
    const defaultBonoRedPctRetail = pNeto > 0 ? (redNeto / pNeto * 100) : topesRedRetail;
    const safePctRetail = excepcionTopes ? defaultBonoRedPctRetail : Math.min(defaultBonoRedPctRetail, topesRedRetail);
    const retailRed = Math.round(pNeto * (safePctRetail / 100));

    // --- COMERCIAL ---
    let b2bStellantis = 0;
    let b2bRedTope = 0;

    const tramoKey = tramoB2b === "tramo1" ? "t1" : (tramoB2b === "tramo2" ? "t2" : "gc");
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

    const next = {
      retail_bonoRedVal: retailRed,
      retail_aporteStellantisVal: retailStellantis,
      retail_aporteFiVal: retailFi,
      retail_accesoriosVal: 0,
      comercial_bonoRedVal: comercialRed,
      comercial_aporteStellantisVal: comercialStellantis,
      comercial_aporteFiVal: retailFi,
      comercial_accesoriosVal: 0,
    };

    // Fallback para cotizaciones guardadas ANTES de la persistencia de config:
    // si no hay config guardada pero la línea ya tiene bonos aplicados, partir de esos
    // (en ambas pestañas) para no mostrar valores base/cero.
    if (!initialConfig && appliedBonos && (appliedBonos.bonoStellantis || appliedBonos.bonoRed || appliedBonos.bonoFi)) {
      next.retail_aporteStellantisVal = Math.round(appliedBonos.bonoStellantis || 0);
      next.retail_bonoRedVal = Math.round(appliedBonos.bonoRed || 0);
      next.retail_aporteFiVal = Math.round(appliedBonos.bonoFi || 0);
      next.comercial_aporteStellantisVal = Math.round(appliedBonos.bonoStellantis || 0);
      next.comercial_bonoRedVal = Math.round(appliedBonos.bonoRed || 0);
      next.comercial_aporteFiVal = Math.round(appliedBonos.bonoFi || 0);
    }

    setStateValues(next);
  };

  // Si el usuario toca algún control de configuración, permitimos recalcular defaults.
  // Mientras no lo toque y exista config guardada, mantenemos lo restaurado.
  const [userTouchedConfig, setUserTouchedConfig] = useState(false);
  const hydratedRef = useRef(false);

  // Restaurar la configuración guardada al abrir (tipo de venta, excepción, tramo, montos…)
  useEffect(() => {
    if (!isOpen) {
      hydratedRef.current = false;
      setUserTouchedConfig(false);
      return;
    }
    if (initialConfig && !hydratedRef.current) {
      hydratedRef.current = true;
      setTipoVenta(initialConfig.tipoVenta);
      setExcepcionTopes(initialConfig.excepcionTopes);
      setTramoB2b(initialConfig.tramoB2b);
      setTipoConcesionario(initialConfig.tipoConcesionario);
      setMedioPago(initialConfig.medioPago);
      setStateValues(initialConfig.stateValues);
    }
  }, [isOpen, initialConfig]);

  // Carga de defaults: solo si no hay config guardada, o si el usuario ya cambió la configuración.
  // NOTA: tipoVenta NO está en las dependencias para no pisar modificaciones al alternar de pestaña.
  // NOTA: excepcionTopes NO está en las dependencias: cambiarla NO debe resetear los valores
  //       ingresados por el usuario — la lógica de caps inline y el efecto constraining lo manejan.
  useEffect(() => {
    if (!isOpen) return;
    if (initialConfig && !userTouchedConfig) return; // mantener lo restaurado
    loadDefaults();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, priceEntry, medioPago, tramoB2b, tipoConcesionario, userTouchedConfig]);

  // Helper to get active limits (topes)
  const getTopeRed = (ventaType: "retail" | "comercial") => {
    if (ventaType === "retail") {
      const mr = priceEntry?.mediosPago?.margen_red;
      return (typeof mr === 'number' && mr > 0) ? mr * 100 : 2.5;
    }
    let b2bRedTope = 0;
    const tramoKey = tramoB2b === "tramo1" ? "t1" : (tramoB2b === "tramo2" ? "t2" : "gc");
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
  };

  // Constrain/cap existing values to limits if exception is deactivated or configuration changes
  useEffect(() => {
    // Al restaurar una config guardada (sin que el usuario toque nada) NO recortamos:
    // los valores ya eran válidos al aplicarse y, en el primer render, excepcionTopes
    // aún no refleja el valor restaurado, lo que recortaría el Bono Red erróneamente.
    if (initialConfig && !userTouchedConfig) return;
    if (!excepcionTopes && priceEntry) {
      const pNeto = priceEntry.precioSinIva || 0;
      if (pNeto > 0) {
        const topeRetail = getTopeRed("retail");
        const maxRetail = Math.round(pNeto * (topeRetail / 100));

        const topeComercial = getTopeRed("comercial");
        const maxComercial = Math.round(pNeto * (topeComercial / 100));

        setStateValues((prev) => {
          const newRetail = prev.retail_bonoRedVal > maxRetail ? maxRetail : prev.retail_bonoRedVal;
          const newComercial = prev.comercial_bonoRedVal > maxComercial ? maxComercial : prev.comercial_bonoRedVal;
          if (newRetail !== prev.retail_bonoRedVal || newComercial !== prev.comercial_bonoRedVal) {
            return {
              ...prev,
              retail_bonoRedVal: newRetail,
              comercial_bonoRedVal: newComercial,
            };
          }
          return prev;
        });
      }
    }
  }, [excepcionTopes, tramoB2b, tipoConcesionario, priceEntry, userTouchedConfig]);

  if (!isOpen) return null;

  const precioListaNeto = priceEntry ? priceEntry.precioSinIva : 0;

  // Lógica de cálculo (valores seleccionados activos)
  const currentKeyPrefix = tipoVenta;
  const rawBonoRedNeto = stateValues[`${currentKeyPrefix}_bonoRedVal` as keyof typeof stateValues];
  const bonoRedNeto = (!excepcionTopes && precioListaNeto > 0)
    ? Math.min(rawBonoRedNeto, Math.round(precioListaNeto * (getTopeRed(tipoVenta) / 100)))
    : rawBonoRedNeto;
  const aporteStellantisNeto = stateValues[`${currentKeyPrefix}_aporteStellantisVal` as keyof typeof stateValues];
  const aporteFiNeto = stateValues[`${currentKeyPrefix}_aporteFiVal` as keyof typeof stateValues];
  const accesoriosNeto = stateValues[`${currentKeyPrefix}_accesoriosVal` as keyof typeof stateValues];

  const mrRaw = priceEntry?.mediosPago?.margen_red;
  const verStr = (priceEntry?.version ?? '').toLowerCase();
  const margenCompraPct = (typeof mrRaw === 'number' && mrRaw > 0) ? mrRaw : (verStr.includes('b10') ? 0.09 : 0.10);
  const margenCompraNeto = precioListaNeto * margenCompraPct;

  const utilidadNeto = margenCompraNeto - bonoRedNeto - accesoriosNeto;
  const utilidadPct = precioListaNeto > 0 ? (utilidadNeto / precioListaNeto) * 100 : 0;
  
  const descuentoTotalNeto = bonoRedNeto + Math.round(aporteStellantisNeto) + Math.round(aporteFiNeto);
  const precioVentaNeto = precioListaNeto - descuentoTotalNeto;
  const precioVentaBruto = precioVentaNeto * 1.19;

  // --- CÁLCULOS COMPARATIVA DE PRECIOS ---
  // RETAIL
  const retStellantis = stateValues.retail_aporteStellantisVal;
  const retRedRaw = stateValues.retail_bonoRedVal;
  const retRed = (!excepcionTopes && precioListaNeto > 0)
    ? Math.min(retRedRaw, Math.round(precioListaNeto * (getTopeRed("retail") / 100)))
    : retRedRaw;
  const retFi = stateValues.retail_aporteFiVal;
  const retTotalDesc = Math.round(retStellantis) + retRed + Math.round(retFi);
  const retPrecioNeto = precioListaNeto - retTotalDesc;
  const retPrecioBruto = retPrecioNeto * 1.19;
  const retUtilidadNeto = margenCompraNeto - retRed - stateValues.retail_accesoriosVal;
  const retUtilidadPct = precioListaNeto > 0 ? (retUtilidadNeto / precioListaNeto) * 100 : 0;

  // COMERCIAL
  const comStellantis = stateValues.comercial_aporteStellantisVal;
  const comRedRaw = stateValues.comercial_bonoRedVal;
  const comRed = (!excepcionTopes && precioListaNeto > 0)
    ? Math.min(comRedRaw, Math.round(precioListaNeto * (getTopeRed("comercial") / 100)))
    : comRedRaw;
  const comFi = stateValues.comercial_aporteFiVal;
  const comTotalDesc = Math.round(comStellantis) + comRed + Math.round(comFi);
  const comPrecioNeto = precioListaNeto - comTotalDesc;
  const comPrecioBruto = comPrecioNeto * 1.19;
  const comUtilidadNeto = margenCompraNeto - comRed - stateValues.comercial_accesoriosVal;
  const comUtilidadPct = precioListaNeto > 0 ? (comUtilidadNeto / precioListaNeto) * 100 : 0;

  // Precio Costo = Lista − Stellantis − FI − Margen Compra (lo que Pompeyo paga al fabricante)
  const margenCompraDisplay = Math.round(margenCompraNeto);
  const retPrecioCostoNeto = precioListaNeto - Math.round(retStellantis) - Math.round(retFi) - margenCompraDisplay;
  const comPrecioCostoNeto = precioListaNeto - Math.round(comStellantis) - Math.round(comFi) - margenCompraDisplay;
  // Utilidad en bruto (para mostrar en la fila)
  const retUtilidadBruto = Math.round(retUtilidadNeto * 1.19);
  const comUtilidadBruto = Math.round(comUtilidadNeto * 1.19);

  // Recomendación (usa precio al cliente, sin sumar utilidad encima)
  const bestIsRetail = retPrecioNeto <= comPrecioNeto;
  const bestType = bestIsRetail ? "Venta Retail" : "Venta Flotas";
  const tipoVentaLabel = tipoVenta === "retail" ? "RETAIL" : "FLOTAS";
  const bestPrecioBruto = bestIsRetail ? retPrecioBruto : comPrecioBruto;
  const bestUtilidadPct = bestIsRetail ? retUtilidadPct : comUtilidadPct;

  const handleApply = () => {
    // Aplica SIEMPRE la mejor opción que recomienda la calculadora (no la pestaña
    // activa). El Bono Red ya refleja la excepción de topes (retRed/comRed se topan
    // solo cuando excepcionTopes está desactivada), por lo que la excepción se incluye.
    const stellantis = bestIsRetail ? retStellantis : comStellantis;
    const red        = bestIsRetail ? retRed        : comRed;
    const fi         = bestIsRetail ? retFi         : comFi;
    const precioNeto = bestIsRetail ? retPrecioNeto : comPrecioNeto;
    const totalDesc  = stellantis + red + fi;
    onApply({
      precioNetoFinal: Math.round(precioNeto),
      bonoStellantisFinal: Math.round(stellantis),
      bonoRedFinal: Math.round(red),
      bonoFiFinal: Math.round(fi),
      descuentoPct: precioListaNeto > 0 ? (totalDesc / precioListaNeto) * 100 : 0,
      // Config para reabrir el cotizador idéntico
      config: {
        tipoVenta,
        excepcionTopes,
        tramoB2b,
        tipoConcesionario,
        medioPago,
        stateValues,
      },
    });
  };

  const updateValue = (key: keyof typeof stateValues, value: number) => {
    let finalValue = Math.round(value * 1000) / 1000; // 3 decimales para round-trip bruto exacto
    if (!excepcionTopes && (key === "retail_bonoRedVal" || key === "comercial_bonoRedVal")) {
      const ventaType = key === "retail_bonoRedVal" ? "retail" : "comercial";
      const topePct = getTopeRed(ventaType);
      const maxNeto = Math.round(precioListaNeto * (topePct / 100));
      if (finalValue > maxNeto) {
        finalValue = maxNeto;
      }
    }
    setStateValues((prev) => ({ ...prev, [key]: finalValue }));
  };

  const formatInputMoney = (value: number) => {
    if (value === 0) return "0";
    return new Intl.NumberFormat("es-CL").format(value);
  };

  const parseInputMoney = (str: string) => {
    const clean = str.replace(/\./g, "").replace(/[^0-9]/g, "");
    return parseInt(clean, 10) || 0;
  };

  const getMarginColorClass = (pct: number) => {
    const umbralVerde = 6.0;
    if (pct < umbralRojo) {
      return "text-red-500 font-bold";
    } else if (pct >= umbralRojo && pct < umbralVerde) {
      return "text-amber-500 font-bold";
    } else {
      return "text-emerald-600 dark:text-emerald-500 font-bold";
    }
  };

  const fmt = (n: number) => n.toLocaleString("es-CL", { style: "currency", currency: "CLP", minimumFractionDigits: 0 });

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6 animate-in fade-in duration-200" onClick={(e) => e.stopPropagation()}>
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      
      <div 
        className="relative w-full max-w-4xl max-h-[95vh] rounded-2xl shadow-2xl flex flex-col overflow-hidden transition-colors"
        style={{ background: "var(--card-bg)", color: "var(--card-text)", border: "1px solid var(--card-border)" }}
      >
        
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b" style={{ borderColor: "var(--card-border)", background: "var(--table-header-bg)" }}>
          <div className="flex items-center gap-3">
            <div className="p-2 bg-corporate-blue/10 rounded-lg">
              <Calculator className="w-6 h-6 text-corporate-blue" />
            </div>
            <div>
              <h2 className="text-xl font-bold tracking-tight" style={{ color: "var(--heading-text)" }}>Cotizador de Precios</h2>
              <p className="text-sm font-semibold" style={{ color: "var(--muted-text)" }}>
                {initialVehicleName ? initialVehicleName : "Vehículo sin seleccionar"}
                {precioListaNeto > 0 && <span className="ml-2 font-mono text-corporate-orange">{fmt(precioListaNeto)} + IVA</span>}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-slate-500/20 rounded-lg transition-colors" style={{ color: "var(--muted-text)" }}>
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Recomendación Simulación Óptima */}
        {precioListaNeto > 0 && (
          <div className={`mx-6 mt-4 border rounded-xl overflow-hidden relative shadow-md ${theme === "light" ? "bg-emerald-50 border-emerald-200" : "bg-[#0f172a] border-[#1e293b]"}`}>
            <div className="absolute left-0 top-0 bottom-0 w-1 bg-emerald-500"></div>
            <div className={`p-3 pl-5 text-xs font-semibold ${theme === "light" ? "text-emerald-900" : "text-slate-300"}`}>
              <span className={`font-bold mr-1 ${theme === "light" ? "text-[#047857]" : "text-emerald-400"}`}>Mejor Precio:</span> La mejor opción es <span className={`font-bold ${theme === "light" ? "text-emerald-950" : "text-white"}`}>{bestType}</span>, entregando un precio cliente de <span className={`font-bold ${theme === "light" ? "text-emerald-950" : "text-white"}`}>{fmt(bestPrecioBruto)}</span> y un margen del <span className={`font-bold ${theme === "light" ? "text-emerald-950" : "text-white"}`}>{bestUtilidadPct.toFixed(2)}%</span>.
            </div>
          </div>
        )}

        {/* BARRA DE CONFIGURACIÓN BÁSICA RÁPIDA (Siempre visible, más expedita y adaptada al modo día sin dark: clases) */}
        <div className={`mx-6 mt-4 p-4 rounded-xl border flex flex-wrap gap-4 items-center justify-between transition-all ${theme === 'light' ? 'bg-slate-50 border-slate-200 text-slate-800' : 'bg-slate-900/30 border-dark-border text-white'}`}>
          <div className="flex flex-wrap gap-4 items-center">
            {/* Tipo de Venta - Toggle Pill */}
            <div className="flex flex-col">
              <span className={`text-[9px] font-bold uppercase tracking-wider mb-1 ${theme === 'light' ? 'text-slate-500' : 'text-slate-400'}`}>Tipo de Venta</span>
              <div className={`flex rounded-lg p-1 border ${theme === 'light' ? 'bg-slate-200 border-slate-300' : 'bg-slate-900/30 border-dark-border'}`}>
                <button
                  onClick={() => setTipoVenta("retail")}
                  className={`px-3 py-1 text-xs font-bold rounded-md transition-all cursor-pointer ${tipoVenta === "retail" ? "bg-corporate-blue text-white shadow-sm" : (theme === 'light' ? 'text-slate-600 hover:text-slate-900' : 'text-slate-400 hover:text-slate-200')}`}
                >
                  Retail
                </button>
                <button
                  onClick={() => setTipoVenta("comercial")}
                  className={`px-3 py-1 text-xs font-bold rounded-md transition-all cursor-pointer ${tipoVenta === "comercial" ? "bg-corporate-blue text-white shadow-sm" : (theme === 'light' ? 'text-slate-600 hover:text-slate-900' : 'text-slate-400 hover:text-slate-200')}`}
                >
                  Flotas
                </button>
              </div>
            </div>

            {/* Medio de Pago */}
            <div className="flex flex-col">
              <span className={`text-[9px] font-bold uppercase tracking-wider mb-1 ${theme === 'light' ? 'text-slate-500' : 'text-slate-400'}`}>Medio de Pago</span>
              <select 
                value={medioPago} 
                onChange={(e) => { setUserTouchedConfig(true); setMedioPago(e.target.value as any); }}
                className={`rounded-lg px-3 py-1.5 text-xs outline-none border ${theme === 'light' ? 'border-slate-300' : 'border-dark-border'}`}
                style={{ background: "var(--input-bg)", color: "var(--input-text)" }}
              >
                <option value="contado">Todo Medio de Pago</option>
                <option value="credito_convencional">Crédito Convencional</option>
                <option value="compra_inteligente">Compra Inteligente</option>
              </select>
            </div>

            {/* Config B2B (Solo Comercial) */}
            {tipoVenta === "comercial" && (
              <>
                <div className="flex flex-col">
                  <span className={`text-[9px] font-bold uppercase tracking-wider mb-1 ${theme === 'light' ? 'text-slate-500' : 'text-slate-400'}`}>Tramo Flota</span>
                  <select 
                    value={tramoB2b} 
                    onChange={(e) => { setUserTouchedConfig(true); setTramoB2b(e.target.value as any); }}
                    className={`rounded-lg px-3 py-1.5 text-xs outline-none border ${theme === 'light' ? 'border-slate-300' : 'border-dark-border'}`}
                    style={{ background: "var(--input-bg)", color: "var(--input-text)" }}
                  >
                    <option value="tramo1">Tramo 1 (1-5 veh.)</option>
                    <option value="tramo2">Tramo 2 (6-99 veh.)</option>
                    <option value="gc">GC (100+ veh.)</option>
                  </select>
                </div>

                <div className="flex flex-col">
                  <span className={`text-[9px] font-bold uppercase tracking-wider mb-1 ${theme === 'light' ? 'text-slate-500' : 'text-slate-400'}`}>Concesionario</span>
                  <select 
                    value={tipoConcesionario} 
                    onChange={(e) => { setUserTouchedConfig(true); setTipoConcesionario(e.target.value as any); }}
                    className={`rounded-lg px-3 py-1.5 text-xs outline-none border ${theme === 'light' ? 'border-slate-300' : 'border-dark-border'}`}
                    style={{ background: "var(--input-bg)", color: "var(--input-text)" }}
                  >
                    <option value="prof">Professional</option>
                    <option value="noprof">No Professional</option>
                  </select>
                </div>
              </>
            )}
          </div>

          {/* Excepción de Topes */}
          <div className="flex items-center self-end h-9">
            <label className="flex items-center gap-2 text-xs font-semibold select-none cursor-pointer">
              <input 
                type="checkbox" 
                checked={excepcionTopes} 
                onChange={(e) => { setExcepcionTopes(e.target.checked); }}
                className={`rounded text-corporate-orange focus:ring-corporate-orange ${theme === 'light' ? 'border-slate-300' : 'border-dark-border'}`} 
              />
              Excepción de Topes
            </label>
          </div>
        </div>

        {/* Aviso: vehículo sin tabla de descuentos Flotas (b2bData) cargada */}
        {tipoVenta === "comercial" && precioListaNeto > 0 && !priceEntry?.b2bData && (
          <div className="mx-6 mt-3 flex gap-2 items-start p-3 rounded-lg text-xs bg-amber-50 dark:bg-amber-500/10 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-500/20">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <p>
              Este vehículo <strong>no tiene cargada la tabla de descuentos Flotas</strong> (aporte Stellantis/Red por tramo).
              Se están mostrando valores Retail y el Bono Red queda en 0%. Carga el archivo de descuentos en
              <strong> Configuración › Precios de Lista</strong> (incluyendo la familia del vehículo) para que se apliquen los aportes por tramo.
            </p>
          </div>
        )}

        {/* Tabs */}
        <div className="flex border-b px-6 mt-2" style={{ borderColor: "var(--card-border)" }}>
          <button 
            onClick={() => setActiveTab("aportes")}
            className={`px-4 py-2.5 text-xs font-bold uppercase tracking-wider border-b-2 transition-colors cursor-pointer ${activeTab === "aportes" ? "border-corporate-blue text-corporate-blue" : (theme === 'light' ? 'border-transparent text-slate-500 hover:text-slate-800' : 'border-transparent text-slate-400 hover:text-white')}`}
          >
            1. Bonos y Aportes
          </button>
          <button 
            onClick={() => setActiveTab("resultados")}
            className={`px-4 py-2.5 text-xs font-bold uppercase tracking-wider border-b-2 transition-colors cursor-pointer ${activeTab === "resultados" ? "border-corporate-blue text-corporate-blue" : (theme === 'light' ? 'border-transparent text-slate-500 hover:text-slate-800' : 'border-transparent text-slate-400 hover:text-white')}`}
          >
            2. Resultados y Comparativa
          </button>
        </div>

        {/* Contenido (Scrollable) */}
        <div className="flex-1 overflow-y-auto p-6">
          {activeTab === "aportes" && (
            <div className="space-y-4">
              <p className="text-xs" style={{ color: "var(--muted-text)" }}>
                Configura los bonos en valor neto (CLP), bruto o porcentaje. Los tres campos están sincronizados.
              </p>
              
              {/* Bono Marca */}
              <div className={`p-4 rounded-xl border ${theme === 'light' ? 'bg-slate-50 border-slate-200' : 'bg-slate-900/10 border-dark-border'}`}>
                <div className="flex justify-between items-center mb-2">
                  <span className="font-bold text-sm" style={{ color: "var(--heading-text)" }}>Bono Marca (Aporte Stellantis)</span>
                </div>
                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <label className={`block text-[10px] uppercase font-bold mb-1 ${theme === 'light' ? 'text-slate-500' : 'text-slate-400'}`}>$ Neto</label>
                    <input
                      type="text"
                      value={formatInputMoney(Math.round(aporteStellantisNeto))}
                      onChange={(e) => updateValue(`${tipoVenta}_aporteStellantisVal` as any, parseInputMoney(e.target.value))}
                      className={`w-full rounded-lg px-3 py-2 font-mono text-sm outline-none border ${theme === 'light' ? 'border-slate-300' : 'border-dark-border'}`}
                      style={{ background: "var(--input-bg)", color: "var(--input-text)" }}
                    />
                  </div>
                  <div>
                    <label className={`block text-[10px] uppercase font-bold mb-1 ${theme === 'light' ? 'text-slate-500' : 'text-slate-400'}`}>$ Bruto</label>
                    <input
                      type="text"
                      value={editingField === "stellantisBruto" ? editingValue : formatInputMoney(Math.round(aporteStellantisNeto * 1.19))}
                      onFocus={() => { setEditingField("stellantisBruto"); setEditingValue(formatInputMoney(Math.round(aporteStellantisNeto * 1.19))); }}
                      onChange={(e) => { setEditingValue(e.target.value); updateValue(`${tipoVenta}_aporteStellantisVal` as any, parseInputMoney(e.target.value) / 1.19); }}
                      onBlur={() => { setEditingField(null); }}
                      className={`w-full rounded-lg px-3 py-2 font-mono text-sm outline-none border ${theme === 'light' ? 'border-slate-300' : 'border-dark-border'}`}
                      style={{ background: "var(--input-bg)", color: "var(--input-text)" }}
                    />
                  </div>
                  <div>
                    <label className={`block text-[10px] uppercase font-bold mb-1 ${theme === 'light' ? 'text-slate-500' : 'text-slate-400'}`}>% (Sobre Lista)</label>
                    <input
                      type="text"
                      value={editingField === "aporteStellantisPct" ? editingValue : (precioListaNeto > 0 ? (aporteStellantisNeto / precioListaNeto * 100).toFixed(2).replace(".", ",") : "0,00")} 
                      onFocus={() => {
                        setEditingField("aporteStellantisPct");
                        setEditingValue(precioListaNeto > 0 ? (aporteStellantisNeto / precioListaNeto * 100).toFixed(2).replace(".", ",") : "0,00");
                      }}
                      onBlur={() => {
                        setEditingField(null);
                      }}
                      onChange={(e) => {
                        let valStr = e.target.value.replace(/[^0-9.,]/g, "");
                        setEditingValue(valStr);
                        const parsedNum = parseFloat(valStr.replace(",", ".")) || 0;
                        updateValue(`${tipoVenta}_aporteStellantisVal` as any, Math.round(precioListaNeto * (parsedNum / 100)));
                      }}
                      className={`w-full rounded-lg px-3 py-2 font-mono text-sm outline-none border ${theme === 'light' ? 'border-slate-300' : 'border-dark-border'}`}
                      style={{ background: "var(--input-bg)", color: "var(--input-text)" }}
                    />
                  </div>
                </div>
              </div>

              {/* Bono Red */}
              <div className={`p-4 rounded-xl border ${theme === 'light' ? 'bg-slate-50 border-slate-200' : 'bg-slate-900/10 border-dark-border'}`}>
                <div className="flex justify-between items-center mb-2">
                  <span className="font-bold text-sm" style={{ color: "var(--heading-text)" }}>Bono Red (Descuento Concesionario)</span>
                  <span className="text-[10px] text-corporate-orange font-bold bg-corporate-orange/10 px-2 py-0.5 rounded">Afecta tu margen directo</span>
                </div>
                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <label className={`block text-[10px] uppercase font-bold mb-1 ${theme === 'light' ? 'text-slate-500' : 'text-slate-400'}`}>$ Neto</label>
                    <input
                      type="text"
                      value={formatInputMoney(Math.round(bonoRedNeto))}
                      onChange={(e) => updateValue(`${tipoVenta}_bonoRedVal` as any, parseInputMoney(e.target.value))}
                      className={`w-full rounded-lg px-3 py-2 font-mono text-sm outline-none border ${theme === 'light' ? 'border-slate-300' : 'border-dark-border'}`}
                      style={{ background: "var(--input-bg)", color: "var(--input-text)" }}
                    />
                  </div>
                  <div>
                    <label className={`block text-[10px] uppercase font-bold mb-1 ${theme === 'light' ? 'text-slate-500' : 'text-slate-400'}`}>$ Bruto</label>
                    <input
                      type="text"
                      value={editingField === "bonoRedBruto" ? editingValue : formatInputMoney(Math.round(bonoRedNeto * 1.19))}
                      onFocus={() => { setEditingField("bonoRedBruto"); setEditingValue(formatInputMoney(Math.round(bonoRedNeto * 1.19))); }}
                      onChange={(e) => { setEditingValue(e.target.value); updateValue(`${tipoVenta}_bonoRedVal` as any, parseInputMoney(e.target.value) / 1.19); }}
                      onBlur={() => { setEditingField(null); }}
                      className={`w-full rounded-lg px-3 py-2 font-mono text-sm outline-none border ${theme === 'light' ? 'border-slate-300' : 'border-dark-border'}`}
                      style={{ background: "var(--input-bg)", color: "var(--input-text)" }}
                    />
                  </div>
                  <div>
                    <label className={`block text-[10px] uppercase font-bold mb-1 ${theme === 'light' ? 'text-slate-500' : 'text-slate-400'}`}>% (Sobre Lista)</label>
                    <input 
                      type="text" 
                      value={editingField === "bonoRedPct" ? editingValue : (precioListaNeto > 0 ? (bonoRedNeto / precioListaNeto * 100).toFixed(2).replace(".", ",") : "0,00")} 
                      onFocus={() => {
                        setEditingField("bonoRedPct");
                        setEditingValue(precioListaNeto > 0 ? (bonoRedNeto / precioListaNeto * 100).toFixed(2).replace(".", ",") : "0,00");
                      }}
                      onBlur={() => {
                        setEditingField(null);
                      }}
                      onChange={(e) => {
                        let valStr = e.target.value.replace(/[^0-9.,]/g, "");
                        setEditingValue(valStr);
                        const parsedNum = parseFloat(valStr.replace(",", ".")) || 0;
                        updateValue(`${tipoVenta}_bonoRedVal` as any, Math.round(precioListaNeto * (parsedNum / 100)));
                      }}
                      className={`w-full rounded-lg px-3 py-2 font-mono text-sm outline-none border ${theme === 'light' ? 'border-slate-300' : 'border-dark-border'}`}
                      style={{ background: "var(--input-bg)", color: "var(--input-text)" }}
                    />
                  </div>
                </div>
              </div>

              {/* Aporte Financiera */}
              <div className={`p-4 rounded-xl border ${theme === 'light' ? 'bg-slate-50 border-slate-200' : 'bg-slate-900/10 border-dark-border'}`}>
                <div className="flex justify-between items-center mb-2">
                  <span className="font-bold text-sm" style={{ color: "var(--heading-text)" }}>Aporte Financiera (Bono Financiamiento)</span>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className={`block text-[10px] uppercase font-bold mb-1 ${theme === 'light' ? 'text-slate-500' : 'text-slate-400'}`}>$ Neto</label>
                    <input
                      type="text"
                      value={formatInputMoney(Math.round(aporteFiNeto))}
                      onChange={(e) => updateValue(`${tipoVenta}_aporteFiVal` as any, parseInputMoney(e.target.value))}
                      className={`w-full rounded-lg px-3 py-2 font-mono text-sm outline-none border ${theme === 'light' ? 'border-slate-300' : 'border-dark-border'}`}
                      style={{ background: "var(--input-bg)", color: "var(--input-text)" }}
                    />
                  </div>
                  <div>
                    <label className={`block text-[10px] uppercase font-bold mb-1 ${theme === 'light' ? 'text-slate-500' : 'text-slate-400'}`}>$ Bruto</label>
                    <input
                      type="text"
                      value={editingField === "aporteFiBruto" ? editingValue : formatInputMoney(Math.round(aporteFiNeto * 1.19))}
                      onFocus={() => { setEditingField("aporteFiBruto"); setEditingValue(formatInputMoney(Math.round(aporteFiNeto * 1.19))); }}
                      onChange={(e) => { setEditingValue(e.target.value); updateValue(`${tipoVenta}_aporteFiVal` as any, parseInputMoney(e.target.value) / 1.19); }}
                      onBlur={() => { setEditingField(null); }}
                      className={`w-full rounded-lg px-3 py-2 font-mono text-sm outline-none border ${theme === 'light' ? 'border-slate-300' : 'border-dark-border'}`}
                      style={{ background: "var(--input-bg)", color: "var(--input-text)" }}
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === "resultados" && (
            <div className="space-y-6">
              {/* COMPARATIVA DE PRECIOS SIDE-BY-SIDE */}
              <div className={`border rounded-xl overflow-hidden shadow-lg ${theme === 'light' ? 'border-slate-200 bg-white' : 'border-dark-border bg-slate-950'}`}>
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b" style={{ background: "var(--table-header-bg)", borderColor: "var(--card-border)" }}>
                      <th className="text-left px-4 py-3 font-bold text-slate-500 dark:text-slate-400" style={{ color: "var(--muted-text)" }}>Concepto / Desglose</th>
                      <th className={`text-right px-4 py-3 font-bold ${bestIsRetail ? (theme === 'light' ? 'text-[#047857] bg-emerald-50/70 font-black' : 'text-emerald-400 bg-emerald-500/5 font-black') : (theme === 'light' ? 'text-slate-700' : 'text-slate-300')}`}>
                        Venta Retail {bestIsRetail && "🏆"}
                      </th>
                      <th className={`text-right px-4 py-3 font-bold ${!bestIsRetail ? (theme === 'light' ? 'text-[#047857] bg-emerald-50/70 font-black' : 'text-emerald-400 bg-emerald-500/5 font-black') : (theme === 'light' ? 'text-slate-700' : 'text-slate-300')}`}>
                        Venta Flotas {!bestIsRetail && "🏆"}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {/* Precio Lista */}
                    <tr className="border-b" style={{ borderColor: "var(--card-border)" }}>
                      <td className="px-4 py-3" style={{ color: "var(--card-text)" }}>Precio Lista (Neto)</td>
                      <td className="px-4 py-3 text-right font-mono" style={{ color: "var(--card-text)" }}>{fmt(precioListaNeto)}</td>
                      <td className="px-4 py-3 text-right font-mono" style={{ color: "var(--card-text)" }}>{fmt(precioListaNeto)}</td>
                    </tr>
                    {/* Deducciones al costo */}
                    <tr className="border-b" style={{ borderColor: "var(--card-border)" }}>
                      <td className="px-4 py-3 text-red-500 font-semibold">− Bono Marca (Stellantis)</td>
                      <td className="px-4 py-3 text-right font-mono text-red-500">-{fmt(retStellantis)}</td>
                      <td className="px-4 py-3 text-right font-mono text-red-500">-{fmt(comStellantis)}</td>
                    </tr>
                    {(retFi > 0 || comFi > 0) && (
                      <tr className="border-b" style={{ borderColor: "var(--card-border)" }}>
                        <td className="px-4 py-3 text-red-500 font-semibold">− Bono Financiamiento</td>
                        <td className="px-4 py-3 text-right font-mono text-red-500">-{fmt(retFi)}</td>
                        <td className="px-4 py-3 text-right font-mono text-red-500">-{fmt(comFi)}</td>
                      </tr>
                    )}
                    <tr className="border-b" style={{ borderColor: "var(--card-border)" }}>
                      <td className="px-4 py-3 text-red-500 font-semibold">− Margen Compra Vh. ({(margenCompraPct * 100).toFixed(0)}%)</td>
                      <td className="px-4 py-3 text-right font-mono text-red-500">-{fmt(margenCompraDisplay)}</td>
                      <td className="px-4 py-3 text-right font-mono text-red-500">-{fmt(margenCompraDisplay)}</td>
                    </tr>
                    {/* Precio Costo subtotal */}
                    <tr className="border-b font-bold text-base" style={{ borderColor: "var(--card-border)", background: "var(--table-header-bg)" }}>
                      <td className="px-4 py-3" style={{ color: "var(--heading-text)" }}>Precio Costo</td>
                      <td className="px-4 py-3 text-right font-mono" style={{ color: "var(--heading-text)" }}>{fmt(retPrecioCostoNeto)}</td>
                      <td className="px-4 py-3 text-right font-mono" style={{ color: "var(--heading-text)" }}>{fmt(comPrecioCostoNeto)}</td>
                    </tr>
                    {/* Utilidad Pompeyo — encima del Precio Final */}
                    <tr className="border-b font-bold" style={{ borderColor: "var(--card-border)" }}>
                      <td className="px-4 py-3 text-emerald-600 dark:text-emerald-400">+ Utilidad Pompeyo</td>
                      <td className={`px-4 py-3 text-right font-mono ${getMarginColorClass(retUtilidadPct)}`}>
                        {retUtilidadPct.toFixed(2)}% — {fmt(retUtilidadBruto)} bruto <span className="text-xs font-normal opacity-60">({fmt(retUtilidadNeto)} neto)</span>
                      </td>
                      <td className={`px-4 py-3 text-right font-mono ${getMarginColorClass(comUtilidadPct)}`}>
                        {comUtilidadPct.toFixed(2)}% — {fmt(comUtilidadBruto)} bruto <span className="text-xs font-normal opacity-60">({fmt(comUtilidadNeto)} neto)</span>
                      </td>
                    </tr>
                    {/* Total Precio Venta Neto */}
                    <tr className="border-b font-bold text-base" style={{ borderColor: "var(--card-border)" }}>
                      <td className="px-4 py-3" style={{ color: "var(--heading-text)" }}>Total Precio Venta (Neto)</td>
                      <td className="px-4 py-3 text-right font-mono" style={{ color: "var(--heading-text)" }}>{fmt(retPrecioNeto)}</td>
                      <td className="px-4 py-3 text-right font-mono" style={{ color: "var(--heading-text)" }}>{fmt(comPrecioNeto)}</td>
                    </tr>
                    {/* Precio Final Con IVA */}
                    <tr className="border-b font-bold text-lg" style={{ background: "var(--table-header-bg)", borderColor: "var(--card-border)" }}>
                      <td className="px-4 py-3 text-corporate-blue">Precio Final (Con IVA)</td>
                      <td className={`px-4 py-3 text-right font-mono ${bestIsRetail ? (theme === 'light' ? 'text-[#047857] font-black bg-emerald-50/70' : 'text-emerald-400 font-black bg-emerald-500/5') : 'text-corporate-blue'}`}>{fmt(retPrecioBruto)}</td>
                      <td className={`px-4 py-3 text-right font-mono ${!bestIsRetail ? (theme === 'light' ? 'text-[#047857] font-black bg-emerald-50/70' : 'text-emerald-400 font-black bg-emerald-500/5') : 'text-corporate-blue'}`}>{fmt(comPrecioBruto)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Advertencias sobre margen */}
              {utilidadPct < umbralRojo && (
                <div className="flex gap-2 items-start p-3 rounded-lg text-xs bg-red-50 dark:bg-red-500/10 text-red-800 dark:text-red-300 border border-red-200 dark:border-red-500/20">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <p>El margen de la opción activa ({tipoVentaLabel}: {utilidadPct.toFixed(2)}%) está por debajo del umbral mínimo del {umbralRojo.toFixed(2)}%. La operación podría requerir autorización posterior.</p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div 
          className="p-5 border-t flex justify-end gap-3"
          style={{ background: "var(--table-header-bg)", borderColor: "var(--card-border)" }}
        >
          <button 
            onClick={onClose} 
            className="px-5 py-2.5 text-sm font-semibold hover:text-corporate-blue transition-colors cursor-pointer"
            style={{ color: "var(--muted-text)" }}
          >
            Cancelar
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); handleApply(); }}
            className="flex items-center gap-2 px-6 py-2.5 bg-corporate-blue hover:bg-corporate-blueDark text-white rounded-lg font-bold shadow-[0_0_15px_rgba(0,77,230,0.4)] transition-all cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {precioListaNeto > 0 ? `Aplicar mejor opción · ${bestType}` : "Aplicar y Guardar Cambios"}
          </button>
        </div>

      </div>
    </div>
  );
}
