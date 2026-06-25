"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  X,
  FileText,
  ChevronDown,
  Info,
  Calculator,
  RefreshCw,
} from "lucide-react";
import { useTheme } from "@/components/ThemeProvider";
import {
  calcularImpuestoVerde,
  calcularPermisoCirculacionNuevo,
  defaultSoapPorTipo,
  fmtCLP,
  UTM_ENERO_2026,
  UTM_MES_ACTUAL,
  DEFAULT_INSCRIPCION,
  DEFAULT_CONTRATO_TAG,
  DEFAULT_TRAMITES,
} from "@/lib/utils/tramitesCalculator";

// ─── Tipos ─────────────────────────────────────────────────────────────────
interface VehicleOption {
  id: string;
  marca: string;
  modelo: string;
  version?: string | null;
  tipo?: string | null;
  precioUnitarioNet: number; // CLP neto negociado
  precioLista: number;
}

interface CalculadoraTramitesModalProps {
  isOpen: boolean;
  onClose: () => void;
  vehicles: VehicleOption[];
}

// ─── Helpers ────────────────────────────────────────────────────────────────
const MES_ACTUAL = new Date().getMonth() + 1; // 1-12

function parseMoney(str: string): number {
  const clean = str.replace(/\./g, "").replace(/[^\d]/g, "");
  return parseInt(clean, 10) || 0;
}

function formatInput(n: number): string {
  if (n === 0) return "";
  return new Intl.NumberFormat("es-CL").format(n);
}

function parseInput(s: string): number {
  return parseInt(s.replace(/\./g, "").replace(/[^\d]/g, ""), 10) || 0;
}

// ─── Componente Campo ───────────────────────────────────────────────────────
interface FieldProps {
  label: string;
  value: string;
  onChange?: (v: string) => void;
  readOnly?: boolean;
  prefix?: string;
  highlight?: "blue" | "green" | "orange" | "purple";
  small?: boolean;
  hint?: string;
}

function Field({ label, value, onChange, readOnly, prefix = "$", highlight, small, hint }: FieldProps) {
  const { theme } = useTheme();
  const highlightClasses: Record<string, string> = {
    blue: theme === "light" ? "bg-blue-50 border-blue-200 text-blue-900" : "bg-blue-500/10 border-blue-500/30 text-blue-300",
    green: theme === "light" ? "bg-emerald-50 border-emerald-200 text-emerald-900" : "bg-emerald-500/10 border-emerald-500/30 text-emerald-300",
    orange: theme === "light" ? "bg-orange-50 border-orange-200 text-orange-900" : "bg-orange-500/10 border-orange-500/30 text-orange-300",
    purple: theme === "light" ? "bg-purple-50 border-purple-200 text-purple-900" : "bg-purple-500/10 border-purple-500/30 text-purple-300",
  };

  const baseInputClass = `w-full rounded-lg px-3 py-2 font-mono text-sm outline-none border transition-colors ${
    highlight ? highlightClasses[highlight] : ""
  }`;

  return (
    <div className={small ? "" : "flex flex-col gap-1"}>
      <label
        className={`block font-bold uppercase tracking-wider ${small ? "text-[9px]" : "text-[10px]"}`}
        style={{ color: "var(--muted-text)" }}
      >
        {label}
        {hint && (
          <span className="ml-1 font-normal normal-case tracking-normal" style={{ color: "var(--muted-text)", opacity: 0.7 }}>
            ({hint})
          </span>
        )}
      </label>
      <div className="relative">
        {prefix && (
          <span
            className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold pointer-events-none"
            style={{ color: "var(--muted-text)" }}
          >
            {prefix}
          </span>
        )}
        <input
          type="text"
          value={value}
          readOnly={readOnly}
          onChange={onChange ? (e) => onChange(e.target.value) : undefined}
          className={`${baseInputClass} ${prefix ? "pl-7" : ""} ${readOnly ? "cursor-default" : ""}`}
          style={
            !highlight
              ? {
                  background: readOnly ? "var(--table-header-bg)" : "var(--input-bg)",
                  color: "var(--card-text)",
                  borderColor: "var(--card-border)",
                }
              : undefined
          }
        />
      </div>
    </div>
  );
}

// ─── Modal principal ────────────────────────────────────────────────────────
export default function CalculadoraTramitesModal({
  isOpen,
  onClose,
  vehicles,
}: CalculadoraTramitesModalProps) {
  const { theme } = useTheme();

  // ── Selección de vehículo ──────────────────────────────────────────────
  const [selectedIdx, setSelectedIdx] = useState(0);
  const vehicle = vehicles[selectedIdx] ?? vehicles[0];

  // ── Configuración UTM (editable) ───────────────────────────────────────
  const [utmEnero, setUtmEnero] = useState(UTM_ENERO_2026);
  const [utmActual, setUtmActual] = useState(UTM_MES_ACTUAL);
  const [mesFactura, setMesFactura] = useState(MES_ACTUAL);

  // ── Datos del vehículo (autocompletados, editables) ────────────────────
  const [codigoCIT, setCodigoCIT] = useState("");
  const [rendimientoUrbano, setRendimientoUrbano] = useState<number | "">(0);
  const [emisionesNox, setEmisionesNox] = useState<number | "">(0);
  const [cargaUtilKg, setCargaUtilKg] = useState(0);

  // ── Valor Factura ──────────────────────────────────────────────────────
  // Precargado desde el precio negociado del vehículo
  const [valorBrutoStr, setValorBrutoStr] = useState("");
  const [permisoOverride, setPermisoOverride] = useState<number | null>(null);
  const [impVerdeOverride, setImpVerdeOverride] = useState<number | null>(null);

  // ── Costos fijos (editables) ────────────────────────────────────────────
  const [contratoTag, setContratoTag] = useState(DEFAULT_CONTRATO_TAG);
  const [inscripcion, setInscripcion] = useState(DEFAULT_INSCRIPCION);
  const [soap, setSoap] = useState(0);
  const [tramites, setTramites] = useState(DEFAULT_TRAMITES);

  // ── Mostrar configuración UTM ──────────────────────────────────────────
  const [showConfig, setShowConfig] = useState(false);

  // Precargar cuando cambia el vehículo seleccionado
  useEffect(() => {
    if (!vehicle) return;
    const bruto = Math.round((vehicle.precioUnitarioNet || vehicle.precioLista || 0) * 1.19);
    setValorBrutoStr(bruto > 0 ? formatInput(bruto) : "");
    setSoap(defaultSoapPorTipo(vehicle.tipo || ""));
    setCodigoCIT("");
    setRendimientoUrbano(0);
    setEmisionesNox(0);
    setPermisoOverride(null);
    setImpVerdeOverride(null);
  }, [selectedIdx, vehicle]);

  useEffect(() => {
    if (!isOpen) return;
    setSelectedIdx(0);
  }, [isOpen]);

  if (!isOpen) return null;

  // ── Cálculos derivados ─────────────────────────────────────────────────
  const valorBruto = parseMoney(valorBrutoStr);
  const valorNeto = valorBruto > 0 ? Math.round(valorBruto / 1.19) : 0;

  const impVerdeCalculado = calcularImpuestoVerde({
    rendimientoUrbano: typeof rendimientoUrbano === "number" ? rendimientoUrbano : 0,
    emisionesNox: typeof emisionesNox === "number" ? emisionesNox : 0,
    valorFacturaNeto: valorNeto,
    utmMesActual: utmActual,
    tipoVehiculo: vehicle?.tipo || "",
    cargaUtilKg,
  });

  const permisoCalculado = calcularPermisoCirculacionNuevo({
    valorFacturaNeto: valorNeto,
    utmEnero,
    mesFactura,
    tipoVehiculo: vehicle?.tipo || "",
  });

  const permisoFinal = permisoOverride ?? permisoCalculado;
  const impVerdeFinal = impVerdeOverride ?? impVerdeCalculado;

  const totalTramites =
    permisoFinal + impVerdeFinal + contratoTag + inscripcion + soap + tramites;

  // ── helpers de UI ──────────────────────────────────────────────────────
  const isDark = theme !== "light";
  const sectionClass = `rounded-xl border p-4 space-y-3 ${
    isDark
      ? "bg-slate-900/30 border-dark-border"
      : "bg-slate-50 border-slate-200"
  }`;
  const labelClass = `text-[10px] font-bold uppercase tracking-wider ${
    isDark ? "text-slate-400" : "text-slate-500"
  }`;
  const inputClass = `w-full rounded-lg px-3 py-2 font-mono text-sm outline-none border transition-colors ${
    isDark
      ? "bg-slate-900/50 border-dark-border text-white"
      : "bg-white border-slate-300 text-slate-800"
  }`;
  const roInputClass = `${inputClass} ${isDark ? "bg-slate-800/40 text-slate-300" : "bg-slate-100 text-slate-600"}`;

  const MESES = [
    "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
    "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre",
  ];

  function NumInput({
    label,
    value,
    onChange,
    suffix = "",
    hint,
  }: {
    label: string;
    value: number | string;
    onChange: (v: number) => void;
    suffix?: string;
    hint?: string;
  }) {
    return (
      <div className="flex flex-col gap-1">
        <label className={labelClass}>
          {label}
          {hint && <span className="ml-1 font-normal normal-case tracking-normal opacity-70">{hint}</span>}
        </label>
        <div className="relative">
          <input
            type="text"
            value={value === 0 || value === "" ? "" : formatInput(typeof value === "number" ? value : 0)}
            placeholder="0"
            onChange={(e) => onChange(parseInput(e.target.value))}
            className={inputClass}
          />
          {suffix && (
            <span
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-bold pointer-events-none"
              style={{ color: "var(--muted-text)" }}
            >
              {suffix}
            </span>
          )}
        </div>
      </div>
    );
  }

  function MoneyInput({
    label,
    value,
    onChange,
    highlight,
    hint,
  }: {
    label: string;
    value: number;
    onChange: (v: number) => void;
    highlight?: "blue" | "green" | "orange" | "purple";
    hint?: string;
  }) {
    const highlightMap: Record<string, string> = {
      blue: isDark ? "bg-blue-500/10 border-blue-500/30 text-blue-300" : "bg-blue-50 border-blue-200 text-blue-900",
      green: isDark ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300" : "bg-emerald-50 border-emerald-200 text-emerald-900",
      orange: isDark ? "bg-orange-500/10 border-orange-500/30 text-orange-300" : "bg-orange-50 border-orange-200 text-orange-900",
      purple: isDark ? "bg-purple-500/10 border-purple-500/30 text-purple-300" : "bg-purple-50 border-purple-200 text-purple-900",
    };

    return (
      <div className="flex flex-col gap-1">
        <label className={labelClass}>
          {label}
          {hint && (
            <span className="ml-1 font-normal normal-case tracking-normal opacity-70">{hint}</span>
          )}
        </label>
        <div className="relative">
          <span
            className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold pointer-events-none"
            style={{ color: "var(--muted-text)" }}
          >
            $
          </span>
          <input
            type="text"
            value={value === 0 ? "" : formatInput(value)}
            placeholder="0"
            onChange={(e) => onChange(parseInput(e.target.value))}
            className={`w-full rounded-lg pl-7 pr-3 py-2 font-mono text-sm outline-none border transition-colors ${
              highlight ? highlightMap[highlight] : inputClass
            }`}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 animate-in fade-in duration-200">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />

      <div
        className="relative w-full max-w-3xl max-h-[95vh] rounded-2xl shadow-2xl flex flex-col overflow-hidden"
        style={{
          background: "var(--card-bg)",
          color: "var(--card-text)",
          border: "1px solid var(--card-border)",
        }}
      >
        {/* ── Header ─────────────────────────────────────────────────── */}
        <div
          className="flex items-center justify-between px-6 py-4 border-b shrink-0"
          style={{ borderColor: "var(--card-border)", background: "var(--table-header-bg)" }}
        >
          <div className="flex items-center gap-3">
            <div className="p-2 bg-corporate-orange/10 rounded-lg border border-corporate-orange/20">
              <FileText className="w-5 h-5 text-corporate-orange" />
            </div>
            <div>
              <h2
                className="text-lg font-bold tracking-tight"
                style={{ color: "var(--heading-text)" }}
              >
                Calculadora de Trámites
              </h2>
              <p className="text-xs" style={{ color: "var(--muted-text)" }}>
                Estimación de gastos de inscripción y trámites — Chile
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowConfig((v) => !v)}
              title="Configurar UTM y mes de factura"
              className={`p-2 rounded-lg transition-colors text-xs flex items-center gap-1.5 font-semibold ${
                showConfig
                  ? "bg-corporate-blue/20 text-corporate-blueLight"
                  : isDark
                  ? "hover:bg-slate-700/40 text-slate-400 hover:text-white"
                  : "hover:bg-slate-100 text-slate-500 hover:text-slate-800"
              }`}
            >
              <RefreshCw className="w-3.5 h-3.5" />
              UTM
            </button>
            <button
              onClick={onClose}
              className={`p-2 rounded-lg transition-colors ${
                isDark ? "hover:bg-slate-700/40 text-slate-400 hover:text-white" : "hover:bg-slate-100 text-slate-500"
              }`}
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* ── Config UTM (plegable) ───────────────────────────────────── */}
        {showConfig && (
          <div
            className="px-6 py-3 border-b flex flex-wrap gap-4 items-end"
            style={{ borderColor: "var(--card-border)", background: "var(--table-header-bg)" }}
          >
            <div className="flex flex-col gap-1">
              <label className={labelClass}>UTM Enero {new Date().getFullYear()} (Permiso Circ.)</label>
              <input
                type="text"
                value={formatInput(utmEnero)}
                onChange={(e) => setUtmEnero(parseInput(e.target.value) || UTM_ENERO_2026)}
                className={`${inputClass} w-44`}
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className={labelClass}>UTM Mes Actual (Imp. Verde)</label>
              <input
                type="text"
                value={formatInput(utmActual)}
                onChange={(e) => setUtmActual(parseInput(e.target.value) || UTM_MES_ACTUAL)}
                className={`${inputClass} w-44`}
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className={labelClass}>Mes de Factura</label>
              <select
                value={mesFactura}
                onChange={(e) => setMesFactura(parseInt(e.target.value))}
                className={`${inputClass} w-40`}
                style={{ background: "var(--input-bg)", color: "var(--input-text)" }}
              >
                {MESES.map((m, i) => (
                  <option key={i + 1} value={i + 1}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {/* ── Selector de vehículo ─────────────────────────────────────── */}
        {vehicles.length > 1 && (
          <div
            className="px-6 py-3 border-b flex items-center gap-3"
            style={{ borderColor: "var(--card-border)" }}
          >
            <label className={`${labelClass} shrink-0`}>Vehículo:</label>
            <div className="relative flex-1 max-w-sm">
              <select
                value={selectedIdx}
                onChange={(e) => setSelectedIdx(parseInt(e.target.value))}
                className={`${inputClass} appearance-none pr-8`}
                style={{ background: "var(--input-bg)", color: "var(--input-text)" }}
              >
                {vehicles.map((v, i) => (
                  <option key={v.id} value={i}>
                    {[v.marca, v.modelo, v.version].filter(Boolean).join(" ")}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" style={{ color: "var(--muted-text)" }} />
            </div>
          </div>
        )}

        {/* ── Cuerpo scrollable ───────────────────────────────────────── */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5 custom-scrollbar">

          {/* Sección 1 — Datos del Vehículo */}
          <div className={sectionClass}>
            <p className={`text-[10px] font-black uppercase tracking-widest mb-1 ${isDark ? "text-slate-500" : "text-slate-400"}`}>
              Datos del Vehículo
            </p>
            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1">
                <label className={labelClass}>Marca</label>
                <input readOnly value={vehicle?.marca || "—"} className={roInputClass} />
              </div>
              <div className="flex flex-col gap-1">
                <label className={labelClass}>Modelo / Versión</label>
                <input
                  readOnly
                  value={[vehicle?.modelo, vehicle?.version].filter(Boolean).join(" — ") || "—"}
                  className={roInputClass}
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className={labelClass}>Tipo de Vehículo</label>
                <input readOnly value={vehicle?.tipo || "—"} className={roInputClass} />
              </div>
              <div className="flex flex-col gap-1">
                <label className={labelClass}>Código CIT</label>
                <input
                  type="text"
                  value={codigoCIT}
                  onChange={(e) => setCodigoCIT(e.target.value.toUpperCase())}
                  placeholder="Ej: 001723-K"
                  className={inputClass}
                />
              </div>
            </div>
          </div>

          {/* Sección 2 — Valores Base */}
          <div className={sectionClass}>
            <p className={`text-[10px] font-black uppercase tracking-widest mb-1 ${isDark ? "text-slate-500" : "text-slate-400"}`}>
              Valores Base
            </p>
            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1">
                <label className={labelClass}>Valor Factura Bruto</label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold pointer-events-none" style={{ color: "var(--muted-text)" }}>$</span>
                  <input
                    type="text"
                    value={valorBrutoStr}
                    onChange={(e) => {
                      setValorBrutoStr(e.target.value);
                      setPermisoOverride(null);
                      setImpVerdeOverride(null);
                    }}
                    onBlur={(e) => {
                      const n = parseMoney(e.target.value);
                      setValorBrutoStr(n > 0 ? formatInput(n) : "");
                    }}
                    placeholder="0"
                    className={`${inputClass} pl-7`}
                  />
                </div>
              </div>
              <div className="flex flex-col gap-1">
                <label className={labelClass}>Valor Factura Neto (Bruto / 1,19)</label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold pointer-events-none" style={{ color: "var(--muted-text)" }}>$</span>
                  <input
                    readOnly
                    value={valorNeto > 0 ? formatInput(valorNeto) : ""}
                    placeholder="Calculado automáticamente"
                    className={`${roInputClass} pl-7`}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Sección 3 — Datos CIT para cálculo de impuestos */}
          <div className={sectionClass}>
            <div className="flex items-center gap-2 mb-1">
              <p className={`text-[10px] font-black uppercase tracking-widest ${isDark ? "text-slate-500" : "text-slate-400"}`}>
                Datos CIT (Impuesto Verde)
              </p>
              <div className="group relative">
                <Info className="w-3.5 h-3.5 text-slate-500 cursor-help" />
                <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-64 p-2 rounded-lg text-xs bg-slate-800 text-slate-200 shadow-xl opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-10">
                  Obtén los valores de Rendimiento Urbano y Emisiones NOx desde el Código CIT en el registro técnico del vehículo (SII / MINVU).
                </div>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="flex flex-col gap-1">
                <label className={labelClass}>Rendimiento Urbano</label>
                <div className="relative">
                  <input
                    type="number"
                    min="0"
                    step="0.1"
                    value={rendimientoUrbano === 0 ? "" : rendimientoUrbano}
                    onChange={(e) => {
                      setRendimientoUrbano(parseFloat(e.target.value) || 0);
                      setImpVerdeOverride(null);
                    }}
                    placeholder="Ej: 12.5"
                    className={`${inputClass} pr-14`}
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-bold pointer-events-none" style={{ color: "var(--muted-text)" }}>km/L</span>
                </div>
              </div>
              <div className="flex flex-col gap-1">
                <label className={labelClass}>Emisiones NOx</label>
                <div className="relative">
                  <input
                    type="number"
                    min="0"
                    step="0.001"
                    value={emisionesNox === 0 ? "" : emisionesNox}
                    onChange={(e) => {
                      setEmisionesNox(parseFloat(e.target.value) || 0);
                      setImpVerdeOverride(null);
                    }}
                    placeholder="Ej: 0.028"
                    className={`${inputClass} pr-14`}
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-bold pointer-events-none" style={{ color: "var(--muted-text)" }}>g/km</span>
                </div>
              </div>
              <div className="flex flex-col gap-1">
                <label className={labelClass}>Carga útil (veh. comercial)</label>
                <div className="relative">
                  <input
                    type="number"
                    min="0"
                    step="100"
                    value={cargaUtilKg === 0 ? "" : cargaUtilKg}
                    onChange={(e) => {
                      setCargaUtilKg(parseInt(e.target.value) || 0);
                      setImpVerdeOverride(null);
                    }}
                    placeholder="> 2000 = exento"
                    className={`${inputClass} pr-8`}
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-bold pointer-events-none" style={{ color: "var(--muted-text)" }}>kg</span>
                </div>
              </div>
            </div>
          </div>

          {/* Sección 4 — Cálculo de Impuestos */}
          <div className={sectionClass}>
            <p className={`text-[10px] font-black uppercase tracking-widest mb-1 ${isDark ? "text-slate-500" : "text-slate-400"}`}>
              Cálculo de Impuestos
            </p>
            <div className="grid grid-cols-2 gap-3">
              {/* Permiso de Circulación */}
              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between">
                  <label className={labelClass}>
                    Valor Permiso Circulación
                    <span className="ml-1 font-normal normal-case tracking-normal opacity-70">
                      (calculado · mes {MESES[mesFactura - 1]})
                    </span>
                  </label>
                  {permisoOverride !== null && (
                    <button
                      onClick={() => setPermisoOverride(null)}
                      className="text-[9px] text-corporate-blue hover:underline"
                    >
                      Recalcular
                    </button>
                  )}
                </div>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold pointer-events-none" style={{ color: "var(--muted-text)" }}>$</span>
                  <input
                    type="text"
                    value={permisoFinal > 0 ? formatInput(permisoFinal) : ""}
                    onChange={(e) => setPermisoOverride(parseInput(e.target.value) || 0)}
                    placeholder={permisoCalculado > 0 ? formatInput(permisoCalculado) : "Ingresa valor factura"}
                    className={`w-full rounded-lg pl-7 pr-3 py-2 font-mono text-sm outline-none border transition-colors ${
                      isDark
                        ? "bg-blue-500/10 border-blue-500/30 text-blue-300"
                        : "bg-blue-50 border-blue-200 text-blue-900"
                    }`}
                  />
                </div>
                {permisoCalculado === 0 && valorNeto > 0 && (
                  <p className="text-[10px] text-emerald-500 font-semibold">Exento (Ley 21.505)</p>
                )}
              </div>

              {/* Impuesto Verde */}
              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between">
                  <label className={labelClass}>
                    Valor Impuesto Verde
                    <span className="ml-1 font-normal normal-case tracking-normal opacity-70">
                      (Ley 20.780)
                    </span>
                  </label>
                  {impVerdeOverride !== null && (
                    <button
                      onClick={() => setImpVerdeOverride(null)}
                      className="text-[9px] text-corporate-blue hover:underline"
                    >
                      Recalcular
                    </button>
                  )}
                </div>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold pointer-events-none" style={{ color: "var(--muted-text)" }}>$</span>
                  <input
                    type="text"
                    value={impVerdeFinal > 0 ? formatInput(impVerdeFinal) : ""}
                    onChange={(e) => setImpVerdeOverride(parseInput(e.target.value) || 0)}
                    placeholder={
                      (rendimientoUrbano && emisionesNox)
                        ? (impVerdeCalculado > 0 ? formatInput(impVerdeCalculado) : "Exento")
                        : "Ingresa rendimiento y NOx"
                    }
                    className={`w-full rounded-lg pl-7 pr-3 py-2 font-mono text-sm outline-none border transition-colors ${
                      isDark
                        ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                        : "bg-emerald-50 border-emerald-200 text-emerald-900"
                    }`}
                  />
                </div>
                {impVerdeCalculado === 0 && rendimientoUrbano && emisionesNox && (
                  <p className="text-[10px] text-emerald-500 font-semibold">Exento (eléctrico)</p>
                )}
              </div>
            </div>
          </div>

          {/* Sección 5 — Trámites con Costo Fijo */}
          <div className={sectionClass}>
            <p className={`text-[10px] font-black uppercase tracking-widest mb-1 ${isDark ? "text-slate-500" : "text-slate-400"}`}>
              Trámites y Gastos Fijos
            </p>
            <div className="grid grid-cols-2 gap-3">
              <MoneyInput
                label="Contrato TAG"
                value={contratoTag}
                onChange={setContratoTag}
              />
              <MoneyInput
                label="Inscripción"
                value={inscripcion}
                onChange={setInscripcion}
              />
              <MoneyInput
                label="Seguro Obligatorio (SOAP)"
                value={soap}
                onChange={setSoap}
                hint={vehicle?.tipo || undefined}
              />
              <MoneyInput
                label="Trámites (gastos administrativos)"
                value={tramites}
                onChange={setTramites}
              />
            </div>
          </div>
        </div>

        {/* ── Footer: Total ───────────────────────────────────────────── */}
        <div
          className="px-6 py-4 border-t shrink-0"
          style={{ borderColor: "var(--card-border)", background: "var(--table-header-bg)" }}
        >
          {/* Desglose rápido */}
          <div className="grid grid-cols-3 gap-x-6 gap-y-1 mb-4 text-xs">
            {[
              { label: "Permiso Circulación", value: permisoFinal },
              { label: "Impuesto Verde", value: impVerdeFinal },
              { label: "Contrato TAG", value: contratoTag },
              { label: "Inscripción", value: inscripcion },
              { label: "SOAP", value: soap },
              { label: "Trámites", value: tramites },
            ].map(({ label, value }) => (
              <div key={label} className="flex justify-between gap-2">
                <span style={{ color: "var(--muted-text)" }}>{label}</span>
                <span className="font-mono font-semibold" style={{ color: "var(--card-text)" }}>
                  {fmtCLP(value)}
                </span>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest" style={{ color: "var(--muted-text)" }}>
                Total Trámites TMDP
              </p>
              <p
                className="text-2xl font-black font-mono mt-0.5"
                style={{ color: "var(--heading-text)" }}
              >
                {fmtCLP(totalTramites)}
              </p>
              {valorBruto > 0 && (
                <p className="text-[10px] mt-0.5" style={{ color: "var(--muted-text)" }}>
                  {((totalTramites / valorBruto) * 100).toFixed(2)}% del valor de factura bruto
                </p>
              )}
            </div>
            <button
              onClick={onClose}
              className="px-6 py-2.5 text-sm font-semibold hover:text-corporate-blue transition-colors cursor-pointer"
              style={{ color: "var(--muted-text)" }}
            >
              Cerrar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
