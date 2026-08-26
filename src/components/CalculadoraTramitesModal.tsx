"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  X,
  FileText,
  ChevronDown,
  Info,
  RefreshCw,
  CheckCircle,
  Loader2,
  MessageSquarePlus,
} from "lucide-react";
import { useTheme } from "@/components/ThemeProvider";
import {
  calcularImpuestoVerde,
  calcularPermisoCirculacionNuevo,
  defaultSoapPorTipo,
  fmtCLP,
  UTM_BASE_PERMISO,
  UTM_MES_ACTUAL,
  DEFAULT_INSCRIPCION,
  DEFAULT_CONTRATO_TAG,
  DEFAULT_TRAMITES,
  DEFAULT_SOAP_AUTO,
  tipoEsVehiculoComercial,
} from "@/lib/utils/tramitesCalculator";

// ─── Tipos ──────────────────────────────────────────────────────────────────
interface PriceEntry {
  id: string;
  marca: string;
  version: string;        // modelo/versión
  codigoRef: string | null; // CIT
  precioConIva: number;
  precioSinIva: number;
  tipo?: string;          // "Pasajero" | "Comercial" (desde hoja del Excel)
}

interface HomologRecord {
  cit: string;
  noxGrKm: number | null;
  rendimiento: number | null;
  cargaKg: number | null;
  tipo: string;
  modelo: string;
}

interface CalculadoraTramitesModalProps {
  isOpen: boolean;
  onClose: () => void;
  onPegarComentario?: (texto: string) => void; // callback para insertar resumen en la cotización
  // Props opcionales para precargar desde una cotización abierta
  initialMarca?: string;
  initialModelo?: string;
  initialCIT?: string;
  initialNeto?: number;
  initialTipo?: string;
  // Modalidad Cotización
  quoteVehicles?: any[];
  onSaveVehicleTramites?: (vehicleId: string, tramitesData: any, totalTramites: number) => void;
}

// ─── Helpers ────────────────────────────────────────────────────────────────
function parseMoney(str: string): number {
  return parseInt(str.replace(/\./g, "").replace(/[^\d]/g, ""), 10) || 0;
}

function formatInput(n: number): string {
  if (n === 0) return "";
  return new Intl.NumberFormat("es-CL").format(n);
}

function parseInput(s: string): number {
  return parseInt(s.replace(/\./g, "").replace(/[^\d]/g, ""), 10) || 0;
}

// ─── Modal principal ─────────────────────────────────────────────────────────
interface MoneyInputProps {
  label: string;
  value: number;
  onChange: (v: number) => void;
  highlight?: "blue" | "green";
  hint?: string;
  isDark: boolean;
  labelClass: string;
  inputClass: string;
}

function MoneyInput({
  label,
  value,
  onChange,
  highlight,
  hint,
  isDark,
  labelClass,
  inputClass,
}: MoneyInputProps) {
  const [localVal, setLocalVal] = useState(value === 0 ? "" : formatInput(value));

  useEffect(() => {
    if (parseInput(localVal) !== value) {
      setLocalVal(value === 0 ? "" : formatInput(value));
    }
  }, [value, localVal]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    setLocalVal(raw);
    onChange(parseInput(raw));
  };

  const handleBlur = () => {
    const parsed = parseInput(localVal);
    setLocalVal(parsed === 0 ? "" : formatInput(parsed));
  };

  const hi: Record<string, string> = {
    blue:  isDark ? "bg-blue-500/10 border-blue-500/30 text-blue-300" : "bg-blue-50 border-blue-200 text-blue-900",
    green: isDark ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300" : "bg-emerald-50 border-emerald-200 text-emerald-900",
  };
  return (
    <div className="flex flex-col gap-1">
      <label className={labelClass}>
        {label}
        {hint && <span className="ml-1 font-normal normal-case tracking-normal opacity-70">({hint})</span>}
      </label>
      <div className="relative">
        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold pointer-events-none" style={{ color: "var(--muted-text)" }}>$</span>
        <input
          type="text"
          value={localVal}
          placeholder="0"
          onChange={handleChange}
          onBlur={handleBlur}
          className={`w-full rounded-lg pl-7 pr-3 py-2 font-mono text-sm outline-none border transition-colors ${highlight ? hi[highlight] : inputClass}`}
        />
      </div>
    </div>
  );
}

export default function CalculadoraTramitesModal({
  isOpen,
  onClose,
  onPegarComentario,
  initialMarca,
  initialModelo,
  initialCIT,
  initialNeto,
  initialTipo,
  quoteVehicles = [],
  onSaveVehicleTramites,
}: CalculadoraTramitesModalProps) {
  const { theme } = useTheme();
  const isDark = theme !== "light";

  // ── Modalidad Cotización ───────────────────────────────────────────────
  const isQuoteMode = quoteVehicles.length > 0;
  const [selectedQuoteVehicleId, setSelectedQuoteVehicleId] = useState<string | null>(null);

  // ── Price list state ───────────────────────────────────────────────────
  const [priceEntries, setPriceEntries] = useState<PriceEntry[]>([]);
  const [loadingPrices, setLoadingPrices] = useState(false);
  const [selectedMarca, setSelectedMarca] = useState(initialMarca ?? "");
  const [selectedVersion, setSelectedVersion] = useState(initialModelo ?? "");

  // ── Datos CIT / homologación ────────────────────────────────────────────
  const [codigoCIT, setCodigoCIT]         = useState(initialCIT ?? "");
  const [rendimientoUrbano, setRendimientoUrbano] = useState<number>(0);
  const [emisionesNox, setEmisionesNox]   = useState<number>(0);
  const [cargaUtilKg, setCargaUtilKg]     = useState(0);
  const [tipoVehiculo, setTipoVehiculo]   = useState(initialTipo ?? "");
  const [loadingHomolog, setLoadingHomolog] = useState(false);
  const [homologFound, setHomologFound]   = useState<boolean | null>(null);

  // ── UTM / mes ──────────────────────────────────────────────────────────
  const [utmBase, setUtmBase]       = useState(UTM_BASE_PERMISO);
  const [utmActual, setUtmActual]   = useState(UTM_MES_ACTUAL);
  const [mesFactura, setMesFactura] = useState(new Date().getMonth() + 1);
  const [showConfig, setShowConfig] = useState(false);

  // ── Valores base ───────────────────────────────────────────────────────
  const [valorBrutoStr, setValorBrutoStr] = useState(
    initialNeto ? formatInput(Math.round(initialNeto * 1.19)) : ""
  );
  const [valorNetoStr, setValorNetoStr] = useState(
    initialNeto ? formatInput(initialNeto) : ""
  );
  const [permisoOverride, setPermisoOverride] = useState<number | null>(null);
  const [impVerdeOverride, setImpVerdeOverride] = useState<number | null>(null);

  // Local string states to handle active editing without losing cursor position
  const [permisoOverrideStr, setPermisoOverrideStr] = useState("");
  const [permisoInputFocused, setPermisoInputFocused] = useState(false);
  const [impVerdeOverrideStr, setImpVerdeOverrideStr] = useState("");
  const [impVerdeInputFocused, setImpVerdeInputFocused] = useState(false);

  const [utmBaseStr, setUtmBaseStr] = useState("");
  const [utmBaseFocused, setUtmBaseFocused] = useState(false);
  const [utmActualStr, setUtmActualStr] = useState("");
  const [utmActualFocused, setUtmActualFocused] = useState(false);

  useEffect(() => {
    if (!utmBaseFocused) {
      setUtmBaseStr(formatInput(utmBase));
    }
  }, [utmBase, utmBaseFocused]);

  // (The UTM is now unified for new vehicles, so no need to auto-switch based on vehicle type)

  useEffect(() => {
    if (!utmActualFocused) {
      setUtmActualStr(formatInput(utmActual));
    }
  }, [utmActual, utmActualFocused]);

  // ── Costos fijos ───────────────────────────────────────────────────────
  const [contratoTag, setContratoTag] = useState(DEFAULT_CONTRATO_TAG);
  const [inscripcion, setInscripcion] = useState(DEFAULT_INSCRIPCION);
  const [soap, setSoap]               = useState(initialTipo ? defaultSoapPorTipo(initialTipo) : DEFAULT_SOAP_AUTO);
  const [tramites, setTramites]       = useState(DEFAULT_TRAMITES);

  // ── Cargar lista de precios al abrir ───────────────────────────────────
  useEffect(() => {
    if (!isOpen) return;
    setLoadingPrices(true);
    fetch("/api/price-lists?limit=5000")
      .then((r) => r.json())
      .then((d) => setPriceEntries(d.entries ?? []))
      .catch(() => {})
      .finally(() => setLoadingPrices(false));
  }, [isOpen]);

  // ── Marcas y modelos derivados ─────────────────────────────────────────
  const marcas = [...new Set(priceEntries.map((e) => e.marca))].sort();
  const modelos = priceEntries
    .filter((e) => e.marca === selectedMarca)
    .sort((a, b) => a.version.localeCompare(b.version));

  // ── Al seleccionar modelo: precargar precio + buscar CIT + homologación ─
  const prevCITRef = useRef<string>("");
  // true cuando el vehículo tenía trámites guardados manualmente (handleSelectQuoteVehicle):
  // evita que la búsqueda de homologación de abajo pise el SOAP/Impuesto Verde que el
  // usuario ya ajustó y guardó a mano — antes esta búsqueda corría igual justo después de
  // restaurar el valor guardado y lo dejaba de nuevo en el default del tipo de vehículo.
  const manualTramitesLoadedRef = useRef(false);
  useEffect(() => {
    if (!selectedVersion || !selectedMarca) return;
    const entry = priceEntries.find(
      (e) => e.marca === selectedMarca && e.version === selectedVersion
    );
    if (!entry) return;

    // Precarga precio bruto solo si NO estamos en modo cotización
    // (en modo cotización usamos el precio guardado de la línea)
    if (!isQuoteMode) {
      const bruto = Math.round(entry.precioConIva);
      setValorBrutoStr(bruto > 0 ? formatInput(bruto) : "");
      setPermisoOverride(null);
      setImpVerdeOverride(null);
    }

    const cit = entry.codigoRef?.trim() ?? "";
    // Solo sobreescribimos el CIT si no estamos en modo cotización, o si el vehículo no traía CIT
    if (!isQuoteMode || !codigoCIT) {
      setCodigoCIT(cit);
    }

    // Tipo desde la hoja del Excel (Pasajero / Comercial) — se sobrescribe si homologación tiene más detalle
    if (entry.tipo && (!isQuoteMode || !tipoVehiculo)) {
      setTipoVehiculo(entry.tipo);
      if (!manualTramitesLoadedRef.current) setSoap(defaultSoapPorTipo(entry.tipo));
    }

    // Usar el codigoRef como CIT si tiene formato real (alfanumérico con guion/letras),
    // de lo contrario igual intentamos buscar — el API tiene fallback por modelo.
    const citKey = cit || "__none__";
    if (citKey === prevCITRef.current) return;
    prevCITRef.current = citKey;

    // Busca datos de homologación:
    // 1° por CIT exacto, 2° fallback por nombre de modelo (version) si el CIT no es real
    setLoadingHomolog(true);
    setHomologFound(null);

    const params = new URLSearchParams();
    if (cit) params.set("cit", cit);
    params.set("version", selectedVersion);   // fallback por modelo
    if (selectedMarca) params.set("marca", selectedMarca);

    fetch(`/api/vehicle-homologacion?${params}`)
      .then((r) => r.json())
      .then((d: { record: HomologRecord | null; matchedBy?: string }) => {
        const rec = d.record;
        if (rec) {
          // Si se encontró por modelo (no por CIT), actualizar el CIT mostrado
          if (d.matchedBy === "modelo") setCodigoCIT(rec.cit);
          setRendimientoUrbano(rec.rendimiento ?? 0);
          setEmisionesNox(rec.noxGrKm ?? 0);
          setCargaUtilKg(rec.cargaKg ?? 0);
          // SII usa rendimiento=-1 y NOx=-1 para eléctricos (convertidos a null por el parser).
          // Si ambos son null, sobrescribir tipo con "Eléctrico".
          const tipoFinal = (rec.rendimiento === null && rec.noxGrKm === null)
            ? "Eléctrico"
            : (rec.tipo || "");
          if (tipoFinal) setTipoVehiculo(tipoFinal);
          if (!manualTramitesLoadedRef.current) {
            setSoap(defaultSoapPorTipo(tipoFinal));
            setImpVerdeOverride(null);
          }
          setHomologFound(true);
        } else {
          setRendimientoUrbano(0);
          setEmisionesNox(0);
          setCargaUtilKg(0);
          setHomologFound(false);
        }
      })
      .catch(() => setHomologFound(false))
      .finally(() => setLoadingHomolog(false));
  }, [selectedMarca, selectedVersion, priceEntries]);

  // ── Reset al cambiar de marca ──────────────────────────────────────────
  const handleMarcaChange = (marca: string) => {
    setSelectedMarca(marca);
    setSelectedVersion("");
    setCodigoCIT("");
    setRendimientoUrbano(0);
    setEmisionesNox(0);
    setCargaUtilKg(0);
    setTipoVehiculo("");
    setSoap(DEFAULT_SOAP_AUTO);
    setHomologFound(null);
    setValorBrutoStr("");
    setPermisoOverride(null);
    setImpVerdeOverride(null);
    prevCITRef.current = "";
  };

  if (!isOpen) return null;

  // ── Generar texto resumen para pegar en comentario ─────────────────────
  function generarResumen(): string {
    const encabezado = selectedMarca && selectedVersion
      ? `Trámites — ${selectedMarca} · ${selectedVersion}`
      : "Calculadora de Trámites";
    const citLine = codigoCIT ? `CIT: ${codigoCIT}` : "";
    const tipoLine = tipoVehiculo ? `Tipo: ${tipoVehiculo}` : "";
    const infoLine = [citLine, tipoLine].filter(Boolean).join(" | ");
    const valorLine = valorBruto > 0
      ? `Valor bruto: ${fmtCLP(valorBruto)} | Neto: ${fmtCLP(valorNeto)}`
      : "";

    const MESES_NOMBRES = ["Enero","Febrero","Marzo","Abril","Mayo","Junio","Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre"];
    const lineasImpuestos = [
      `  Permiso Circulación (${MESES_NOMBRES[mesFactura - 1]}): ${fmtCLP(permisoFinal)}`,
      rendimientoUrbano > 0
        ? `  Impuesto Verde:              ${impVerdeFinal > 0 ? fmtCLP(impVerdeFinal) : "Exento"}`
        : null,
    ].filter(Boolean).join("\n");

    const soapLabel = tipoVehiculo ? `SOAP (${tipoVehiculo})` : "SOAP";
    const lineasGastos = [
      `  Contrato TAG:   ${fmtCLP(contratoTag)}`,
      `  Inscripción:    ${fmtCLP(inscripcion)}`,
      `  ${soapLabel.padEnd(14)}: ${fmtCLP(soap)}`,
      `  Trámites Adm.:  ${fmtCLP(tramites)}`,
    ].join("\n");

    const pct = valorBruto > 0 ? ` (${((totalTramites / valorBruto) * 100).toFixed(2)}% del bruto)` : "";
    const totalLine = `TOTAL TRÁMITES: ${fmtCLP(totalTramites)}${pct}`;

    return [
      encabezado,
      infoLine,
      valorLine,
      "",
      "Impuestos:",
      lineasImpuestos,
      "",
      "Trámites y gastos:",
      lineasGastos,
      "",
      totalLine,
    ].filter((l) => l !== null).join("\n").replace(/\n{3,}/g, "\n\n").trim();
  }

  // ── Cálculos derivados ─────────────────────────────────────────────────
  const valorBruto = parseMoney(valorBrutoStr);
  const valorNeto  = valorBruto > 0 ? Math.round(valorBruto / 1.19) : 0;

  const impVerdeCalculado = calcularImpuestoVerde({
    rendimientoUrbano,
    emisionesNox,
    valorFacturaNeto: valorNeto,
    utmMesActual: utmActual,
    tipoVehiculo,
    cargaUtilKg,
  });

  const permisoCalculado = calcularPermisoCirculacionNuevo({
    valorFacturaNeto: valorNeto,
    utmBase,
    mesFactura,
    tipoVehiculo,
  });

  const permisoFinal   = permisoOverride  ?? permisoCalculado;
  const impVerdeFinal  = impVerdeOverride ?? impVerdeCalculado;
  const totalTramites  = permisoFinal + impVerdeFinal + contratoTag + inscripcion + soap + tramites;

  // ── Estilos compartidos ────────────────────────────────────────────────
  const sectionClass = `rounded-xl border p-4 space-y-3 ${
    isDark ? "bg-slate-900/30 border-dark-border" : "bg-slate-50 border-slate-200"
  }`;
  const labelClass = `text-[10px] font-bold uppercase tracking-wider ${isDark ? "text-slate-400" : "text-slate-500"}`;
  const inputClass = `w-full rounded-lg px-3 py-2 font-mono text-sm outline-none border transition-colors ${
    isDark ? "bg-slate-900/50 border-dark-border text-white" : "bg-white border-slate-300 text-slate-800"
  }`;
  const roInputClass = `${inputClass} ${isDark ? "bg-slate-800/40 text-slate-300" : "bg-slate-100 text-slate-600"}`;
  const selectClass = `${inputClass} appearance-none pr-8`;

  // ── Selección de Vehículo de Cotización ────────────────────────────────
  const handleSelectQuoteVehicle = (v: any) => {
    setSelectedQuoteVehicleId(v.id);
    setSelectedMarca(v.marca || "");
    setSelectedVersion(v.version || v.modelo || "");
    setCodigoCIT(v.vehicleSiiId || "");
    setTipoVehiculo(v.tipo || "");
    setSoap(defaultSoapPorTipo(v.tipo || ""));
    const bruto = v.precioUnitarioNet > 0 ? Math.round(v.precioUnitarioNet * 1.19) : 0;
    setValorNetoStr(v.precioUnitarioNet > 0 ? formatInput(v.precioUnitarioNet) : "");
    setValorBrutoStr(bruto > 0 ? formatInput(bruto) : "");
    setPermisoOverride(null);
    setImpVerdeOverride(null);
    prevCITRef.current = ""; // force homolog lookup
    manualTramitesLoadedRef.current = false;

    // Si el vehículo ya tiene trámites guardados, precargarlos.
    // OJO: usar chequeos de tipo (typeof === "number" / != null) y NO "truthy" —
    // un valor guardado a mano en $0 (ej. Impuesto Verde marcado exento manualmente)
    // es un 0 legítimo, y `if (t.impVerdeOverride)` lo trata como "no hay override"
    // por ser falsy, perdiéndolo silenciosamente al reabrir.
    if (v.calcConfig?.tramites) {
      const t = v.calcConfig.tramites;
      if (typeof t.permisoOverride === "number") setPermisoOverride(t.permisoOverride);
      if (typeof t.impVerdeOverride === "number") setImpVerdeOverride(t.impVerdeOverride);
      if (typeof t.contratoTag === "number") setContratoTag(t.contratoTag);
      if (typeof t.inscripcion === "number") setInscripcion(t.inscripcion);
      if (typeof t.soap === "number") setSoap(t.soap);
      if (typeof t.tramites === "number") setTramites(t.tramites);
      if (typeof t.mesFactura === "number") setMesFactura(t.mesFactura);
      // Ya se restauró SOAP/Impuesto Verde a mano: que la búsqueda de homologación
      // (dispara justo después, por el cambio de selectedMarca/selectedVersion) no
      // los vuelva a pisar con el default del tipo de vehículo.
      if (t.soap != null || t.impVerdeOverride != null) manualTramitesLoadedRef.current = true;
    }
  };

  return (
    <div className="fixed inset-0 z-[170] flex items-center justify-center p-0 sm:p-4 animate-in fade-in duration-200">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />

      <div
        className="relative w-full sm:max-w-3xl h-full sm:h-auto max-h-[100vh] sm:max-h-[95vh] sm:rounded-2xl shadow-2xl flex flex-col overflow-hidden"
        style={{ background: "var(--card-bg)", color: "var(--card-text)", border: "1px solid var(--card-border)" }}
      >
        {/* ── Header ────────────────────────────────────────────────────── */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-4 border-b shrink-0"
          style={{ borderColor: "var(--card-border)", background: "var(--table-header-bg)" }}>
          <div className="flex items-center gap-3">
            <div className="p-2 bg-[rgba(255,92,0,0.1)] rounded-lg border border-[rgba(255,92,0,0.2)]">
              <FileText className="w-5 h-5 text-[#ff5c00]" />
            </div>
            <div>
              <h2 className="text-lg font-bold tracking-tight" style={{ color: "var(--heading-text)" }}>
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
              title="Configurar valores UTM y mes de factura"
              className={`p-2 rounded-lg transition-colors text-xs flex items-center gap-1.5 font-semibold ${
                showConfig
                  ? "bg-corporate-blue/20 text-corporate-blueLight"
                  : isDark ? "hover:bg-slate-700/40 text-slate-400 hover:text-white" : "hover:bg-slate-100 text-slate-500 hover:text-slate-800"
              }`}
            >
              <RefreshCw className="w-3.5 h-3.5" /> UTM
            </button>
            <button
              onClick={onClose}
              className={`p-2 rounded-lg transition-colors ${isDark ? "hover:bg-slate-700/40 text-slate-400 hover:text-white" : "hover:bg-slate-100 text-slate-500"}`}
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* ── Config UTM (plegable) ──────────────────────────────────────── */}
        {showConfig && (
          <div className="px-6 py-3 border-b flex flex-wrap gap-4 items-end"
            style={{ borderColor: "var(--card-border)", background: "var(--table-header-bg)" }}>
            <div className="flex flex-col gap-1">
              <label className={labelClass}>UTM Base (Permiso Circ.)</label>
              <input
                type="text"
                value={utmBaseFocused ? utmBaseStr : formatInput(utmBase)}
                onFocus={() => { setUtmBaseFocused(true); setUtmBaseStr(formatInput(utmBase)); }}
                onChange={(e) => { setUtmBaseStr(e.target.value); setUtmBase(parseInput(e.target.value) || UTM_BASE_PERMISO); }}
                onBlur={() => { setUtmBaseFocused(false); setUtmBase(parseInput(utmBaseStr) || UTM_BASE_PERMISO); }}
                className={`${inputClass} w-44`}
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className={labelClass}>UTM Mes Actual (Imp. Verde)</label>
              <input
                type="text"
                value={utmActualFocused ? utmActualStr : formatInput(utmActual)}
                onFocus={() => { setUtmActualFocused(true); setUtmActualStr(formatInput(utmActual)); }}
                onChange={(e) => { setUtmActualStr(e.target.value); setUtmActual(parseInput(e.target.value) || UTM_MES_ACTUAL); }}
                onBlur={() => { setUtmActualFocused(false); setUtmActual(parseInput(utmActualStr) || UTM_MES_ACTUAL); }}
                className={`${inputClass} w-44`}
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className={labelClass}>Mes de Factura (Prorrateo Permiso)</label>
              <div className="relative">
                <select
                  value={mesFactura}
                  onChange={(e) => { setMesFactura(parseInt(e.target.value)); setPermisoOverride(null); }}
                  className={`${selectClass} w-44`}
                  style={{ background: "var(--input-bg)", color: "var(--input-text)", borderColor: "var(--input-border)" }}
                >
                  {["Enero","Febrero","Marzo","Abril","Mayo","Junio","Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre"].map((m, i) => (
                    <option key={i + 1} value={i + 1}>{m}</option>
                  ))}
                </select>
                <ChevronDown className="w-3.5 h-3.5 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" style={{ color: "var(--muted-text)" }} />
              </div>
            </div>
          </div>
        )}

        {/* ── Cuerpo scrollable ──────────────────────────────────────────── */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5 custom-scrollbar">

          {/* Sección 1 — Selección de Vehículo */}
          <div className={sectionClass}>
            {isQuoteMode ? (
              <>
                <p className={`text-[10px] font-black uppercase tracking-widest mb-1 ${isDark ? "text-slate-500" : "text-slate-400"}`}>
                  Selecciona un Vehículo de la Cotización
                </p>
                <div className="relative mb-3">
                  <select
                    value={selectedQuoteVehicleId || ""}
                    onChange={(e) => {
                      const v = quoteVehicles.find((vh) => vh.id === e.target.value);
                      if (v) handleSelectQuoteVehicle(v);
                    }}
                    className={`${selectClass} w-full text-sm font-semibold`}
                    style={{ background: "var(--input-bg)", color: "var(--input-text)", borderColor: "var(--input-border)" }}
                  >
                    <option value="" disabled>-- Selecciona un vehículo para calcular trámites --</option>
                    {quoteVehicles.map((v) => {
                      const hasTramites = (v.calcConfig?.tramites?.total || 0) > 0;
                      
                      const buildVehicleName = (vh: any) => {
                        const mrc = vh.marca || "";
                        const mdl = vh.modelo || "";
                        const vrn = vh.version || "";
                        if (!vrn || mdl.toLowerCase().includes(vrn.toLowerCase()) || vrn.toLowerCase().includes(mdl.toLowerCase())) {
                          return `${mrc} ${mdl}`.trim();
                        }
                        return `${mrc} ${mdl} ${vrn}`.trim();
                      };
                      
                      return (
                        <option key={v.id} value={v.id}>
                          {buildVehicleName(v)} - Neto: {fmtCLP(v.precioUnitarioNet || 0)} {hasTramites ? "(✅ Trámites Guardados)" : ""}
                        </option>
                      );
                    })}
                  </select>
                  <ChevronDown className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" style={{ color: "var(--muted-text)" }} />
                </div>
                
                {selectedQuoteVehicleId && (() => {
                  const selectedVehicle = quoteVehicles.find((v) => v.id === selectedQuoteVehicleId);
                  if (!selectedVehicle) return null;
                  const neto = selectedVehicle.precioUnitarioNet || 0;
                  const bruto = Math.round(neto * 1.19);
                  const savedTotal = selectedVehicle.calcConfig?.tramites?.total || 0;
                  
                  const buildVehicleName = (vh: any) => {
                    const mrc = vh.marca || "";
                    const mdl = vh.modelo || "";
                    const vrn = vh.version || "";
                    if (!vrn || mdl.toLowerCase().includes(vrn.toLowerCase()) || vrn.toLowerCase().includes(mdl.toLowerCase())) {
                      return `${mrc} ${mdl}`.trim();
                    }
                    return `${mrc} ${mdl} ${vrn}`.trim();
                  };
                  
                  return (
                    <div className="text-left p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-corporate-blue/10 border-corporate-blue/40 text-corporate-blue mb-3">
                      <div>
                        <p className="font-bold text-sm">
                          {buildVehicleName(selectedVehicle)}
                        </p>
                        <p className="text-xs mt-0.5 opacity-80 font-medium">
                          {selectedVehicle.tipo || "Sin tipo"} • Cantidad: {selectedVehicle.cantidad}
                        </p>
                      </div>
                      <div className="text-right flex flex-row sm:flex-col items-center sm:items-end justify-between sm:justify-center gap-4 sm:gap-0">
                        <div>
                          <p className="text-xs opacity-80 font-medium">Neto: {fmtCLP(neto)}</p>
                          <p className="font-bold text-sm">Bruto: {fmtCLP(bruto)}</p>
                        </div>
                        {savedTotal > 0 && (
                          <div className="mt-1 px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold border border-emerald-500/30">
                            Trámites: {fmtCLP(savedTotal)}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })()}

                {selectedQuoteVehicleId && (
                  <p className={`text-xs italic ${isDark ? "text-slate-400" : "text-slate-500"}`}>
                    Puedes ajustar los valores base y CIT a continuación si es necesario.
                  </p>
                )}
              </>
            ) : (
              <>
                <p className={`text-[10px] font-black uppercase tracking-widest mb-1 ${isDark ? "text-slate-500" : "text-slate-400"}`}>
                  Seleccionar Vehículo
                </p>
                {loadingPrices ? (
                  <div className="flex items-center gap-2 text-sm py-2" style={{ color: "var(--muted-text)" }}>
                    <Loader2 className="w-4 h-4 animate-spin" /> Cargando lista de precios…
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-3">
                    {/* Marca */}
                    <div className="flex flex-col gap-1">
                      <label className={labelClass}>Marca</label>
                      <div className="relative">
                        <select
                          value={selectedMarca}
                          onChange={(e) => handleMarcaChange(e.target.value)}
                          className={`${selectClass}`}
                          style={{ background: "var(--input-bg)", color: "var(--input-text)", borderColor: "var(--input-border)" }}
                        >
                          <option value="">— Selecciona marca —</option>
                          {marcas.map((m) => <option key={m} value={m}>{m}</option>)}
                        </select>
                        <ChevronDown className="w-3.5 h-3.5 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" style={{ color: "var(--muted-text)" }} />
                      </div>
                    </div>

                    {/* Modelo / Versión */}
                    <div className="flex flex-col gap-1">
                      <label className={labelClass}>Modelo / Versión</label>
                      <div className="relative">
                        <select
                          value={selectedVersion}
                          onChange={(e) => setSelectedVersion(e.target.value)}
                          disabled={!selectedMarca}
                          className={`${selectClass} disabled:opacity-50`}
                          style={{ background: "var(--input-bg)", color: "var(--input-text)", borderColor: "var(--input-border)" }}
                        >
                          <option value="">— Selecciona modelo —</option>
                          {modelos.map((e) => <option key={e.id} value={e.version}>{e.version}</option>)}
                        </select>
                        <ChevronDown className="w-3.5 h-3.5 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" style={{ color: "var(--muted-text)" }} />
                      </div>
                    </div>

                    {/* CIT */}
                    <div className="flex flex-col gap-1">
                      <label className={labelClass}>Código CIT</label>
                      <div className="relative">
                        <input
                          type="text"
                          value={codigoCIT}
                          onChange={(e) => setCodigoCIT(e.target.value.toUpperCase())}
                          placeholder="Ej: 001723-K"
                          className={inputClass}
                        />
                        {loadingHomolog && (
                          <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 animate-spin" style={{ color: "var(--muted-text)" }} />
                        )}
                        {!loadingHomolog && homologFound === true && (
                          <CheckCircle className="absolute right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-emerald-500" />
                        )}
                      </div>
                      {homologFound === false && codigoCIT && (
                        <p className="text-[10px] text-amber-500 font-medium">CIT no encontrado en la base de homologación — ingresa rendimiento y NOx manualmente.</p>
                      )}
                      {homologFound === true && (
                        <p className="text-[10px] text-emerald-500 font-medium">Rendimiento y NOx autocargados desde la base de homologación.</p>
                      )}
                    </div>

                    {/* Tipo de vehículo */}
                    <div className="flex flex-col gap-1">
                      <label className={labelClass}>Tipo de Vehículo</label>
                      <input
                        type="text"
                        value={tipoVehiculo}
                        onChange={(e) => {
                          setTipoVehiculo(e.target.value);
                          setSoap(defaultSoapPorTipo(e.target.value));
                        }}
                        placeholder="Auto, Camioneta, Eléctrico…"
                        className={inputClass}
                      />
                    </div>
                  </div>
                )}
              </>
            )}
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
                      const n = parseMoney(e.target.value);
                      setValorNetoStr(n > 0 ? formatInput(Math.round(n / 1.19)) : "");
                      setPermisoOverride(null); setImpVerdeOverride(null);
                    }}
                    onBlur={(e) => {
                      const n = parseMoney(e.target.value);
                      setValorBrutoStr(n > 0 ? formatInput(n) : "");
                      setValorNetoStr(n > 0 ? formatInput(Math.round(n / 1.19)) : "");
                    }}
                    placeholder="0"
                    className={`${inputClass} pl-7`}
                  />
                </div>
              </div>
              <div className="flex flex-col gap-1">
                <label className={labelClass}>Valor Factura Neto</label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold pointer-events-none" style={{ color: "var(--muted-text)" }}>$</span>
                  <input
                    type="text"
                    value={valorNetoStr}
                    onChange={(e) => {
                      setValorNetoStr(e.target.value);
                      const n = parseMoney(e.target.value);
                      setValorBrutoStr(n > 0 ? formatInput(Math.round(n * 1.19)) : "");
                      setPermisoOverride(null); setImpVerdeOverride(null);
                    }}
                    onBlur={(e) => {
                      const n = parseMoney(e.target.value);
                      setValorNetoStr(n > 0 ? formatInput(n) : "");
                      setValorBrutoStr(n > 0 ? formatInput(Math.round(n * 1.19)) : "");
                    }}
                    placeholder="0"
                    className={`${inputClass} pl-7`}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Sección 3 — Datos CIT para Impuesto Verde */}
          <div className={sectionClass}>
            <div className="flex items-center gap-2 mb-1">
              <p className={`text-[10px] font-black uppercase tracking-widest ${isDark ? "text-slate-500" : "text-slate-400"}`}>
                Datos CIT (Impuesto Verde)
              </p>
              <div className="group relative">
                <Info className="w-3.5 h-3.5 text-slate-500 cursor-help" />
                <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-64 p-2 rounded-lg text-xs bg-slate-800 text-slate-200 shadow-xl opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-10">
                  Se autocompletan al seleccionar un modelo con CIT en la lista de precios. Si el CIT no está en la base de homologación, ingrésalos manualmente.
                </div>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="flex flex-col gap-1">
                <label className={labelClass}>Rendimiento Urbano</label>
                <div className="relative">
                  <input
                    type="number" min="0" step="0.1"
                    value={rendimientoUrbano === 0 ? "" : rendimientoUrbano}
                    onChange={(e) => { setRendimientoUrbano(parseFloat(e.target.value) || 0); setImpVerdeOverride(null); }}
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
                    type="number" min="0" step="0.001"
                    value={emisionesNox === 0 ? "" : emisionesNox}
                    onChange={(e) => { setEmisionesNox(parseFloat(e.target.value) || 0); setImpVerdeOverride(null); }}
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
                    type="number" min="0" step="100"
                    value={cargaUtilKg === 0 ? "" : cargaUtilKg}
                    onChange={(e) => { setCargaUtilKg(parseInt(e.target.value) || 0); setImpVerdeOverride(null); }}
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
                    Permiso Circulación
                    <span className="ml-1 font-normal normal-case tracking-normal opacity-70">
                      ({["Enero","Febrero","Marzo","Abril","Mayo","Junio","Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre"][mesFactura - 1]})
                    </span>
                  </label>
                  {permisoOverride !== null && (
                    <button
                      onClick={() => {
                        setPermisoOverride(null);
                        setPermisoOverrideStr("");
                      }}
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
                    value={permisoInputFocused ? permisoOverrideStr : (permisoFinal > 0 ? formatInput(permisoFinal) : "")}
                    onFocus={() => {
                      setPermisoInputFocused(true);
                      setPermisoOverrideStr(permisoFinal > 0 ? formatInput(permisoFinal) : "");
                    }}
                    onChange={(e) => {
                      setPermisoOverrideStr(e.target.value);
                      setPermisoOverride(parseInput(e.target.value) || 0);
                    }}
                    onBlur={() => {
                      setPermisoInputFocused(false);
                      // Campo vacío → volver a cálculo automático. Cualquier valor
                      // escrito (incluyendo "0", ej. exención Ley 21.505 aplicada a
                      // mano) queda como override real — antes un 0 se trataba igual
                      // que "vacío" y se perdía el override.
                      if (permisoOverrideStr.trim() === "") {
                        setPermisoOverride(null);
                      } else {
                        setPermisoOverride(parseInput(permisoOverrideStr));
                      }
                    }}
                    placeholder={permisoCalculado > 0 ? formatInput(permisoCalculado) : "Ingresa valor factura"}
                    className={`w-full rounded-lg pl-7 pr-3 py-2 font-mono text-sm outline-none border transition-colors ${
                      isDark ? "bg-blue-500/10 border-blue-500/30 text-blue-300" : "bg-blue-50 border-blue-200 text-blue-900"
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
                    Impuesto Verde
                    <span className="ml-1 font-normal normal-case tracking-normal opacity-70">(Ley 20.780)</span>
                  </label>
                  {impVerdeOverride !== null && (
                    <button
                      onClick={() => {
                        setImpVerdeOverride(null);
                        setImpVerdeOverrideStr("");
                      }}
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
                    value={impVerdeInputFocused ? impVerdeOverrideStr : (impVerdeFinal > 0 ? formatInput(impVerdeFinal) : "")}
                    onFocus={() => {
                      setImpVerdeInputFocused(true);
                      setImpVerdeOverrideStr(impVerdeFinal > 0 ? formatInput(impVerdeFinal) : "");
                    }}
                    onChange={(e) => {
                      setImpVerdeOverrideStr(e.target.value);
                      setImpVerdeOverride(parseInput(e.target.value) || 0);
                    }}
                    onBlur={() => {
                      setImpVerdeInputFocused(false);
                      // Campo vacío → volver a cálculo automático. Cualquier valor
                      // escrito (incluyendo "0", ej. marcar el vehículo exento a
                      // mano) queda como override real — antes un 0 se trataba
                      // igual que "vacío" y se perdía el override (por eso al
                      // dejar Impuesto Verde en $0 y guardar, al reabrir volvía a
                      // cobrarse).
                      if (impVerdeOverrideStr.trim() === "") {
                        setImpVerdeOverride(null);
                      } else {
                        setImpVerdeOverride(parseInput(impVerdeOverrideStr));
                      }
                    }}
                    placeholder={
                      rendimientoUrbano && emisionesNox
                        ? (impVerdeCalculado > 0 ? formatInput(impVerdeCalculado) : "Exento")
                        : "Selecciona modelo o ingresa NOx/Rend."
                    }
                    className={`w-full rounded-lg pl-7 pr-3 py-2 font-mono text-sm outline-none border transition-colors ${
                      isDark ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300" : "bg-emerald-50 border-emerald-200 text-emerald-900"
                    }`}
                  />
                </div>
                {impVerdeCalculado === 0 && valorNeto > 0 && (
                  tipoVehiculo.toLowerCase().includes("eléctric") ||
                  tipoVehiculo.toLowerCase().includes("electric") ||
                  tipoVehiculo.toLowerCase().includes("furgon") ||
                  tipoVehiculo.toLowerCase().includes("furgón") ||
                  (rendimientoUrbano > 0 && emisionesNox > 0)
                ) && (
                  <p className="text-[10px] text-emerald-500 font-semibold">Exento (eléctrico o uso comercial)</p>
                )}
              </div>
            </div>
          </div>

          {/* Sección 5 — Trámites y Gastos Fijos */}
          <div className={sectionClass}>
            <p className={`text-[10px] font-black uppercase tracking-widest mb-1 ${isDark ? "text-slate-500" : "text-slate-400"}`}>
              Trámites y Gastos Fijos
            </p>
            <div className="grid grid-cols-2 gap-3">
              <MoneyInput label="Contrato TAG" value={contratoTag} onChange={setContratoTag} isDark={isDark} labelClass={labelClass} inputClass={inputClass} />
              <MoneyInput label="Inscripción" value={inscripcion} onChange={setInscripcion} isDark={isDark} labelClass={labelClass} inputClass={inputClass} />
              <MoneyInput label="Seguro Obligatorio (SOAP)" value={soap} onChange={setSoap} hint={tipoVehiculo || undefined} isDark={isDark} labelClass={labelClass} inputClass={inputClass} />
              <MoneyInput label="Trámites (gastos administrativos)" value={tramites} onChange={setTramites} isDark={isDark} labelClass={labelClass} inputClass={inputClass} />
            </div>
          </div>
        </div>

        {/* ── Footer: Total ─────────────────────────────────────────────── */}
        <div className="px-6 py-4 border-t shrink-0" style={{ borderColor: "var(--card-border)", background: "var(--table-header-bg)" }}>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-x-6 gap-y-1 mb-4 text-xs">
            {[
              { label: "Permiso Circulación", value: permisoFinal },
              { label: "Impuesto Verde",       value: impVerdeFinal },
              { label: "Contrato TAG",         value: contratoTag },
              { label: "Inscripción",          value: inscripcion },
              { label: "SOAP",                 value: soap },
              { label: "Trámites",             value: tramites },
            ].map(({ label, value }) => (
              <div key={label} className="flex justify-between gap-2">
                <span style={{ color: "var(--muted-text)" }}>{label}</span>
                <span className="font-mono font-semibold" style={{ color: "var(--card-text)" }}>{fmtCLP(value)}</span>
              </div>
            ))}
          </div>
          <div className="flex items-center justify-between gap-4">
            <div className="shrink-0">
              <p className="text-[10px] font-bold uppercase tracking-widest" style={{ color: "var(--muted-text)" }}>Total Trámites</p>
              <p className="text-2xl font-black font-mono mt-0.5" style={{ color: "var(--heading-text)" }}>{fmtCLP(totalTramites)}</p>
              {valorBruto > 0 && (
                <p className="text-[10px] mt-0.5" style={{ color: "var(--muted-text)" }}>
                  {((totalTramites / valorBruto) * 100).toFixed(2)}% del valor de factura bruto
                </p>
              )}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={onClose}
                className={`px-4 py-2 text-sm font-semibold rounded-lg border transition-colors ${
                  isDark
                    ? "border-slate-600 text-slate-300 hover:bg-slate-700/50"
                    : "border-slate-300 text-slate-600 hover:bg-slate-100"
                }`}
              >
                Cerrar
              </button>
              {isQuoteMode && selectedQuoteVehicleId && onSaveVehicleTramites && (
                <button
                  onClick={() => {
                    const data = {
                      permisoFinal,
                      impVerdeFinal,
                      contratoTag,
                      inscripcion,
                      soap,
                      tramites,
                      total: totalTramites,
                      permisoOverride,
                      impVerdeOverride,
                      mesFactura
                    };
                    onSaveVehicleTramites(selectedQuoteVehicleId, data, totalTramites);
                  }}
                  className="px-4 py-2 text-sm font-semibold rounded-lg bg-corporate-blue text-white hover:bg-corporate-blue/90 transition-colors flex items-center gap-1.5"
                >
                  <CheckCircle className="w-4 h-4" />
                  Guardar Trámites
                </button>
              )}
              {!isQuoteMode && onPegarComentario && (
                <button
                  onClick={() => { onPegarComentario(generarResumen()); onClose(); }}
                  className="px-4 py-2 text-sm font-semibold rounded-lg bg-corporate-blue text-white hover:bg-corporate-blue/90 transition-colors flex items-center gap-1.5"
                >
                  <MessageSquarePlus className="w-4 h-4" />
                  Pegar en Comentario
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
