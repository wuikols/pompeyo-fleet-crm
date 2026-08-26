"use client";

import React, { useState, useEffect, useRef } from "react";
import { X, Save, AlertCircle, Calculator, Plus, Trash2, Truck } from "lucide-react";
import { useTheme } from "@/components/ThemeProvider";
import { useAuth } from "@/context/AuthContext";
import ConfirmModal from "@/components/ConfirmModal";
import {
  getTopeRed as getTopeRedPure,
  computeDefaultStateValues,
  computeBestPricing,
  type CalcConfig,
} from "@/lib/calculadora";

interface LogisticsCharge {
  id: string;
  nombre: string;
  monto: number;
}

// Re-exportado para no romper imports existentes de `CalcConfig` desde este archivo.
export type { CalcConfig };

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
  const { user: authUser } = useAuth();
  const canEditCharges = authUser?.role === "Administrador" || authUser?.role === "Jefatura";
  const [activeTab, setActiveTab] = useState<"aportes" | "resultados" | "gastos">("aportes");

  // --- Cargos de Logística (globales, persistidos en BD, con cargo al cliente) ---
  // Se ingresan en BRUTO (con IVA); se convierten a neto (÷1.19) antes de sumarse
  // al precio neto del vehículo. Solo Administrador/Jefatura puede editarlos
  // (canEditCharges) — el resto de usuarios los ve pero no los modifica.
  const [charges, setCharges] = useState<LogisticsCharge[]>([]);
  const [chargesLoading, setChargesLoading] = useState(false);
  const [confirmDeleteChargeId, setConfirmDeleteChargeId] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setChargesLoading(true);
    fetch("/api/logistics-charges")
      .then((r) => r.json())
      .then((data) => {
        if (!cancelled && Array.isArray(data)) setCharges(data);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setChargesLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  const persistCharge = async (id: string, patch: { nombre?: string; monto?: number }) => {
    try {
      await fetch(`/api/logistics-charges/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
    } catch {}
  };

  const handleAddCharge = async () => {
    try {
      const res = await fetch("/api/logistics-charges", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nombre: "Nuevo Cargo", monto: 0 }),
      });
      const created = await res.json();
      if (res.ok) setCharges((prev) => [...prev, created]);
    } catch {}
  };

  const handleChargeLocalChange = (id: string, patch: { nombre?: string; monto?: number }) => {
    setCharges((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  };

  const handleDeleteCharge = async (id: string) => {
    setCharges((prev) => prev.filter((c) => c.id !== id));
    setConfirmDeleteChargeId(null);
    try {
      await fetch(`/api/logistics-charges/${id}`, { method: "DELETE" });
    } catch {}
  };

  // --- Estado Global de la Calculadora (Configuración Rápida en Cabecera) ---
  const [tipoVenta, setTipoVenta] = useState<"retail" | "comercial">("retail");
  const [tramoB2b, setTramoB2b] = useState<"tramo1" | "tramo2" | "gc">("tramo1");
  const [tipoConcesionario, setTipoConcesionario] = useState<"prof" | "noprof">("prof");
  const [medioPago, setMedioPago] = useState<"contado" | "credito_convencional" | "compra_inteligente">("contado");
  const excepcionTopes = true; // Forzado a true siempre (requerimiento de negocio)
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
  // Si el usuario toca algún control de configuración, permitimos recalcular defaults.
  // Mientras no lo toque y exista config guardada, mantenemos lo restaurado.
  const [userTouchedConfig, setUserTouchedConfig] = useState(false);
  const hydratedRef = useRef(false);
  const isFirstLoadRef = useRef(true);

  // Delegado a src/lib/calculadora.ts (computeDefaultStateValues) para que el servidor
  // pueda reproducir exactamente la misma lógica al recalcular precios automáticamente.
  const loadDefaults = () => {
    if (!priceEntry) return;
    const next = computeDefaultStateValues(
      priceEntry,
      { medioPago, tramoB2b, tipoConcesionario, excepcionTopes },
      appliedBonos,
      !!initialConfig
    );
    
    setStateValues((prev) => {
      if (isFirstLoadRef.current) {
        isFirstLoadRef.current = false;
        return next;
      }
      return {
        ...next,
        retail_bonoRedVal: prev.retail_bonoRedVal,
        comercial_bonoRedVal: prev.comercial_bonoRedVal
      };
    });
  };

  // Restaurar la configuración guardada al abrir (tipo de venta, excepción, tramo, montos…)
  useEffect(() => {
    if (!isOpen) {
      hydratedRef.current = false;
      isFirstLoadRef.current = true;
      setUserTouchedConfig(false);
      return;
    }
    if (initialConfig && !hydratedRef.current) {
      hydratedRef.current = true;
      isFirstLoadRef.current = false;
      setTipoVenta(initialConfig.tipoVenta);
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

  // Helper to get active limits (topes) — delegado a src/lib/calculadora.ts
  const getTopeRed = (ventaType: "retail" | "comercial") =>
    getTopeRedPure(priceEntry, ventaType, tramoB2b, tipoConcesionario);

  // Constrain/cap effect removed as per requirement

  if (!isOpen) return null;

  const precioListaNeto = priceEntry ? priceEntry.precioSinIva : 0;

  // Lógica de cálculo (valores seleccionados activos)
  const currentKeyPrefix = tipoVenta;
  const rawBonoRedNeto = stateValues[`${currentKeyPrefix}_bonoRedVal` as keyof typeof stateValues];
  const bonoRedNeto = rawBonoRedNeto;
  const aporteStellantisNeto = stateValues[`${currentKeyPrefix}_aporteStellantisVal` as keyof typeof stateValues];
  const aporteFiNeto = stateValues[`${currentKeyPrefix}_aporteFiVal` as keyof typeof stateValues];
  const accesoriosNeto = stateValues[`${currentKeyPrefix}_accesoriosVal` as keyof typeof stateValues];

  const mrRaw = priceEntry?.mediosPago?.margen_red;
  const verStr = (priceEntry?.version ?? '').toLowerCase();
  const margenCompraPct = (typeof mrRaw === 'number' && mrRaw > 0) ? mrRaw : (verStr.includes('b10') ? 0.09 : 0.10);
  const margenCompraNeto = precioListaNeto * margenCompraPct;

  const utilidadNeto = margenCompraNeto - bonoRedNeto - accesoriosNeto;
  const utilidadPct = precioListaNeto > 0 ? (utilidadNeto / precioListaNeto) * 100 : 0;

  // Cargos de logística: se ingresan en BRUTO (con IVA), se convierten a neto y se
  // trasladan íntegramente al cliente sumándose al precio final (neto → bruto).
  // NO afectan el margen/utilidad de Pompeyo, que se calcula solo sobre bonos y
  // accesorios.
  const totalCargosLogisticaBruto = charges.reduce((acc, c) => acc + (c.monto || 0), 0);
  const totalCargosLogisticaNeto = totalCargosLogisticaBruto / 1.19;

  const descuentoTotalNeto = bonoRedNeto + Math.round(aporteStellantisNeto) + Math.round(aporteFiNeto);
  const precioVentaNetoBase = precioListaNeto - descuentoTotalNeto;
  const precioVentaNeto = precioVentaNetoBase + totalCargosLogisticaNeto;
  const precioVentaBruto = precioVentaNeto * 1.19;

  // --- CÁLCULOS COMPARATIVA DE PRECIOS ---
  // RETAIL
  const retStellantis = stateValues.retail_aporteStellantisVal;
  const retRedRaw = stateValues.retail_bonoRedVal;
  const retRed = retRedRaw;
  const retFi = stateValues.retail_aporteFiVal;
  const retTotalDesc = Math.round(retStellantis) + retRed + Math.round(retFi);
  const retPrecioNetoBase = precioListaNeto - retTotalDesc;
  const retPrecioNeto = retPrecioNetoBase + totalCargosLogisticaNeto;
  const retPrecioBruto = retPrecioNeto * 1.19;
  const retUtilidadNeto = margenCompraNeto - retRed - stateValues.retail_accesoriosVal;
  const retUtilidadPct = precioListaNeto > 0 ? (retUtilidadNeto / precioListaNeto) * 100 : 0;

  // COMERCIAL
  const comStellantis = stateValues.comercial_aporteStellantisVal;
  const comRedRaw = stateValues.comercial_bonoRedVal;
  const comRed = comRedRaw;
  const comFi = stateValues.comercial_aporteFiVal;
  const comTotalDesc = Math.round(comStellantis) + comRed + Math.round(comFi);
  const comPrecioNetoBase = precioListaNeto - comTotalDesc;
  const comPrecioNeto = comPrecioNetoBase + totalCargosLogisticaNeto;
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
    // activa). Delegado a computeBestPricing() en src/lib/calculadora.ts — la misma
    // función que usa el servidor al recalcular precios automáticamente, para que el
    // resultado sea idéntico sea cual sea el origen del cálculo.
    const config: CalcConfig = { tipoVenta, excepcionTopes, tramoB2b, tipoConcesionario, medioPago, stateValues };
    const best = computeBestPricing(priceEntry, config);
    // Los cargos de logística se trasladan al cliente: se suman al neto final
    // (el descuentoPct no cambia, porque no son un descuento sino un cargo aparte).
    onApply({
      precioNetoFinal: best.precioUnitarioNet + Math.round(totalCargosLogisticaNeto),
      bonoStellantisFinal: best.bonoStellantis,
      bonoRedFinal: best.bonoRed,
      bonoFiFinal: best.bonoFi,
      descuentoPct: best.descuentoPct,
      // Config para reabrir el cotizador idéntico
      config,
    });
  };

    const updateValue = (key: keyof typeof stateValues, value: number) => {
    let finalValue = Math.round(value * 1000) / 1000; // 3 decimales para round-trip bruto exacto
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
    <div className="fixed inset-0 z-[160] flex items-center justify-center p-4 sm:p-6 animate-in fade-in duration-200" style={{ zIndex: 9999 }} onClick={(e) => e.stopPropagation()}>
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      
      <div 
        className="relative w-full sm:max-w-5xl max-h-[95vh] rounded-2xl shadow-2xl flex flex-col overflow-hidden transition-colors"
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
          <button
            onClick={() => setActiveTab("gastos")}
            className={`px-4 py-2.5 text-xs font-bold uppercase tracking-wider border-b-2 transition-colors cursor-pointer ${activeTab === "gastos" ? "border-corporate-blue text-corporate-blue" : (theme === 'light' ? 'border-transparent text-slate-500 hover:text-slate-800' : 'border-transparent text-slate-400 hover:text-white')}`}
          >
            3. Cargos Logística{totalCargosLogisticaBruto > 0 ? ` (${fmt(totalCargosLogisticaBruto)})` : ""}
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
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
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
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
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
              <div className={`border rounded-xl overflow-x-auto shadow-lg ${theme === 'light' ? 'border-slate-200 bg-white' : 'border-dark-border bg-slate-950'}`}>
                <table className="w-full text-sm" style={{ minWidth: 560 }}>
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
                    {/* Total Precio Venta Neto (antes de cargos de logística) */}
                    <tr className="border-b font-bold text-base" style={{ borderColor: "var(--card-border)" }}>
                      <td className="px-4 py-3" style={{ color: "var(--heading-text)" }}>Total Precio Venta (Neto)</td>
                      <td className="px-4 py-3 text-right font-mono" style={{ color: "var(--heading-text)" }}>{fmt(retPrecioNetoBase)}</td>
                      <td className="px-4 py-3 text-right font-mono" style={{ color: "var(--heading-text)" }}>{fmt(comPrecioNetoBase)}</td>
                    </tr>
                    {/* Cargos de logística trasladados al cliente */}
                    {totalCargosLogisticaNeto > 0 && (
                      <tr className="border-b" style={{ borderColor: "var(--card-border)" }}>
                        <td className="px-4 py-3 text-corporate-orange font-semibold">+ Cargos Logística (a cliente)</td>
                        <td className="px-4 py-3 text-right font-mono text-corporate-orange">+{fmt(totalCargosLogisticaNeto)}</td>
                        <td className="px-4 py-3 text-right font-mono text-corporate-orange">+{fmt(totalCargosLogisticaNeto)}</td>
                      </tr>
                    )}
                    {/* Total facturado al cliente (Neto), con cargos incluidos */}
                    {totalCargosLogisticaNeto > 0 && (
                      <tr className="border-b font-bold text-base" style={{ borderColor: "var(--card-border)" }}>
                        <td className="px-4 py-3" style={{ color: "var(--heading-text)" }}>Total Facturado al Cliente (Neto)</td>
                        <td className="px-4 py-3 text-right font-mono" style={{ color: "var(--heading-text)" }}>{fmt(retPrecioNeto)}</td>
                        <td className="px-4 py-3 text-right font-mono" style={{ color: "var(--heading-text)" }}>{fmt(comPrecioNeto)}</td>
                      </tr>
                    )}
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

          {activeTab === "gastos" && (
            <div className="space-y-4">
              <div className="flex items-start gap-2 p-3 rounded-lg text-xs bg-corporate-orange/10 text-corporate-orange border border-corporate-orange/20">
                <Truck className="w-4 h-4 shrink-0 mt-0.5" />
                <p>
                  Estos cargos (traslado, combustible, set y pisos, revisión pre-compra, etc.) se ingresan en <strong>bruto (con IVA)</strong> y
                  se <strong>trasladan al cliente</strong>: se convierten a neto y se suman al precio neto final del vehículo, recalculando el
                  bruto automáticamente. No afectan el margen de Pompeyo. Son globales para todas las cotizaciones y quedan guardados hasta
                  que se actualicen aquí.
                </p>
              </div>

              {!canEditCharges && (
                <div className="flex items-start gap-2 p-3 rounded-lg text-xs bg-slate-500/10 text-slate-500 dark:text-slate-400 border border-slate-500/20">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <p>Solo Administrador o Jefatura pueden crear, editar o eliminar cargos. Tú puedes verlos, pero no modificarlos.</p>
                </div>
              )}

              {chargesLoading ? (
                <p className="text-xs" style={{ color: "var(--muted-text)" }}>Cargando cargos…</p>
              ) : (
                <div className="space-y-2">
                  {charges.map((c) => (
                    <div
                      key={c.id}
                      className={`flex items-center gap-3 p-3 rounded-xl border ${theme === 'light' ? 'bg-slate-50 border-slate-200' : 'bg-slate-900/10 border-dark-border'}`}
                    >
                      <input
                        type="text"
                        value={c.nombre}
                        onChange={(e) => handleChargeLocalChange(c.id, { nombre: e.target.value })}
                        onBlur={(e) => persistCharge(c.id, { nombre: e.target.value.trim() || "Nuevo Cargo" })}
                        placeholder="Nombre del cargo"
                        readOnly={!canEditCharges}
                        disabled={!canEditCharges}
                        className={`flex-1 rounded-lg px-3 py-2 text-sm outline-none border disabled:opacity-70 disabled:cursor-not-allowed ${theme === 'light' ? 'border-slate-300' : 'border-dark-border'}`}
                        style={{ background: "var(--input-bg)", color: "var(--input-text)" }}
                      />
                      <div className="flex flex-col items-end">
                        <label className={`text-[9px] uppercase font-bold ${theme === 'light' ? 'text-slate-500' : 'text-slate-400'}`}>$ Bruto</label>
                        <input
                          type="text"
                          value={formatInputMoney(Math.round(c.monto))}
                          onChange={(e) => handleChargeLocalChange(c.id, { monto: parseInputMoney(e.target.value) })}
                          onBlur={(e) => persistCharge(c.id, { monto: parseInputMoney(e.target.value) })}
                          disabled={!canEditCharges}
                          className={`w-40 rounded-lg px-3 py-2 font-mono text-sm text-right outline-none border disabled:opacity-70 disabled:cursor-not-allowed ${theme === 'light' ? 'border-slate-300' : 'border-dark-border'}`}
                          style={{ background: "var(--input-bg)", color: "var(--input-text)" }}
                        />
                      </div>
                      {canEditCharges && (
                        <button
                          onClick={() => setConfirmDeleteChargeId(c.id)}
                          className="p-2 text-slate-400 hover:text-red-500 transition-colors cursor-pointer"
                          title="Eliminar cargo"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ))}

                  {charges.length === 0 && (
                    <p className="text-xs italic" style={{ color: "var(--muted-text)" }}>
                      {canEditCharges
                        ? 'No hay cargos cargados. Usa "+ Nuevo Cargo" para agregar el primero (ej: Logística, Combustible, Set y Pisos…).'
                        : "No hay cargos cargados todavía."}
                    </p>
                  )}

                  {canEditCharges && (
                    <button
                      onClick={handleAddCharge}
                      className="flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-lg border border-dashed transition-colors cursor-pointer text-corporate-blue border-corporate-blue/40 hover:bg-corporate-blue/10"
                    >
                      <Plus className="w-4 h-4" /> Nuevo Cargo
                    </button>
                  )}

                  <div className={`flex justify-between items-center p-4 rounded-xl border font-bold ${theme === 'light' ? 'bg-slate-100 border-slate-200' : 'bg-slate-900/30 border-dark-border'}`}>
                    <span style={{ color: "var(--heading-text)" }}>Total Cargos Logística</span>
                    <span className="font-mono text-corporate-orange text-right">
                      {fmt(totalCargosLogisticaBruto)} bruto
                      <span className="block text-xs font-normal opacity-60">({fmt(totalCargosLogisticaNeto)} neto)</span>
                    </span>
                  </div>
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

      {confirmDeleteChargeId && (
        <ConfirmModal
          message="¿Eliminar este cargo de logística? Se quitará para todas las cotizaciones que usen el cotizador."
          onConfirm={() => handleDeleteCharge(confirmDeleteChargeId)}
          onCancel={() => setConfirmDeleteChargeId(null)}
        />
      )}
    </div>
  );
}
