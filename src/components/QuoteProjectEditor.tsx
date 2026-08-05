"use client";

import { useState, useMemo, useEffect, useRef, useCallback } from "react";
import {
  X, Plus, Trash2, FileText, Calculator, Car, Save, Send, ChevronDown, ChevronRight,
  Lock, ArrowRight, CheckCircle, CheckCircle2, AlertTriangle, Loader2, Check, XCircle,
  Mail, MessageCircle, MapPin, ClipboardList, Info, CreditCard, GripVertical
} from "lucide-react";
import PrintableQuote from "./PrintableQuote";
import { QuotePDFPreviewModal } from "./QuotePDFPreviewModal";
import EmailPreview from "./EmailPreview";
import CalculadoraModal from "./CalculadoraModal";
import CalculadoraTramitesModal from "./CalculadoraTramitesModal";
import { SalesPath, SalesStage } from "./SalesPath";
import FracasarReasonModal from "./FracasarReasonModal";
import VehicleFnIModal, { FnIConfig } from "./VehicleFnIModal";
import { useAuth } from "@/context/AuthContext";

/* ─────────────────────────────────────────────────────────────────────────
 * QuoteProjectEditor — Vista de 2 columnas (PRELIMINAR | FINAL)
 *
 * Modelo:
 *   - El proyecto contiene siempre una cotización PRELIMINAR.
 *   - Opcionalmente contiene una FINAL, creada al "Marcar compra real".
 *   - La FINAL hereda los vehículos seleccionados de la PRELIMINAR.
 *   - Reglas:
 *      · PRELIMINAR es editable mientras NO exista FINAL (luego se bloquea).
 *      · FINAL solo permite editar cantidad / precio / descuento. Las marcas,
 *        modelos, versiones y años son inmutables. Para añadir/quitar
 *        vehículos se debe editar la PRELIMINAR (requiere desbloqueo via
 *        eliminación de la FINAL).
 *      · Aprobar la FINAL cierra el proyecto y dispara la creación de OC.
 * ───────────────────────────────────────────────────────────────────────── */

const QUOTE_STATUSES = [
  { key: "vigente",       label: "Vigente",       color: "bg-blue-500/10 text-blue-400 border-blue-500/20",      dotClass: "bg-blue-400" },
  { key: "compra_real",   label: "Compra real",   color: "bg-green-500/10 text-green-400 border-green-500/20",   dotClass: "bg-green-400" },
  { key: "rechazada",     label: "Fracasada",     color: "bg-red-500/10 text-red-400 border-red-500/20",         dotClass: "bg-red-400" },
  { key: "vencida",       label: "Vencida",       color: "bg-amber-500/10 text-amber-400 border-amber-500/20",   dotClass: "bg-amber-400" },
];

const STAGE_LABELS: Record<string, string> = {
  vigente: "Vigente",
  compra_real: "Compra real",
  rechazada: "Fracasada",
  vencida: "Vencida",
};

interface QuoteVehicleLine {
  id: string;
  vehicleSiiId?: string | null;
  tipo?: string | null;
  marca: string;
  modelo: string;
  version?: string | null;
  anio?: number | null;
  transmision?: string | null;
  traccion?: string | null;
  condicion?: string | null;      // "Nuevo" | "Usado"
  codigoCit?: string | null;      // CIT extraído de la lista de precios
  tipoVehiculo?: string | null;   // Tipo real, buscado por CIT en homologación SII
  cantidad: number;
  precioUnitarioNet: number;     // Neto unitario CLP
  descuentoPct: number | string; // % de descuento (sobre neto)
  observaciones?: string | null;
  sourceVehicleId?: string | null;
  precioLista: number;
  bonoStellantis: number;
  bonoRed: number;
  bonoFi: number;
  calcConfig?: any; // Config guardada del cotizador para reabrirlo igual
  _precioUnitarioBruto?: number;
}

interface QuoteState {
  id: string;
  folio: string;
  kind: "PRELIMINAR" | "FINAL";
  status: string;
  closeReason?: string | null;   // Motivo del fracaso (cliente rechaza)
  lockedAt: string | null;
  vehicles: QuoteVehicleLine[];
  conditions: {
    fechaValidez: string;
    plazoEntrega: string;
    lugarEntrega: string;
    garantia: string;
    comentario: string;
    formaPago?: string;
  };
  notes: string;
}

interface QuoteProjectEditorProps {
  isOpen: boolean;
  onClose: () => void;
  client: any;
  initialData?: any;          // Proyecto completo: { id, name, stage, quotes: [...] }
  onSave?: (project: any) => void;
}

function getEndOfMonth(): string {
  const now = new Date();
  const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  return lastDay.toLocaleDateString("es-CL", { day: "2-digit", month: "2-digit", year: "numeric" }).replace(/\//g, "-");
}

const DEFAULT_CONDITIONS = {
  fechaValidez: getEndOfMonth(),
  plazoEntrega: "Por definir",
  lugarEntrega: "Sucursal Flota Professional",
  garantia: "3 años o 100.000 km",
  comentario: "Valores no incluyen documentación del vehículo (permiso de circulación, soap, etc). Precios válidos según disponibilidad y Stock",
  formaPago: "Contado",
};

const formatMoney = (value: number) =>
  new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 }).format(value || 0);

const formatMonto = (monto: number | null | undefined) => {
  if (monto === null || monto === undefined || isNaN(monto) || monto === 0) return "";
  return monto.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
};

const parseMonto = (val: string) => {
  if (!val) return 0;
  // Formato chileno: puntos como separadores de miles, coma como decimal
  // 1. Quitar símbolo de moneda y espacios
  let clean = val.replace(/[^0-9,.]/g, "");
  // 2. Eliminar puntos (son separadores de miles, no decimales)
  clean = clean.replace(/\./g, "");
  // 3. Eliminar parte decimal (no manejamos centavos)
  const commaIdx = clean.indexOf(",");
  if (commaIdx !== -1) clean = clean.substring(0, commaIdx);
  return parseInt(clean, 10) || 0;
};

function quoteFromApi(q: any): QuoteState {
  let conditions = { ...DEFAULT_CONDITIONS };
  try {
    const parsed = q.conditionsJson ? JSON.parse(q.conditionsJson) : {};
    if (parsed.conditions) conditions = { ...conditions, ...parsed.conditions };
  } catch {}
  return {
    id: q.id,
    folio: q.folio,
    kind: q.kind,
    status: q.status || "vigente",
    closeReason: q.closeReason ?? null,
    lockedAt: q.lockedAt,
    notes: q.notes || "",
    conditions,
    vehicles: (q.vehicles ?? []).map((v: any) => ({
      id: v.id,
      vehicleSiiId: v.vehicleSiiId,
      tipo: v.tipo,
      marca: v.marca || "",
      modelo: v.modelo || "",
      version: v.version,
      anio: v.anio,
      transmision: v.transmision,
      traccion: v.traccion,
      condicion: v.condicion || "Nuevo",
      codigoCit: v.codigoCit,
      tipoVehiculo: v.tipoVehiculo,
      cantidad: v.cantidad ?? 1,
      precioUnitarioNet: v.precioUnitarioNet ?? 0,
      descuentoPct: v.descuentoPct ?? 0,
      precioLista: v.precioLista ?? 0,
      bonoStellantis: v.bonoStellantis ?? 0,
      bonoRed: v.bonoRed ?? 0,
      bonoFi: v.bonoFi ?? 0,
      calcConfig: v.calcConfig ?? null,
      observaciones: v.observaciones,
      sourceVehicleId: v.sourceVehicleId,
    })),
  };
}

function emptyAdicionalLine(): QuoteVehicleLine {
  return {
    id: `tmp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    tipo: "Adicional",
    marca: "Ítem Adicional",
    modelo: "",
    version: "",
    cantidad: 1,
    precioUnitarioNet: 0,
    descuentoPct: 0,
    precioLista: 0,
    bonoStellantis: 0,
    bonoRed: 0,
    bonoFi: 0
  };
}

function emptyVehicleLine(): QuoteVehicleLine {
  return {
    id: `tmp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    marca: "", modelo: "", version: "",
    anio: new Date().getFullYear(),
    condicion: "Nuevo",
    cantidad: 1,
    precioUnitarioNet: 0,
    descuentoPct: 0,
    precioLista: 0,
    bonoStellantis: 0,
    bonoRed: 0,
    bonoFi: 0,
  };
}

function computeTotals(vehicles: QuoteVehicleLine[]) {
  const totalNeto = vehicles.reduce((acc, v) => {
    const linea = (v.precioUnitarioNet || 0) * (v.cantidad || 0);
    return acc + linea;
  }, 0);
  const totalImpuesto = Math.round(totalNeto * 0.19);
  const totalBruto = Math.round(totalNeto + totalImpuesto);
  const vehicleCount = vehicles.reduce((acc, v) => acc + (v.tipo === "Adicional" ? 0 : (v.cantidad || 0)), 0);
  return { totalNeto, totalImpuesto, totalBruto, vehicleCount };
}

/* ─────────────────────────────────────────────────────────────────────────
 * COLUMNA — render compartido para PRELIMINAR y FINAL
 * ───────────────────────────────────────────────────────────────────────── */

interface QuoteColumnProps {
  quote: QuoteState | null;
  isFinal: boolean;
  isLocked: boolean;            // true → solo lectura
  canEditStructure: boolean;    // false en FINAL: no añadir/quitar/cambiar marca-modelo
  onChange: (vehicles: QuoteVehicleLine[]) => void;
  onConditionsChange: (c: QuoteState["conditions"]) => void;
  onStatusChange: (status: string) => void;
  onSave: (statusOverride?: string) => void;
  onSendToClient?: () => void;   // Abre el flujo de envío al cliente (solo preliminar)
  onFracasar?: (reason: string) => void;  // Marca como Fracasada con observación
  saving: boolean;
  placeholder?: React.ReactNode;   // Cuando quote es null (FINAL no generada)
  openCalculadora: (quoteKind: "PRELIMINAR" | "FINAL", idx: number, vehicleId: string, priceEntry: any) => void;
  conditionsExpanded: boolean;
  onToggleConditions: () => void;
  setPreliminar: React.Dispatch<React.SetStateAction<QuoteState | null>>;
  setFinal: React.Dispatch<React.SetStateAction<QuoteState | null>>;
}

function QuoteColumn({
  quote, isFinal, isLocked, canEditStructure,
  onChange, onConditionsChange, onStatusChange, onSave, onFracasar, saving, placeholder,
  openCalculadora, conditionsExpanded, onToggleConditions, setPreliminar, setFinal
}: QuoteColumnProps) {
  const [showStatusMenu, setShowStatusMenu] = useState(false);
  const statusMenuRef = useRef<HTMLDivElement>(null);
  const [fniModalData, setFniModalData] = useState<{ kind: "PRELIMINAR" | "FINAL", idx: number, vehicle: QuoteVehicleLine } | null>(null);
  const [showFracasarModal, setShowFracasarModal] = useState(false);

  const [expandedVehicles, setExpandedVehicles] = useState<Record<string, boolean>>({});
  const isVehicleExpanded = (v: any) => expandedVehicles[v.id] !== undefined ? expandedVehicles[v.id] : (v.id?.startsWith ? v.id.startsWith("tmp-") : false);
  const toggleVehicle = (id: string) => setExpandedVehicles(prev => ({ ...prev, [id]: prev[id] === undefined ? !(id?.startsWith && id.startsWith("tmp-")) : !prev[id] }));

  // Refs "siempre actuales" para el callback async de búsqueda de homologación por CIT
  // (selectModelo), que resuelve después de que React ya pudo re-renderizar con nuevo
  // estado — usar el `quote`/`onChange` capturados en el momento del click quedaría obsoleto.
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const vehiclesRef = useRef(quote?.vehicles);
  vehiclesRef.current = quote?.vehicles;

  useEffect(() => {
    if (!showStatusMenu) return;
    const handler = (e: MouseEvent) => {
      if (statusMenuRef.current && !statusMenuRef.current.contains(e.target as Node)) {
        setShowStatusMenu(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [showStatusMenu]);

  // ── Price list data — cargado una vez al montar ─────────────────────────
  const [allPriceEntries, setAllPriceEntries] = useState<any[]>([]);
  const [priceBrands, setPriceBrands] = useState<string[]>([]);

  useEffect(() => {
    fetch("/api/price-lists?limit=500")
      .then((r) => r.ok ? r.json() : { entries: [], marcas: [] })
      .then((d) => { setAllPriceEntries(d.entries ?? []); setPriceBrands(d.marcas ?? []); })
      .catch(() => {});
  }, []);

  // Dropdown open state keyed by vehicleId + búsqueda para cada campo
  const [openDropdown, setOpenDropdown] = useState<{ vehicleId: string; field: "marca" | "modelo" } | null>(null);
  const [brandSearch,  setBrandSearch]  = useState("");
  const [modelSearch,  setModelSearch]  = useState("");
  const dropdownRef = useRef<HTMLDivElement>(null);
  const brandInputRef = useRef<HTMLInputElement>(null);
  const modelInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!openDropdown) { setBrandSearch(""); setModelSearch(""); return; }
    const handler = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node))
        setOpenDropdown(null);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [openDropdown]);

  // Auto-focus al abrir cada dropdown
  useEffect(() => {
    if (!openDropdown) return;
    const ref = openDropdown.field === "marca" ? brandInputRef : modelInputRef;
    setTimeout(() => ref.current?.focus(), 30);
  }, [openDropdown]);

  const modelsForMarca = useCallback((marca: string) =>
    allPriceEntries.filter((e) => e.marca.toLowerCase() === marca.toLowerCase()),
  [allPriceEntries]);

  const selectMarca = useCallback((vehicleId: string, marca: string) => {
    onChange(quote?.vehicles.map((v) =>
      v.id === vehicleId ? { ...v, marca, modelo: "", version: "", precioLista: 0, bonoStellantis: 0, bonoRed: 0, bonoFi: 0, precioUnitarioNet: 0, descuentoPct: 0 } : v
    ) ?? []);
    setOpenDropdown(null);
  }, [onChange, quote]);

  const selectModelo = useCallback((vehicleId: string, entry: any) => {
    onChange(quote?.vehicles.map((v) => {
      if (v.id !== vehicleId) return v;
      const bStellantis = entry.bonoStellantis || 0;
      const bRed = entry.bonoRed || 0;
      const bFi = (quote?.conditions?.formaPago === "Crédito") ? (entry.bonoFi || 0) : 0;
      const pLista = entry.precioSinIva || 0;
      return {
        ...v,
        marca: entry.marca,
        modelo: entry.version,
        version: entry.version,
        precioLista: pLista,
        bonoStellantis: bStellantis,
        bonoRed: bRed,
        bonoFi: bFi,
        precioUnitarioNet: pLista - (bStellantis + bRed) - bFi,
        descuentoPct: 0,
        condicion: v.condicion || "Nuevo",
        codigoCit: entry.codigoRef || null,
        tipoVehiculo: null, // se completa abajo, async, cuando responda la búsqueda por CIT
      };
    }) ?? []);
    setOpenDropdown(null);

    // Tipo de Vehículo: se busca por CIT (codigoRef) en la homologación del SII y se
    // autocompleta. Si no hay match, queda vacío y el vendedor lo puede escribir a mano.
    if (entry.codigoRef || entry.version) {
      const params = new URLSearchParams();
      if (entry.codigoRef) params.set("cit", entry.codigoRef);
      if (entry.version) params.set("version", entry.version);
      fetch(`/api/vehicle-homologacion?${params.toString()}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          const tipoEncontrado = d?.record?.tipo;
          if (!tipoEncontrado) return;
          onChangeRef.current(vehiclesRef.current?.map((v) =>
            v.id === vehicleId ? { ...v, tipoVehiculo: tipoEncontrado } : v
          ) ?? []);
        })
        .catch(() => {});
    }
  }, [onChange, quote]);
  // ────────────────────────────────────────────────────────────────────────

  const [dragIdx, setDragIdx] = useState<number | null>(null);

  if (!quote) {
    return (
      <div className="flex-1 bg-dark-surface/30 border-2 border-dashed border-dark-border rounded-2xl flex items-center justify-center min-h-[400px]">
        {placeholder}
      </div>
    );
  }

  const totals = computeTotals(quote.vehicles);
  const statusDef = QUOTE_STATUSES.find((s) => s.key === quote.status) ?? QUOTE_STATUSES[0];
  const allowAdd = canEditStructure && !isLocked;
  const inputCls = "w-full bg-slate-900/50 border border-dark-border rounded-lg px-2.5 py-1.5 text-white text-sm focus:ring-2 focus:ring-corporate-blue outline-none transition-all disabled:opacity-90 disabled:text-slate-200 disabled:cursor-not-allowed";
  
  const isCustomPayment = quote.conditions.formaPago !== "Contado" && 
                          quote.conditions.formaPago !== "Crédito" && 
                          quote.conditions.formaPago !== "Por definir";
  const dropdownValue = isCustomPayment ? "Otro" : (quote.conditions.formaPago || "Contado");

  const updateLine = (id: string, patch: Partial<QuoteVehicleLine>) => {
    onChange(quote.vehicles.map((v) => {
      if (v.id !== id) return v;
      const updated = { ...v, ...patch };
      
      if (updated.tipo !== "Adicional") {
        const pLista = updated.precioLista || 0;
        const bStellantis = updated.bonoStellantis || 0;
        const bRed = updated.bonoRed || 0;
        const bFi = updated.bonoFi || 0;
        updated.precioUnitarioNet = pLista - (bStellantis + bRed) - bFi;
      }
      
      return updated;
    }));
  };

  const removeLine = (id: string) => {
    if (!canEditStructure) return;
    onChange(quote.vehicles.filter((v) => v.id !== id));
  };

  const addLine = () => {
    if (!canEditStructure) return;
    onChange([...quote.vehicles, emptyVehicleLine()]);
  };

  const addAdicionalLine = () => {
    if (!canEditStructure) return;
    onChange([...quote.vehicles, emptyAdicionalLine()]);
  };

  const handleDragStart = (idx: number) => (e: React.DragEvent) => {
    setDragIdx(idx);
    e.dataTransfer.effectAllowed = "move";
  };

  const handleDragOver = (idx: number) => (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (dragIdx === null || dragIdx === idx) return;
    const arr = [...quote.vehicles];
    const [moved] = arr.splice(dragIdx, 1);
    arr.splice(idx, 0, moved);
    onChange(arr);
    setDragIdx(idx);
  };

  const handleDragEnd = () => {
    setDragIdx(null);
  };

  return (
    <div 
      className="flex-1 flex flex-col bg-dark-bg border rounded-2xl overflow-hidden min-h-[600px] xl:h-full xl:min-h-0"
      style={{ borderColor: isFinal ? 'rgba(255, 92, 0, 0.3)' : 'rgba(0, 77, 230, 0.3)' }}
    >
      {fniModalData && (
        <VehicleFnIModal
          isOpen={true}
          onClose={() => setFniModalData(null)}
          montoVehiculoBruto={
            fniModalData.vehicle.precioUnitarioNet 
              ? Math.round(fniModalData.vehicle.precioUnitarioNet * 1.19) 
              : 0
          }
          montoVehiculoNeto={fniModalData.vehicle.precioUnitarioNet || 0}
          initialData={fniModalData.vehicle.calcConfig?.fni || null}
          onSave={(fniConfig) => {
            const kind = fniModalData.kind;
            const setter = kind === "PRELIMINAR" ? setPreliminar : setFinal;
            setter(prev => {
              if (!prev) return prev;
              const newVehicles = [...prev.vehicles];
              const currentV = newVehicles[fniModalData.idx];
              newVehicles[fniModalData.idx] = {
                ...currentV,
                calcConfig: { ...currentV.calcConfig, fni: fniConfig }
              };
              return { ...prev, vehicles: newVehicles };
            });
            setFniModalData(null);
          }}
        />
      )}

      {/* Header columna */}
      <div 
        className="px-5 py-4 flex items-center justify-between gap-3 shrink-0"
        style={{ background: 'var(--table-header-bg)', borderBottom: '1px solid var(--card-border)' }}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
            isFinal ? "bg-corporate-orange/15 border border-corporate-orange/30" : "bg-corporate-blue/15 border border-corporate-blue/30"
          }`}>
            {isFinal ? <Lock className="w-4 h-4 text-corporate-orange" /> : <FileText className="w-4 h-4 text-corporate-blueLight" />}
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
              {isFinal ? "Cotización Final · Interna" : "Cotización Preliminar · Cliente"}
            </p>
            <p className="text-base font-semibold text-white truncate">{quote.folio}</p>
          </div>
        </div>

        <div className="relative" ref={statusMenuRef}>
          <button
            onClick={() => setShowStatusMenu((v) => !v)}
            className={`h-8 px-3 rounded-lg text-xs font-semibold border flex items-center gap-1.5 ${statusDef.color}`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${statusDef.dotClass}`} />
            {statusDef.label}
            <ChevronDown className="w-3.5 h-3.5 opacity-70" />
          </button>
          {showStatusMenu && (
            <div className="absolute right-0 top-full mt-1 w-48 bg-dark-surface border border-dark-border rounded-lg shadow-2xl z-50 py-1">
              {QUOTE_STATUSES.map((s) => (
                <button
                  key={s.key}
                  onClick={() => { onStatusChange(s.key); setShowStatusMenu(false); }}
                  className={`w-full text-left px-3 py-2 text-xs font-medium hover:bg-corporate-blue/10 flex items-center gap-2 ${
                    quote.status === s.key ? "bg-corporate-blue/10 text-white" : "text-slate-300"
                  }`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${s.dotClass}`} />
                  {s.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Aviso bloqueada */}
      {isLocked && (
        <div className="mx-4 mt-4 bg-corporate-orange/10 border border-corporate-orange/20 rounded-lg px-3 py-2 text-xs text-corporate-orange flex items-start gap-2">
          <Lock className="w-3.5 h-3.5 mt-0.5 shrink-0" />
          <span className="font-semibold">
            {isFinal
              ? "Cotización en compra real/cerrada — solo lectura."
              : quote.status === "rechazada"
                ? "Cotización fracasada — solo lectura."
                : "Preliminar bloqueada porque ya se generó la FINAL. Elimina la FINAL para reabrir."}
          </span>
        </div>
      )}
      {isFinal && !isLocked && (
        <div className="mx-4 mt-4 bg-corporate-orange/10 border border-corporate-orange/20 rounded-lg px-3 py-2 text-xs text-corporate-orange flex items-start gap-2">
          <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
          <span>Solo puedes ajustar cantidad, precio y descuento. Para añadir/quitar vehículos, edita la preliminar.</span>
        </div>
      )}

      {/* Lista vehículos */}
      <div className="flex-1 overflow-y-auto custom-scrollbar px-4 py-4 space-y-3">
        {quote.vehicles.length === 0 ? (
          <div className="border-2 border-dashed border-dark-border rounded-xl p-8 text-center text-slate-500">
            <Car className="w-7 h-7 mx-auto mb-2 opacity-40" />
            <p className="text-xs mb-3">Sin vehículos.</p>
            {allowAdd && (
              <button onClick={addLine}
                className="px-3 py-1.5 bg-dark-bg border border-dark-border hover:bg-slate-800 text-white rounded-lg inline-flex items-center gap-1.5 text-xs">
                <Plus className="w-3.5 h-3.5 text-corporate-blue" /> Agregar Línea
              </button>
            )}
          </div>
        ) : (
          quote.vehicles.map((v, idx) => {
            const lineNeto = (v.precioUnitarioNet || 0) * (v.cantidad || 0);
            const lineBruto = Math.round(v.precioUnitarioNet * 1.19) * (v.cantidad || 0);
            return (
              <div key={v.id}
                draggable={canEditStructure && !isLocked && quote.vehicles.length > 1}
                onDragStart={handleDragStart(idx)}
                onDragOver={handleDragOver(idx)}
                onDragEnd={handleDragEnd}
                className={`p-2 rounded-lg flex flex-col gap-1.5 group border transition-all duration-300 relative ${
                isFinal 
                  ? "border-corporate-orange/20 hover:border-corporate-orange/40 bg-corporate-orange/5 border-l-4 border-l-corporate-orange shadow-[0_0_15px_rgba(255,92,0,0.03)]" 
                  : v.tipo === "Adicional"
                    ? "border-emerald-500/20 hover:border-emerald-500/40 bg-emerald-500/5 border-l-4 border-l-emerald-500"
                    : "border-corporate-blue/20 hover:border-corporate-blue/40 bg-corporate-blue/5 border-l-4 border-l-corporate-blue"
              } ${dragIdx === idx ? "opacity-50 scale-[0.98]" : ""}`}>
                <div className="flex items-center justify-between cursor-pointer" onClick={() => toggleVehicle(v.id)}>
                  <div className="flex items-center gap-2">
                    {canEditStructure && !isLocked && quote.vehicles.length > 1 && (
                      <div
                        className="p-0.5 cursor-grab active:cursor-grabbing text-slate-500 hover:text-slate-300 transition-colors"
                        onMouseDown={(e) => e.stopPropagation()}
                        title="Arrastrar para reordenar"
                      >
                        <GripVertical className="w-4 h-4" />
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); toggleVehicle(v.id); }}
                      className="p-1 rounded transition-colors"
                      style={{ color: "var(--muted-text)" }}
                      onMouseEnter={(e) => e.currentTarget.style.background = "var(--table-row-hover)"}
                      onMouseLeave={(e) => e.currentTarget.style.background = "transparent"}
                    >
                      {isVehicleExpanded(v) ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                    </button>
                    <span className={`text-[13px] font-semibold ${
                      isFinal ? "text-corporate-orange" : (v.tipo === "Adicional" ? "text-emerald-500" : "text-corporate-blue")
                    }`}>
                      {v.tipo === "Adicional" ? `Ítem Adicional ${v.modelo ? `· ${v.modelo}` : ""}` : `Vehículo #${idx + 1} ${v.marca ? `· ${v.marca} ${v.modelo}` : ""}`}
                    </span>
                  </div>
                  <div className="flex gap-2">
                    {v.tipo !== "Adicional" && (
                      <>
                        <button onClick={(e) => {
                          e.stopPropagation();
                          const entry = allPriceEntries.find((pe) => pe.marca.toLowerCase() === (v.marca || "").toLowerCase() && pe.version.toLowerCase() === (v.modelo || "").toLowerCase());
                          openCalculadora(isFinal ? "FINAL" : "PRELIMINAR", idx, v.id, entry || null);
                        }} className="p-1 text-slate-400 hover:text-corporate-blue hover:bg-corporate-blue/10 rounded flex items-center gap-1 text-[10px] font-medium" title="Abrir Simulación Óptima">
                          <Calculator className="w-3.5 h-3.5" />
                        </button>
                        <button onClick={(e) => {
                          e.stopPropagation();
                          setFniModalData({ kind: isFinal ? "FINAL" : "PRELIMINAR", idx, vehicle: v });
                        }} className={`p-1 ${v.calcConfig?.fni ? "text-corporate-orange bg-orange-500/10" : "text-slate-400 hover:text-corporate-orange hover:bg-orange-500/10"} rounded flex items-center gap-1 text-[10px] font-medium`} title={v.calcConfig?.fni ? "Crédito Configurado (Clic para editar)" : "Configurar Simulación F&I"}>
                          <CreditCard className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}

                    {canEditStructure && !isLocked && quote.vehicles.length > 0 && (
                      <button onClick={(e) => { e.stopPropagation(); removeLine(v.id); }} className="p-1 text-slate-500 hover:text-red-400 hover:bg-red-500/10 rounded">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {isVehicleExpanded(v) && (
                  v.tipo === "Adicional" ? (
                    <div className="flex flex-col gap-3 mt-2 pt-2 border-t border-dark-border/40">
                      <div className="grid grid-cols-12 gap-2">
                        {/* Cant. */}
                        <div className="col-span-3 sm:col-span-1">
                          <label className="block text-[9px] font-bold uppercase tracking-wider text-slate-500 mb-1">Cant.</label>
                          <input type="text" value={v.cantidad || ""} disabled={isLocked}
                            onChange={(e) => updateLine(v.id, { cantidad: parseInt(e.target.value.replace(/\D/g, "")) || 0 })}
                            className={inputCls} placeholder="1" />
                        </div>

                        {/* Descripción */}
                        <div className="col-span-9 sm:col-span-3 relative">
                          <label className="block text-[9px] font-bold uppercase tracking-wider text-slate-500 mb-1">Descripción</label>
                          <input type="text" value={v.modelo || ""} disabled={isLocked}
                            onChange={(e) => updateLine(v.id, { modelo: e.target.value, version: e.target.value })}
                            className={inputCls} placeholder="Ej. Accesorios..." />
                        </div>

                        {/* Precio U. Neto */}
                        <div className="col-span-6 sm:col-span-2">
                          <label className="block text-[9px] font-bold uppercase tracking-wider text-slate-500 mb-1">P. U. Neto</label>
                          <div className="relative">
                            <span className="absolute left-2 top-1/2 -translate-y-1/2 text-slate-500 text-xs">$</span>
                            <input type="text" value={formatMonto(v.precioUnitarioNet)} disabled={isLocked}
                              onChange={(e) => {
                                const neto = parseMonto(e.target.value);
                                updateLine(v.id, { 
                                  precioUnitarioNet: neto,
                                  _precioUnitarioBruto: Math.round(neto * 1.19)
                                });
                              }}
                              className={`${inputCls} pl-5 text-xs`} placeholder="0" />
                          </div>
                        </div>

                        {/* Precio U. Bruto */}
                        <div className="col-span-6 sm:col-span-2">
                          <label className="block text-[9px] font-bold uppercase tracking-wider text-slate-500 mb-1">P. U. Bruto</label>
                          <div className="relative">
                            <span className="absolute left-2 top-1/2 -translate-y-1/2 text-slate-500 text-xs">$</span>
                            <input type="text" value={formatMonto(v._precioUnitarioBruto ?? Math.round((v.precioUnitarioNet || 0) * 1.19))} disabled={isLocked}
                              onChange={(e) => {
                                const bruto = parseMonto(e.target.value);
                                updateLine(v.id, { 
                                  precioUnitarioNet: Math.round(bruto / 1.19),
                                  _precioUnitarioBruto: bruto
                                });
                              }}
                              className={`${inputCls} pl-5 text-xs`} placeholder="0" />
                          </div>
                        </div>

                        {/* Total Neto */}
                        <div className="col-span-6 sm:col-span-2">
                          <label className="block text-[9px] font-bold uppercase tracking-wider text-slate-500 mb-1">Total Neto</label>
                          <div className="relative">
                            <span className="absolute left-2 top-1/2 -translate-y-1/2 text-slate-500 text-xs">$</span>
                            <input type="text" value={formatMonto(lineNeto)} disabled
                              className={`${inputCls} pl-5 bg-slate-900/30 text-emerald-400 font-semibold text-xs`} />
                          </div>
                        </div>

                        {/* Total Bruto */}
                        <div className="col-span-6 sm:col-span-2">
                          <label className="block text-[9px] font-bold uppercase tracking-wider text-slate-500 mb-1">Total Bruto</label>
                          <div className="relative">
                            <span className="absolute left-2 top-1/2 -translate-y-1/2 text-slate-500 text-xs">$</span>
                            <input type="text" value={formatMonto(Math.round(lineNeto * 1.19))} disabled
                              className={`${inputCls} pl-5 bg-slate-900/30 text-emerald-400 font-semibold text-xs`} />
                          </div>
                        </div>
                      </div>
                    </div>
                  ) : (
                  <div className="flex flex-col gap-3 mt-2 pt-2 border-t border-dark-border/40">
                    {/* FILA 1: Estructural (Cant., Marca, Modelo, Año) */}
                    <div className="grid grid-cols-12 gap-2">
                      {/* Cant. */}
                      <div className="col-span-3 sm:col-span-1">
                    <label className="block text-[9px] font-bold uppercase tracking-wider text-slate-500 mb-1">Cant.</label>
                    <input type="text" value={v.cantidad || ""} disabled={isLocked}
                      onChange={(e) => updateLine(v.id, { cantidad: parseInt(e.target.value.replace(/\D/g, "")) || 0 })}
                      className={inputCls} placeholder="1" />
                  </div>

                  {/* Marca */}
                  <div className="col-span-9 sm:col-span-3 relative">
                    <label className="block text-[9px] font-bold uppercase tracking-wider text-slate-500 mb-1">Marca</label>
                    <button
                      type="button"
                      disabled={!canEditStructure || isLocked}
                      onClick={() => {
                        const isOpen = openDropdown?.vehicleId === v.id && openDropdown.field === "marca";
                        setOpenDropdown(isOpen ? null : { vehicleId: v.id, field: "marca" });
                        if (!isOpen) setBrandSearch("");
                      }}
                      className={`${inputCls} text-left flex items-center justify-between gap-1`}
                    >
                      <span className={v.marca ? "text-white truncate text-xs" : "text-slate-500"}>{v.marca || "Marca..."}</span>
                      <ChevronDown className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                    </button>
                    {openDropdown?.vehicleId === v.id && openDropdown.field === "marca" && (
                      <div ref={dropdownRef} className="absolute z-50 left-0 right-0 top-full mt-1 rounded-xl shadow-2xl flex flex-col"
                        style={{ background: "var(--dropdown-bg)", border: "1px solid var(--card-border)", maxHeight: 260 }}>
                        <div className="px-3 py-2 shrink-0" style={{ borderBottom: "1px solid var(--card-border)", background: "var(--dropdown-bg)" }}>
                          <input
                            ref={brandInputRef}
                            type="text"
                            value={brandSearch}
                            onChange={e => setBrandSearch(e.target.value)}
                            placeholder="Buscar marca..."
                            className="w-full bg-transparent text-xs outline-none placeholder:text-slate-500"
                            style={{ color: "var(--input-text)" }}
                            onKeyDown={e => {
                              if (e.key === "Enter") {
                                const filtered = priceBrands.filter(b => b.toLowerCase().includes(brandSearch.toLowerCase()));
                                const pick = filtered[0] || brandSearch.trim();
                                if (pick) { selectMarca(v.id, pick); setOpenDropdown(null); }
                              }
                              if (e.key === "Escape") setOpenDropdown(null);
                            }}
                          />
                        </div>
                        <div className="overflow-y-auto animate-in fade-in duration-200" style={{ maxHeight: 200 }}>
                          {priceBrands
                            .filter(b => b.toLowerCase().includes(brandSearch.toLowerCase()))
                            .map(b => (
                              <button key={b} type="button"
                                onMouseDown={() => { selectMarca(v.id, b); setOpenDropdown(null); setBrandSearch(""); }}
                                className="w-full text-left px-3 py-2 text-xs hover:bg-corporate-blue/20 transition-colors cursor-pointer flex items-center gap-2"
                                style={{ borderBottom: "1px solid var(--card-border)", color: "var(--dropdown-text)" }}>
                                <span className="w-2 h-2 rounded-full bg-corporate-blue shrink-0" />
                                {b}
                              </button>
                            ))
                          }
                          {brandSearch.trim() && !priceBrands.some(b => b.toLowerCase() === brandSearch.toLowerCase()) && (
                            <button type="button"
                              onMouseDown={() => { selectMarca(v.id, brandSearch.trim()); setOpenDropdown(null); setBrandSearch(""); }}
                              className="w-full text-left px-3 py-2 text-xs hover:bg-slate-600/30 transition-colors cursor-pointer flex items-center gap-2 italic"
                              style={{ color: "var(--muted-text)" }}>
                              <span className="w-2 h-2 rounded-full bg-slate-500 shrink-0" />
                              Usar "{brandSearch.trim()}"
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Modelo */}
                  <div className="col-span-8 sm:col-span-6 relative">
                    <label className="block text-[9px] font-bold uppercase tracking-wider text-slate-500 mb-1">Modelo</label>
                    <button
                      type="button"
                      disabled={!canEditStructure || isLocked}
                      onClick={() => {
                        const isOpen = openDropdown?.vehicleId === v.id && openDropdown.field === "modelo";
                        setOpenDropdown(isOpen ? null : { vehicleId: v.id, field: "modelo" });
                        if (!isOpen) setModelSearch("");
                      }}
                      className={`${inputCls} text-left flex items-center justify-between gap-1`}
                    >
                      <span className={v.modelo ? "text-white truncate text-xs" : "text-slate-500"}>{v.modelo || "Seleccionar modelo..."}</span>
                      <ChevronDown className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                    </button>
                    {openDropdown?.vehicleId === v.id && openDropdown.field === "modelo" && (
                      <div ref={dropdownRef} className="absolute z-50 left-0 right-0 top-full mt-1 rounded-xl shadow-2xl flex flex-col"
                        style={{ background: "var(--dropdown-bg)", border: "1px solid var(--card-border)", maxHeight: 300, minWidth: 280 }}>
                        <div className="px-3 py-2 shrink-0" style={{ borderBottom: "1px solid var(--card-border)", background: "var(--dropdown-bg)" }}>
                          <input
                            ref={modelInputRef}
                            type="text"
                            value={modelSearch}
                            onChange={e => setModelSearch(e.target.value)}
                            placeholder={v.marca ? `Buscar modelo de ${v.marca}...` : "Selecciona primero una marca"}
                            disabled={!v.marca}
                            className="w-full bg-transparent text-xs outline-none placeholder:text-slate-500 disabled:opacity-40"
                            style={{ color: "var(--input-text)" }}
                            onKeyDown={e => {
                              if (e.key === "Escape") setOpenDropdown(null);
                              if (e.key === "Enter") {
                                const filtered = modelsForMarca(v.marca).filter(e =>
                                  e.version.toLowerCase().includes(modelSearch.toLowerCase())
                                );
                                if (filtered[0]) { selectModelo(v.id, filtered[0]); setOpenDropdown(null); }
                              }
                            }}
                          />
                        </div>
                        <div className="overflow-y-auto animate-in fade-in duration-200" style={{ maxHeight: 240 }}>
                          {!v.marca ? (
                            <p className="px-3 py-3 text-xs text-slate-500">Selecciona primero una marca.</p>
                          ) : (
                            <>
                              {modelsForMarca(v.marca).filter(e =>
                                e.version.toLowerCase().includes(modelSearch.toLowerCase())
                              ).map((entry: any) => (
                                <button key={entry.id} type="button"
                                  onMouseDown={() => { selectModelo(v.id, entry); setOpenDropdown(null); setModelSearch(""); }}
                                  className="w-full text-left px-3 py-2.5 text-xs hover:bg-corporate-blue/20 transition-colors cursor-pointer flex items-center justify-between gap-2"
                                  style={{ borderBottom: "1px solid var(--card-border)" }}>
                                  <span style={{ color: "var(--dropdown-text)" }}>{entry.version}</span>
                                  <span className="font-mono text-green-400 shrink-0 text-[11px]">${entry.precioSinIva.toLocaleString("es-CL")}</span>
                                </button>
                              ))}
                              
                              {modelSearch.trim() && !modelsForMarca(v.marca).some(e => e.version.toLowerCase() === modelSearch.trim().toLowerCase()) && (
                                <button type="button"
                                  onMouseDown={() => {
                                    selectModelo(v.id, {
                                      marca: v.marca,
                                      version: modelSearch.trim(),
                                      precioSinIva: 0,
                                      bonoStellantis: 0,
                                      bonoRed: 0,
                                      bonoFi: 0
                                    });
                                    setOpenDropdown(null);
                                    setModelSearch("");
                                  }}
                                  className="w-full text-left px-3 py-2 text-xs hover:bg-slate-600/30 transition-colors cursor-pointer flex items-center gap-2 italic"
                                  style={{ color: "var(--muted-text)" }}>
                                  <span className="w-2 h-2 rounded-full bg-slate-500 shrink-0" />
                                  Usar "{modelSearch.trim()}"
                                </button>
                              )}
                              
                              {modelsForMarca(v.marca).length === 0 && !modelSearch.trim() && (
                                <p className="px-3 py-3 text-xs text-slate-500">
                                  Sin modelos en lista de precios para esta marca. Escribe uno nuevo.
                                </p>
                              )}
                            </>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Año */}
                  <div className="col-span-4 sm:col-span-2">
                    <label className="block text-[9px] font-bold uppercase tracking-wider text-slate-500 mb-1">Año</label>
                    <input type="text" value={v.anio ?? ""} disabled={!canEditStructure || isLocked}
                      onChange={(e) => updateLine(v.id, { anio: parseInt(e.target.value.replace(/\D/g, "")) || null })}
                      className={inputCls} placeholder="2026" />
                  </div>
                </div>

                {/* FILA 1.5: Condición (Nuevo/Usado) y Tipo de Vehículo (autocompletado por CIT) */}
                <div className="grid grid-cols-12 gap-2">
                  <div className="col-span-4 sm:col-span-3">
                    <label className="block text-[9px] font-bold uppercase tracking-wider text-slate-500 mb-1">Condición</label>
                    <select value={v.condicion || "Nuevo"} disabled={isLocked}
                      onChange={(e) => updateLine(v.id, { condicion: e.target.value })}
                      className={inputCls}>
                      <option value="Nuevo">Nuevo</option>
                      <option value="Usado">Usado</option>
                    </select>
                  </div>
                  <div className="col-span-8 sm:col-span-9">
                    <label className="block text-[9px] font-bold uppercase tracking-wider text-slate-500 mb-1" title="Se autocompleta buscando el CIT del vehículo en la homologación del SII; si no encuentra, escríbelo a mano.">
                      Tipo de Vehículo
                    </label>
                    <input type="text" value={v.tipoVehiculo || ""} disabled={isLocked}
                      onChange={(e) => updateLine(v.id, { tipoVehiculo: e.target.value })}
                      placeholder="Ej: Furgón, SUV, Station Wagon..."
                      className={inputCls} />
                  </div>
                </div>

                {/* FILA 2: Comerciales - Inputs en Pesos $ (P. Lista, Bono Stellantis, Bono RED, Descuento Total) */}
                <div className="grid grid-cols-12 gap-2 pt-2 border-t border-dark-border/40">
                  {/* P. Lista */}
                  <div className="col-span-6 sm:col-span-3">
                    <label className="block text-[9px] font-bold uppercase tracking-wider text-slate-500 mb-1">P. Lista</label>
                    <div className="relative">
                      <span className="absolute left-2 top-1/2 -translate-y-1/2 text-slate-500 text-xs">$</span>
                      <input type="text" value={formatMonto(v.precioLista)} disabled={isLocked}
                        onChange={(e) => updateLine(v.id, { precioLista: parseMonto(e.target.value) })}
                        className={`${inputCls} pl-5 text-xs`} placeholder="0" />
                    </div>
                  </div>

                  {/* Bono Stellantis */}
                  <div className="col-span-6 sm:col-span-3">
                    <label className="block text-[9px] font-bold uppercase tracking-wider text-slate-500 mb-1">Bono Stellantis</label>
                    <div className="relative">
                      <span className="absolute left-2 top-1/2 -translate-y-1/2 text-slate-500 text-xs">$</span>
                      <input type="text" value={formatMonto(v.bonoStellantis)} disabled={isLocked}
                        onChange={(e) => updateLine(v.id, { bonoStellantis: parseMonto(e.target.value) })}
                        className={`${inputCls} pl-5 text-xs`} placeholder="0" />
                    </div>
                  </div>

                  {/* Bono RED */}
                  <div className="col-span-6 sm:col-span-3">
                    <label className="block text-[9px] font-bold uppercase tracking-wider text-slate-500 mb-1">Bono RED</label>
                    <div className="relative">
                      <span className="absolute left-2 top-1/2 -translate-y-1/2 text-slate-500 text-xs">$</span>
                      <input type="text" value={formatMonto(v.bonoRed)} disabled={isLocked}
                        onChange={(e) => updateLine(v.id, { bonoRed: parseMonto(e.target.value) })}
                        className={`${inputCls} pl-5 text-xs`} placeholder="0" />
                    </div>
                  </div>

                  {/* Descuento Total */}
                  <div className="col-span-6 sm:col-span-3">
                    <label className="block text-[9px] font-bold uppercase tracking-wider text-slate-500 mb-1 truncate" title="Descuento Flota">Descuento total</label>
                    <div className="relative">
                      <span className="absolute left-2 top-1/2 -translate-y-1/2 text-slate-500 text-xs">$</span>
                      <input type="text" value={formatMonto((v.bonoStellantis || 0) + (v.bonoRed || 0))} disabled
                        className={`${inputCls} pl-5 bg-slate-900/30 text-slate-400 text-xs`} />
                    </div>
                  </div>
                </div>

                {/* FILA 3: Comerciales - Bono F&I, Precio U. Neto, Precio U. Bruto, Total Neto, Total Bruto */}
                <div className="grid grid-cols-12 gap-2 pt-2 border-t border-dark-border/40">
                  {/* Bono F&I */}
                  <div className="col-span-6 sm:col-span-3">
                    <label className="block text-[9px] font-bold uppercase tracking-wider text-slate-500 mb-1">Bono F&I</label>
                    <div className="relative">
                      <span className="absolute left-2 top-1/2 -translate-y-1/2 text-slate-500 text-xs">$</span>
                      <input type="text" value={formatMonto(v.bonoFi)} disabled={isLocked || quote.conditions.formaPago !== "Crédito"}
                        onChange={(e) => updateLine(v.id, { bonoFi: parseMonto(e.target.value) })}
                        className={`${inputCls} pl-5 text-xs`} placeholder="0" />
                    </div>
                  </div>

                  {/* Precio U. Neto */}
                  <div className="col-span-6 sm:col-span-3">
                    <label className="block text-[9px] font-bold uppercase tracking-wider text-slate-500 mb-1">Precio U. Neto</label>
                    <div className="relative">
                      <span className="absolute left-2 top-1/2 -translate-y-1/2 text-slate-500 text-xs">$</span>
                      <input type="text" value={formatMonto(v.precioUnitarioNet)} disabled
                        className={`${inputCls} pl-5 bg-slate-900/30 text-slate-300 font-semibold text-xs`} />
                    </div>
                  </div>

                  {/* Precio U. Bruto */}
                  <div className="col-span-6 sm:col-span-2">
                    <label className="block text-[9px] font-bold uppercase tracking-wider text-slate-500 mb-1">Precio U. Bruto</label>
                    <div className="relative">
                      <span className="absolute left-2 top-1/2 -translate-y-1/2 text-slate-500 text-xs">$</span>
                      <input type="text" value={formatMonto(Math.round(v.precioUnitarioNet * 1.19))} disabled
                        className={`${inputCls} pl-5 bg-slate-900/30 text-slate-300 text-xs`} />
                    </div>
                  </div>

                  {/* Total Neto */}
                  <div className="col-span-6 sm:col-span-2">
                    <label className="block text-[9px] font-bold uppercase tracking-wider text-slate-500 mb-1">Total Neto</label>
                    <div className="relative">
                      <span className="absolute left-2 top-1/2 -translate-y-1/2 text-slate-500 text-xs">$</span>
                      <input type="text" value={formatMonto(lineNeto)} disabled
                        className={`${inputCls} pl-5 bg-slate-900/30 text-corporate-blueLight font-semibold text-xs`} />
                    </div>
                  </div>

                  {/* Total Bruto */}
                  <div className="col-span-6 sm:col-span-2">
                    <label className="block text-[9px] font-bold uppercase tracking-wider text-slate-500 mb-1">Total Bruto</label>
                    <div className="relative">
                      <span className="absolute left-2 top-1/2 -translate-y-1/2 text-slate-500 text-xs">$</span>
                      <input type="text" value={formatMonto(lineBruto)} disabled
                        className={`${inputCls} pl-5 bg-slate-900/30 text-slate-300 text-xs`} />
                    </div>
                  </div>
                </div>
                </div>
                  )
                )}
              </div>
            );
          })
        )}

        {quote.vehicles.length > 0 && allowAdd && (
          <div className="flex gap-2">
            <button onClick={addLine}
              className="flex-1 px-3 py-2 bg-dark-bg border border-dashed border-dark-border hover:bg-slate-800 text-white rounded-lg inline-flex items-center justify-center gap-1.5 text-xs">
              <Plus className="w-3.5 h-3.5 text-corporate-blue" /> Agregar Vehículo
            </button>
            <button onClick={addAdicionalLine}
              className="flex-1 px-3 py-2 bg-dark-bg border border-dashed border-dark-border hover:bg-slate-800 text-white rounded-lg inline-flex items-center justify-center gap-1.5 text-xs">
              <Plus className="w-3.5 h-3.5 text-corporate-blue" /> Agregar Ítem Adicional
            </button>
          </div>
        )}

        {/* Condiciones — acordeón */}
        <div id={isFinal ? "conditions-final" : "conditions-prelim"}
          className="p-2 rounded-lg flex flex-col gap-1.5 group border transition-all duration-300 relative border-emerald-500/20 hover:border-emerald-500/40 bg-emerald-500/5 border-l-4 border-l-emerald-500 shadow-[0_0_15px_rgba(16,185,129,0.03)]"
        >
          <div className="flex items-center justify-between cursor-pointer" onClick={onToggleConditions}>
            <div className="flex items-center gap-2">
              <button type="button" 
                className="p-1 rounded transition-colors"
                style={{ color: "var(--muted-text)" }}
                onMouseEnter={(e) => e.currentTarget.style.background = "var(--table-row-hover)"}
                onMouseLeave={(e) => e.currentTarget.style.background = "transparent"}
              >
                {conditionsExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
              </button>
              <span className="text-[13px] font-semibold text-emerald-500">
                Condiciones Comerciales
              </span>
            </div>
            <ClipboardList className="w-4 h-4 opacity-50" style={{ color: "var(--muted-text)" }} />
          </div>
          
          {conditionsExpanded && (
          <div className="flex flex-col gap-2 mt-1 pt-3" style={{ borderTop: "1px solid var(--card-border)" }}>
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">Validez</label>
              <input type="text" value={quote.conditions.fechaValidez} disabled={isLocked}
                onChange={(e) => onConditionsChange({ ...quote.conditions, fechaValidez: e.target.value })}
                className={inputCls} />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">Lugar de entrega</label>
              <input type="text" value={quote.conditions.lugarEntrega} disabled={isLocked}
                onChange={(e) => onConditionsChange({ ...quote.conditions, lugarEntrega: e.target.value })}
                className={inputCls} />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">Plazo de entrega</label>
              <input type="text" value={quote.conditions.plazoEntrega} disabled={isLocked}
                onChange={(e) => onConditionsChange({ ...quote.conditions, plazoEntrega: e.target.value })}
                className={inputCls} />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">Garantía</label>
              <input type="text" value={quote.conditions.garantia} disabled={isLocked}
                onChange={(e) => onConditionsChange({ ...quote.conditions, garantia: e.target.value })}
                className={inputCls} />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">Forma de pago</label>
              <select
                value={dropdownValue}
                disabled={isLocked}
                onChange={(e) => {
                  const val = e.target.value;
                  const newFormaPago = val === "Otro" ? "" : val;
                  let newComentario = quote.conditions.comentario;
                  const CREDITO_MSG = "Valores no incluyen documentación del vehículo (permiso de circulación, soap, etc). Precios válidos únicamente con financiamiento Santander Consumer, pago vía transferencia y/o vale vista, según disponibilidad y Stock.";
                  const CONTADO_MSG = "Valores no incluyen documentación del vehículo (permiso de circulación, soap, etc). Precios válidos únicamente con medio de pago vía transferencia y/o vale vista, según disponibilidad y Stock.";
                  const MIXTO_MSG = "Valores no incluyen documentación. Precios a crédito válidos únicamente con financiamiento Santander Consumer. Precios al contado válidos vía transferencia o vale vista. Según disponibilidad y stock.";
                  
                  if (val === "Crédito") newComentario = CREDITO_MSG;
                  if (val === "Contado") newComentario = CONTADO_MSG;
                  if (val === "Contado / Crédito") newComentario = MIXTO_MSG;

                  onConditionsChange({ 
                    ...quote.conditions, 
                    formaPago: newFormaPago,
                    comentario: newComentario
                  });
                }}
                className={inputCls}
              >
                <option value="Contado">Contado</option>
                <option value="Crédito">Crédito</option>
                <option value="Contado / Crédito">Contado / Crédito</option>
                <option value="Por definir">Por definir</option>
                <option value="Otro">Otro (Escribir...)</option>
              </select>
            </div>
            {dropdownValue === "Otro" && (
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">Escriba forma de pago</label>
                <input
                  type="text"
                  value={quote.conditions.formaPago || ""}
                  disabled={isLocked}
                  onChange={(e) => {
                    const val = e.target.value;
                    let newComentario = quote.conditions.comentario;
                    const esCredito = val.trim().toLowerCase() === "crédito" || val.trim().toLowerCase() === "credito";
                    const esContado = val.trim().toLowerCase() === "contado";
                    const CREDITO_MSG = "Valores no incluyen documentación del vehículo (permiso de circulación, soap, etc). Precios válidos únicamente con financiamiento Santander Consumer, pago vía transferencia y/o vale vista, según disponibilidad y Stock.";
                    const CONTADO_MSG = "Valores no incluyen documentación del vehículo (permiso de circulación, soap, etc). Precios válidos únicamente con medio de pago vía transferencia y/o vale vista, según disponibilidad y Stock.";
                    
                    if (esCredito) newComentario = CREDITO_MSG;
                    if (esContado) newComentario = CONTADO_MSG;

                    onConditionsChange({ ...quote.conditions, formaPago: val, comentario: newComentario });
                  }}
                  placeholder="Ej: Leasing 36 meses, Contado 50%..."
                  className={inputCls}
                />
              </div>
            )}
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">Comentario / Observación</label>
              <textarea value={quote.conditions.comentario} disabled={isLocked}
                onChange={(e) => onConditionsChange({ ...quote.conditions, comentario: e.target.value })}
                className={`${inputCls} resize-none h-24`} />
            </div>
          </div>
          )}
        </div>
      </div>

      {/* Footer columna: totales + guardar */}
      <div className="border-t border-dark-border bg-dark-surface/80 px-4 py-3 space-y-2 shrink-0">
        <div className="flex items-center justify-between text-xs">
          <span className="text-slate-400">Vehículos</span>
          <span className="text-white font-semibold">{totals.vehicleCount}</span>
        </div>
        <div className="flex items-center justify-between text-xs">
          <span className="text-slate-400">Total neto</span>
          <span className="text-white">{formatMoney(totals.totalNeto)}</span>
        </div>
        <div className="flex items-center justify-between text-xs">
          <span className="text-slate-400">IVA (19%)</span>
          <span className="text-white">{formatMoney(totals.totalImpuesto)}</span>
        </div>
        <div className="flex items-center justify-between pt-2 border-t border-dark-border">
          <span className="text-sm font-semibold text-white">Total bruto</span>
          <span className={`text-lg font-semibold ${isFinal ? "text-corporate-orange" : "text-corporate-blue"}`}>
            {formatMoney(totals.totalBruto)}
          </span>
        </div>

        {/* Motivo del fracaso (si la cotización está Fracasada) */}
        {quote.status === "rechazada" && quote.closeReason && (
          <div className="mt-2 px-3 py-2 rounded-lg text-xs flex items-start gap-2 bg-red-500/10 border border-red-500/20 text-red-500 font-medium">
            <XCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
            <span><strong>Motivo del fracaso:</strong> {quote.closeReason}</span>
          </div>
        )}

        {!isLocked && (
          <div className="flex gap-2 mt-2">
            {onFracasar && quote.status !== "rechazada" && (
              <button
                onClick={() => setShowFracasarModal(true)}
                disabled={saving}
                className="flex-1 h-9 rounded-lg font-semibold text-sm flex items-center justify-center gap-2 transition-colors border disabled:opacity-50"
                style={{ background: 'rgba(239,68,68,0.08)', color: '#ef4444', borderColor: 'rgba(239,68,68,0.25)' }}
              >
                <XCircle className="w-4 h-4" /> Fracasar
              </button>
            )}
            <button
              onClick={() => onSave(quote.status || "vigente")}
              disabled={saving}
              className={`flex-1 h-9 rounded-lg font-semibold text-sm flex items-center justify-center gap-2 transition-colors ${
                isFinal
                  ? "bg-corporate-orange hover:bg-corporate-orange/90 text-white"
                  : "bg-corporate-blue hover:bg-corporate-blueDark text-white"
              } disabled:opacity-50 disabled:cursor-not-allowed`}
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              Guardar {isFinal ? "FINAL" : "preliminar"}
            </button>
          </div>
        )}
      </div>

      {/* Cuadro: Fracasar cotización con observación (componente compartido, también
          usado desde el aviso flotante de "cotización por vencer" en Header.tsx) */}
      <FracasarReasonModal
        isOpen={showFracasarModal}
        onClose={() => setShowFracasarModal(false)}
        onConfirm={(reason) => { setShowFracasarModal(false); onFracasar?.(reason); }}
        saving={saving}
      />
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────────────────
 * MODAL: Generar FINAL desde la PRELIMINAR
 * ───────────────────────────────────────────────────────────────────────── */

interface GenerateFinalModalProps {
  isOpen: boolean;
  preliminar: QuoteState | null;
  onClose: () => void;
  onConfirm: (selections: Array<{
    sourceVehicleId: string;
    cantidad: number;
    precioUnitarioNet: number;
    descuentoPct: number;
    precioLista: number;
    bonoStellantis: number;
    bonoRed: number;
    bonoFi: number;
  }>) => Promise<void>;
}

function GenerateFinalModal({ isOpen, preliminar, onClose, onConfirm }: GenerateFinalModalProps) {
  const [picked, setPicked] = useState<Record<string, {
    selected: boolean;
    cantidad: number;
    precioUnitarioNet: number;
    descuentoPct: number | string;
    precioLista: number;
    bonoStellantis: number;
    bonoRed: number;
    bonoFi: number;
  }>>({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen && preliminar) {
      const init: typeof picked = {};
      preliminar.vehicles.forEach((v) => {
        init[v.id] = {
          selected: false,
          cantidad: v.cantidad,
          precioUnitarioNet: v.precioUnitarioNet,
          descuentoPct: v.descuentoPct,
          precioLista: v.precioLista,
          bonoStellantis: v.bonoStellantis,
          bonoRed: v.bonoRed,
          bonoFi: v.bonoFi,
        };
      });
      setPicked(init);
    }
  }, [isOpen, preliminar]);

  if (!isOpen || !preliminar) return null;

  const selectedCount = Object.values(picked).filter((p) => p.selected).length;
  const totalNeto = preliminar.vehicles.reduce((acc, v) => {
    const p = picked[v.id];
    if (!p?.selected) return acc;
    return acc + p.cantidad * p.precioUnitarioNet;
  }, 0);

  const handleConfirm = async () => {
    const selections = preliminar.vehicles
      .filter((v) => picked[v.id]?.selected)
      .map((v) => ({
        sourceVehicleId: v.id,
        cantidad: picked[v.id].cantidad,
        precioUnitarioNet: picked[v.id].precioUnitarioNet,
        descuentoPct: parseFloat(String(picked[v.id].descuentoPct || 0).replace(/,/g, '.')) || 0,
        precioLista: picked[v.id].precioLista,
        bonoStellantis: picked[v.id].bonoStellantis,
        bonoRed: picked[v.id].bonoRed,
        bonoFi: picked[v.id].bonoFi,
      }));
    setSubmitting(true);
    try {
      await onConfirm(selections);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[130] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="bg-dark-bg border border-dark-border rounded-2xl shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col">
        <div className="px-6 py-4 border-b border-dark-border flex items-center justify-between">
          <div>
            <h3 className="text-lg font-semibold text-white">Marcar compra real</h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Selecciona los vehículos que el cliente confirmó. La preliminar se bloqueará y se generará la cotización FINAL.
            </p>
          </div>
          <button onClick={onClose} className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto custom-scrollbar p-6 space-y-2">
          {preliminar.vehicles.length === 0 && (
            <p className="text-center text-slate-500 text-sm py-8">La preliminar no tiene vehículos.</p>
          )}
          {preliminar.vehicles.map((v) => {
            const sel = picked[v.id] ?? {
              selected: false,
              cantidad: v.cantidad,
              precioUnitarioNet: v.precioUnitarioNet,
              descuentoPct: v.descuentoPct,
              precioLista: v.precioLista,
              bonoStellantis: v.bonoStellantis,
              bonoRed: v.bonoRed,
              bonoFi: v.bonoFi,
            };
            return (
              <label key={v.id} className={`block border rounded-xl p-3 cursor-pointer transition-colors ${
                sel.selected ? "border-corporate-orange/50 bg-corporate-orange/5" : "border-dark-border bg-dark-surface/40 hover:border-slate-600"
              }`}>
                <div className="flex items-center gap-3">
                  <input type="checkbox" checked={sel.selected}
                    onChange={(e) => setPicked({ ...picked, [v.id]: { ...sel, selected: e.target.checked } })}
                    className="w-4 h-4 accent-corporate-orange" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-white truncate">
                      {v.marca} {v.modelo} {v.anio ?? ""}
                    </p>
                    <p className="text-xs text-slate-400 truncate">{v.version ?? "—"}</p>
                  </div>
                </div>

                {sel.selected && (
                  <div className="grid grid-cols-12 gap-2 mt-3 pl-7">
                    <div className="col-span-4 sm:col-span-2">
                      <label className="block text-[9px] font-bold uppercase tracking-wider text-slate-500 mb-1">Cantidad</label>
                      <input type="text" value={sel.cantidad || ""}
                        onChange={(e) => setPicked({ ...picked, [v.id]: { ...sel, cantidad: parseInt(e.target.value.replace(/\D/g, "")) || 0 } })}
                        className="w-full bg-slate-900/50 border border-dark-border rounded-lg px-2 py-1 text-white text-sm" />
                    </div>
                    <div className="col-span-8 sm:col-span-3">
                      <label className="block text-[9px] font-bold uppercase tracking-wider text-slate-500 mb-1">Precio Lista</label>
                      <input type="text" value={formatMonto(sel.precioLista)}
                        onChange={(e) => {
                          const pLista = parseMonto(e.target.value);
                          const net = pLista - ((sel.bonoStellantis || 0) + (sel.bonoRed || 0)) - (sel.bonoFi || 0);
                          setPicked({ ...picked, [v.id]: { ...sel, precioLista: pLista, precioUnitarioNet: net } });
                        }}
                        className="w-full bg-slate-900/50 border border-dark-border rounded-lg px-2 py-1 text-white text-sm" />
                    </div>
                    <div className="col-span-6 sm:col-span-2">
                      <label className="block text-[9px] font-bold uppercase tracking-wider text-slate-500 mb-1">B. Stellantis</label>
                      <input type="text" value={formatMonto(sel.bonoStellantis)}
                        onChange={(e) => {
                          const bStel = parseMonto(e.target.value);
                          const net = (sel.precioLista || 0) - (bStel + (sel.bonoRed || 0)) - (sel.bonoFi || 0);
                          setPicked({ ...picked, [v.id]: { ...sel, bonoStellantis: bStel, precioUnitarioNet: net } });
                        }}
                        className="w-full bg-slate-900/50 border border-dark-border rounded-lg px-2 py-1 text-white text-sm" />
                    </div>
                    <div className="col-span-6 sm:col-span-2">
                      <label className="block text-[9px] font-bold uppercase tracking-wider text-slate-500 mb-1">B. RED</label>
                      <input type="text" value={formatMonto(sel.bonoRed)}
                        onChange={(e) => {
                          const bRed = parseMonto(e.target.value);
                          const net = (sel.precioLista || 0) - ((sel.bonoStellantis || 0) + bRed) - (sel.bonoFi || 0);
                          setPicked({ ...picked, [v.id]: { ...sel, bonoRed: bRed, precioUnitarioNet: net } });
                        }}
                        className="w-full bg-slate-900/50 border border-dark-border rounded-lg px-2 py-1 text-white text-sm" />
                    </div>
                    <div className="col-span-12 sm:col-span-3">
                      <label className="block text-[9px] font-bold uppercase tracking-wider text-slate-500 mb-1">Bono F&I</label>
                      <input type="text" value={formatMonto(sel.bonoFi)}
                        onChange={(e) => {
                          const bFi = parseMonto(e.target.value);
                          const net = (sel.precioLista || 0) - ((sel.bonoStellantis || 0) + (sel.bonoRed || 0)) - bFi;
                          setPicked({ ...picked, [v.id]: { ...sel, bonoFi: bFi, precioUnitarioNet: net } });
                        }}
                        className="w-full bg-slate-900/50 border border-dark-border rounded-lg px-2 py-1 text-white text-sm" />
                    </div>
                    <div className="col-span-2 sm:col-span-6 mt-1 text-[11px] text-slate-400">
                      Precio U. Neto: <span className="font-semibold text-white">${formatMonto(sel.precioUnitarioNet)}</span>
                    </div>
                    <div className="col-span-2 sm:col-span-6 mt-1 text-[11px] text-slate-400 text-right">
                      Total Neto: <span className="font-semibold text-corporate-blueLight">${formatMonto(sel.precioUnitarioNet * (sel.cantidad || 0))}</span>
                    </div>
                  </div>
                )}
              </label>
            );
          })}
        </div>

        <div className="px-6 py-4 border-t border-dark-border flex items-center justify-between gap-3 bg-dark-surface/40">
          <div className="text-sm">
            <span className="text-slate-400">{selectedCount} vehículo(s) · Total neto: </span>
            <span className="text-white font-semibold">{formatMoney(totalNeto)}</span>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={onClose}
              className="px-4 py-2 text-sm font-semibold rounded-lg"
              style={{ color: "var(--muted-text)", background: "var(--card-bg)", border: "1px solid var(--card-border)" }}>
              Cancelar
            </button>
            <button
              onClick={handleConfirm}
              disabled={selectedCount === 0 || submitting}
              className="px-4 py-2 bg-corporate-orange hover:bg-corporate-orange/90 text-white rounded-lg text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4" />}
              Generar cotización FINAL
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────────────────
 * EDITOR PRINCIPAL
 * ───────────────────────────────────────────────────────────────────────── */

export default function QuoteProjectEditor({ isOpen, onClose, client, initialData, onSave }: QuoteProjectEditorProps) {
  const { user } = useAuth();
  const canEdit = useMemo(() => {
    if (!user) return false;
    if (user.role === "Administrador" || user.role === "Jefatura") return true;
    const clientOwnerId = initialData?.client?.ownerId || client?.ownerId || initialData?.client?.creatorId || client?.creatorId;
    return !clientOwnerId || clientOwnerId === user.id;
  }, [user, initialData, client]);

  const [projectName, setProjectName] = useState("Nuevo Proyecto de Flota");
  const [projectStage, setProjectStage] = useState("preliminar");
  const [projectDate, setProjectDate] = useState("");
  const [estimatedPurchaseMonth, setEstimatedPurchaseMonth] = useState<number | null>(null);
  const [estimatedPurchaseYear, setEstimatedPurchaseYear] = useState<number | null>(null);
  const [preliminar, setPreliminar] = useState<QuoteState | null>(null);
  const [final, setFinal] = useState<QuoteState | null>(null);
  // SalesPath automático
  const [currentSalesStage, setCurrentSalesStage] = useState<SalesStage>(
    (initialData?.salesStage as SalesStage) || "Contacto Inicial"
  );

  const [savingPrel, setSavingPrel] = useState(false);
  const [savingFinal, setSavingFinal] = useState(false);
  const [generateModalOpen, setGenerateModalOpen] = useState(false);
  const [toast, setToast] = useState<{ kind: "ok" | "err"; msg: string } | null>(null);
  const [isPDFModalOpen, setIsPDFModalOpen] = useState(false);
  const [showEmailPreview, setShowEmailPreview] = useState(false);
  const [autoOpenSend, setAutoOpenSend] = useState(false);
  const [autoOpenWhatsApp, setAutoOpenWhatsApp] = useState(false);
  const [triggerPrint, setTriggerPrint] = useState(false);
  const [showMedioModal, setShowMedioModal] = useState(false);
  const [showSaveSuccessModal, setShowSaveSuccessModal] = useState(false);
  
  const [prelConditionsExpanded, setPrelConditionsExpanded] = useState(false);
  const [finalConditionsExpanded, setFinalConditionsExpanded] = useState(false);
  const [showConditionsAlert, setShowConditionsAlert] = useState(false);
  const [pendingSaveStatus, setPendingSaveStatus] = useState<string | null>(null);

  // --- Estado Modal Calculadora de Trámites ---
  const [tramitesModalOpen, setTramitesModalOpen] = useState(false);

  const handlePegarTramitesEnComentario = (texto: string) => {
    const append = (prev: string) => prev ? prev + "\n\n" + texto : texto;
    if (preliminar) {
      setPreliminar((p) => p ? { ...p, conditions: { ...p.conditions, comentario: append(p.conditions.comentario) } } : p);
    } else if (final) {
      setFinal((f) => f ? { ...f, conditions: { ...f.conditions, comentario: append(f.conditions.comentario) } } : f);
    }
  };

  const [alertModalMessage, setAlertModalMessage] = useState<string | null>(null);

  // --- Estado Modal Calculadora ---
  const [calcModalState, setCalcModalState] = useState<{
    isOpen: boolean;
    quoteKind: "PRELIMINAR" | "FINAL";
    vehicleIndex: number;
    vehicleId: string;
    priceEntry: any;
  }>({
    isOpen: false,
    quoteKind: "PRELIMINAR",
    vehicleIndex: -1,
    vehicleId: "",
    priceEntry: null,
  });

  const openCalculadora = (quoteKind: "PRELIMINAR" | "FINAL", idx: number, vehicleId: string, priceEntry: any) => {
    const targetQuote = quoteKind === "PRELIMINAR" ? preliminar : final;
    const vehicle = targetQuote?.vehicles.find((v) => v.id === vehicleId);
    
    if (!vehicle?.marca || !vehicle?.modelo) {
      setAlertModalMessage("Por favor selecciona un vehículo antes de abrir la calculadora de precios.");
      return;
    }

    setShowSaveSuccessModal(false); // descartar cualquier confirmación previa visible
    setCalcModalState({ isOpen: true, quoteKind, vehicleIndex: idx, vehicleId, priceEntry });
  };

  const handleApplyCalculadora = (calculatedData: any) => {
    const { quoteKind, vehicleId } = calcModalState;
    const targetQuote = quoteKind === "PRELIMINAR" ? preliminar : final;
    if (!targetQuote) return;

    const newVehicles = targetQuote.vehicles.map((v) => {
      if (v.id === vehicleId) {
        return {
          ...v,
          precioUnitarioNet: calculatedData.precioNetoFinal,
          descuentoPct: calculatedData.descuentoPct,
          bonoStellantis: calculatedData.bonoStellantisFinal,
          bonoRed: calculatedData.bonoRedFinal,
          bonoFi: calculatedData.bonoFiFinal,
          calcConfig: calculatedData.config ?? v.calcConfig ?? null,
        };
      }
      return v;
    });

    const updatedQuote = { ...targetQuote, vehicles: newVehicles };

    if (quoteKind === "PRELIMINAR") {
      setPreliminar(updatedQuote);
    } else {
      setFinal(updatedQuote);
    }

    setCalcModalState((prev) => ({ ...prev, isOpen: false }));
  };

  // Cargar proyecto desde initialData
  useEffect(() => {
    if (!isOpen) return;
    if (initialData) {
      setProjectName(initialData.name || "Nuevo Proyecto");
      setProjectStage(initialData.stage || "preliminar");
      setProjectDate(initialData.date || "");
      setEstimatedPurchaseMonth(initialData.estimatedPurchaseMonth || null);
      setEstimatedPurchaseYear(initialData.estimatedPurchaseYear || null);
      const loadedStage = (initialData.salesStage as SalesStage) || "Contacto Inicial";
      setCurrentSalesStage(loadedStage);
      const quotes = Array.isArray(initialData.quotes) ? initialData.quotes : [];
      const prel = quotes.find((q: any) => q.kind === "PRELIMINAR");
      const fin = quotes.find((q: any) => q.kind === "FINAL");
      setPreliminar(prel ? quoteFromApi(prel) : null);
      setFinal(fin ? quoteFromApi(fin) : null);

      // ── Auto-corrección al abrir: si ya hay vehículos pero stage es "Contacto Inicial", avanzar a "Análisis"
      if (loadedStage === "Contacto Inicial" && initialData.id && initialData.stage !== "rechazada") {
        const prelVehicles = prel?.vehicles ?? [];
        if (prelVehicles.length > 0) {
          // Avanzar silenciosamente vía API
          fetch(`/api/quote-projects/${initialData.id}/stage`, {
            method: "PATCH",
            headers: { 
              "Content-Type": "application/json",
              "x-user-id": user?.id || "",
              "x-user-role": user?.role || "",
              "x-user-email": user?.email || ""
            },
            body: JSON.stringify({ salesStage: "Análisis" }),
          }).then((res) => {
            if (res.ok) {
              setCurrentSalesStage("Análisis");
              initialData.salesStage = "Análisis";
            }
          }).catch(() => {});
        }
      }
    } else {
      setProjectName("Nuevo Proyecto");
      setProjectStage("preliminar");
      setProjectDate(new Date().toLocaleDateString("es-CL", { day: "2-digit", month: "2-digit", year: "numeric" }));
      setCurrentSalesStage("Contacto Inicial");
      setPreliminar(null);
      setFinal(null);
    }
  }, [isOpen, initialData]);

  // ── Auto-avance del SalesPath ─────────────────────────────────────────
  const STAGE_ORDER: SalesStage[] = ["Contacto Inicial", "Análisis", "Cotización Enviada", "Negociación", "Cierre"];

  const advanceSalesStage = async (target: SalesStage, forceEvenIfAhead = false) => {
    const projectId = initialData?.id;
    if (!projectId) return;
    const currentIdx = STAGE_ORDER.indexOf(currentSalesStage);
    const targetIdx  = STAGE_ORDER.indexOf(target);
    // Solo avanzar, nunca retroceder (excepto cuando se pide forzar)
    if (!forceEvenIfAhead && targetIdx <= currentIdx) return;
    try {
      const res = await fetch(`/api/quote-projects/${projectId}/stage`, {
        method: "PATCH",
        headers: { 
          "Content-Type": "application/json",
          "x-user-id": user?.id || "",
          "x-user-role": user?.role || "",
          "x-user-email": user?.email || ""
        },
        body: JSON.stringify({ salesStage: target }),
      });
      if (res.ok) {
        setCurrentSalesStage(target);
        if (initialData) initialData.salesStage = target;
      }
    } catch { /* silencioso */ }
  };

  const regressSalesStage = async (target: SalesStage) => {
    // Retroceder explícitamente (ej: al borrar todos los vehículos)
    const projectId = initialData?.id;
    if (!projectId) return;
    try {
      const res = await fetch(`/api/quote-projects/${projectId}/stage`, {
        method: "PATCH",
        headers: { 
          "Content-Type": "application/json",
          "x-user-id": user?.id || "",
          "x-user-role": user?.role || "",
          "x-user-email": user?.email || ""
        },
        body: JSON.stringify({ salesStage: target }),
      });
      if (res.ok) {
        setCurrentSalesStage(target);
        if (initialData) initialData.salesStage = target;
      }
    } catch { /* silencioso */ }
  };

  // ESC para cerrar
  useEffect(() => {
    if (!isOpen) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (showEmailPreview) { e.stopImmediatePropagation(); setShowEmailPreview(false); }
        else if (generateModalOpen) { e.stopImmediatePropagation(); setGenerateModalOpen(false); }
        else onClose();
      }
    };
    window.addEventListener("keydown", handler, true);
    return () => window.removeEventListener("keydown", handler, true);
  }, [isOpen, onClose, showEmailPreview, generateModalOpen]);

  const showToast = (kind: "ok" | "err", msg: string) => {
    setToast({ kind, msg });
    setTimeout(() => setToast(null), 3500);
  };

  // ── Flujo de envío: primero preguntar medio, luego minuta ─────────────
  const handleEnviarCliente = () => {
    setShowMedioModal(true);
  };

  // Abre el modal PDF (sin avanzar el path — solo avanza cuando se descarga/imprime/envía)
  const handleOpenPDFModal = () => {
    setIsPDFModalOpen(true);
  };

  const handleMedioSelected = async (medio: string) => {
    setShowMedioModal(false);
    const clientId = initialData?.client?.id || (client as any)?.id;
    const folio = preliminar?.folio || "";

    if (medio === "Correo" || medio === "WhatsApp") {
      if (medio === "Correo") {
        setAutoOpenSend(true);
      } else {
        setAutoOpenWhatsApp(true);
      }
      setIsPDFModalOpen(true);
    } else {
      // Presencial: registrar actividad + marcar "enviada"
      if (clientId) {
        try {
          await fetch("/api/activities", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              type: medio,
              description: `Cotización ${folio} enviada por ${medio}`,
              clientId,
              userId: user?.id ?? null,
            }),
          });
        } catch {}
      }
      // Actualizar sentAt si es la primera vez (opcional, ahora status es vigente pero guardamos sentAt)
      if (preliminar?.id && !preliminar.id.startsWith("tmp-")) {
        try {
          await fetch(`/api/quotes/${preliminar.id}`, {
            method: "PATCH",
          headers: { 
            "Content-Type": "application/json",
            "x-user-role": user?.role || "",
            "x-user-id": user?.id || "",
          },
          body: JSON.stringify({ sentAt: new Date().toISOString(), channel: medio }),
          });
          showToast("ok", `Cotización marcada como Enviada · ${folio}`);
        } catch {}
      }
      // Avanzar path a Cotización Enviada
      await advanceSalesStage("Cotización Enviada");
    }
  };

  // ── Guardar cotización (PATCH /api/quotes/[id]) ───────────────────────
  // Registra el motivo del fracaso en la auditoría del cliente.
  const handlePreliminarStatusChange = async (status: string) => {
    if (preliminar?.id && !preliminar.id.startsWith("tmp-")) {
      try {
        await fetch(`/api/quotes/${preliminar.id}`, {
          method: "PATCH",
          headers: { 
            "Content-Type": "application/json",
            "x-user-role": user?.role || "",
            "x-user-id": user?.id || "",
          },
          body: JSON.stringify({ status }),
        });
      } catch {}
    }
    setPreliminar((p) => p ? { ...p, status } : p);
  };

  const handleFinalStatusChange = async (status: string) => {
    if (final?.id && !final.id.startsWith("tmp-")) {
      try {
        await fetch(`/api/quotes/${final.id}`, {
          method: "PATCH",
          headers: { 
            "Content-Type": "application/json",
            "x-user-role": user?.role || "",
            "x-user-id": user?.id || "",
          },
          body: JSON.stringify({ status }),
        });
      } catch {}
    }
    setFinal((f) => f ? { ...f, status } : f);
  };

  const logFracaso = (folio: string, reason: string) => {
    const cid = initialData?.client?.id || (client as any)?.id;
    if (!cid) return;
    fetch("/api/changelog", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        clientId: cid,
        action: `Cotización ${folio} marcada como FRACASADA. Motivo: ${reason || "(sin motivo)"}`,
        userName: user?.name || "Sistema",
      }),
    }).catch(() => {});
  };

  const saveQuote = async (q: QuoteState, kind: "PRELIMINAR" | "FINAL") => {
    if (!q.id || q.id.startsWith("tmp-")) {
      showToast("err", "El proyecto aún no se ha guardado en BD.");
      return;
    }
    const isFinal = kind === "FINAL";
    if (isFinal) setSavingFinal(true); else setSavingPrel(true);
    try {
      const res = await fetch(`/api/quotes/${q.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-user-role": user?.role || "",
          "x-user-id": user?.id || "",
        },
        body: JSON.stringify({
          vehicles: q.vehicles.map((v) => ({
            id: v.id.startsWith("tmp-") ? undefined : v.id,
            marca: v.marca,
            modelo: v.modelo,
            version: v.version,
            anio: v.anio,
            tipo: v.tipo,
            transmision: v.transmision,
            traccion: v.traccion,
            cantidad: v.cantidad,
            precioUnitarioNet: v.precioUnitarioNet,
            descuentoPct: parseFloat(String(v.descuentoPct || 0).replace(/,/g, '.')) || 0,
            precioLista: v.precioLista || 0,
            bonoStellantis: v.bonoStellantis || 0,
            bonoRed: v.bonoRed || 0,
            bonoFi: v.bonoFi || 0,
            calcConfig: v.calcConfig ?? null,
            observaciones: v.observaciones,
            vehicleSiiId: v.vehicleSiiId,
            condicion: v.condicion || "Nuevo",
            codigoCit: v.codigoCit ?? null,
            tipoVehiculo: v.tipoVehiculo ?? null,
          })),
          conditionsJson: JSON.stringify({ conditions: q.conditions }),
          notes: q.notes,
          status: q.status,
          closeReason: q.closeReason ?? null,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Error al guardar");
      }
      showToast("ok", `${isFinal ? "FINAL" : "Preliminar"} guardada`);
      if (!isFinal) {
        setShowSaveSuccessModal(true);
        setTimeout(() => setShowSaveSuccessModal(false), 2500);
      }
      // Refrescar el proyecto entero para volver a sincronizar IDs de vehículos
      await refreshFromServer();
      onSave?.({ id: initialData?.id });
    } catch (e: any) {
      showToast("err", e?.message || "Error al guardar");
    } finally {
      if (isFinal) setSavingFinal(false); else setSavingPrel(false);
    }
  };

  const refreshFromServer = async () => {
    if (!initialData?.id) return;
    try {
      const res = await fetch(`/api/quote-projects/${initialData.id}`);
      if (!res.ok) return;
      const full = await res.json();
      setProjectStage(full.stage || "preliminar");
      const quotes = Array.isArray(full.quotes) ? full.quotes : [];
      const prel = quotes.find((q: any) => q.kind === "PRELIMINAR");
      const fin = quotes.find((q: any) => q.kind === "FINAL");
      setPreliminar(prel ? quoteFromApi(prel) : null);
      setFinal(fin ? quoteFromApi(fin) : null);
    } catch {}
  };

  // ── Generar FINAL ───────────────────────────────────────────────────────
  const handleGenerateFinal = async (selections: Array<{
    sourceVehicleId: string;
    cantidad: number;
    precioUnitarioNet: number;
    descuentoPct: number;
    precioLista: number;
    bonoStellantis: number;
    bonoRed: number;
    bonoFi: number;
  }>) => {
    if (!preliminar) return;
    try {
      const res = await fetch(`/api/quotes/${preliminar.id}/generate-final`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ vehicleSelections: selections }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Error al generar FINAL");
      }
      setGenerateModalOpen(false);
      showToast("ok", "Cotización FINAL generada");
      await refreshFromServer();
      onSave?.({ id: initialData?.id });
    } catch (e: any) {
      showToast("err", e?.message || "Error al generar FINAL");
    }
  };

  const handleEstimatedDateChange = async (month: number | null, year: number | null) => {
    setEstimatedPurchaseMonth(month);
    setEstimatedPurchaseYear(year);
    if (!initialData?.id) return;
    try {
      await fetch(`/api/quote-projects/${initialData.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-user-role": user?.role || "",
          "x-user-id": user?.id || "",
        },
        body: JSON.stringify({ estimatedPurchaseMonth: month, estimatedPurchaseYear: year }),
      });
      if (onSave) onSave({ id: initialData.id });
    } catch {}
  };

  // ── Renombrar proyecto ──────────────────────────────────────────────────
  const handleProjectNameBlur = async () => {
    if (!initialData?.id || projectName === initialData.name) return;
    try {
      await fetch(`/api/quote-projects/${initialData.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-user-role": user?.role || "",
          "x-user-id": user?.id || "",
        },
        body: JSON.stringify({ name: projectName }),
      });
    } catch {}
  };

  // ── PDF preview (usa la PRELIMINAR para envío a cliente) ───────────────
  const previewVehiclesForPdf = useMemo(() => {
    const q = preliminar;
    if (!q) return [];
    return q.vehicles.filter(v => v.tipo !== "Adicional").map((v) => {
      const lista = v.precioLista || 0;
      const bStellantis = v.bonoStellantis || 0;
      const bRed = v.bonoRed || 0;
      const bFi = v.bonoFi || 0;
      const descuentoTotal$ = bStellantis + bRed;
      const valorUniNeto = v.precioUnitarioNet || (lista - descuentoTotal$ - bFi);
      const precioFinalBruto = Math.round(valorUniNeto * 1.19);
      return {
        ...v,
        precioLista: lista,
        descuentoDealer$: descuentoTotal$,
        descuentoMarca$: 0,
        descuentoTotal$,
        bonoFinanciamiento: bFi,
        valorUniNeto,
        precioFinalBruto,
        totalLineaNeto: valorUniNeto * (v.cantidad || 1),
        totalLineaBruto: precioFinalBruto * (v.cantidad || 1),
        descuentoDealerPct: lista > 0 ? (descuentoTotal$ / lista) * 100 : 0,
        descuentoMarcaPct: 0,
        // v.tipo NO es el tipo de vehículo (es el marcador "Adicional" de ítems extra,
        // vacío en vehículos reales) — el tipo real, buscado por CIT, es v.tipoVehiculo.
        tipoVehiculo: v.tipoVehiculo || "",
        condicion: v.condicion || "Nuevo",
        color: "",
      };
    });
  }, [preliminar]);

  const previewAccessoriesForPdf = useMemo(() => {
    const q = preliminar;
    if (!q) return [];
    return q.vehicles.filter(v => v.tipo === "Adicional").map((v) => {
      const lista = v.precioUnitarioNet || 0;
      return {
        ...v,
        precioUniNeto: lista,
        totalNeto: lista * (v.cantidad || 1),
        descripcion: v.marca ? `${v.marca} - ${v.modelo}` : (v.modelo || "Accesorio"),
      };
    });
  }, [preliminar]);

  const totalsForHeader = useMemo(() => {
    const live = final ?? preliminar;
    return live ? computeTotals(live.vehicles) : { totalBruto: 0, totalNeto: 0, totalImpuesto: 0, vehicleCount: 0 };
  }, [preliminar, final]);

  const originalSeller = useMemo(() => {
    return initialData?.client?.creator || client?.creator || user || { name: "Juan Pérez", email: "jperez@pompeyocarrasco.cl", phone: "+56 9 8877 6655" };
  }, [initialData, client, user]);

  if (!isOpen) return null;

  const projectClosed = ["compra_real", "rechazada"].includes(projectStage);

  return (
    <>
      <div
        className="fixed inset-0 z-[120] flex justify-end pointer-events-none print:hidden"
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="w-full sm:w-[95vw] 2xl:w-[1700px] h-full flex flex-col pointer-events-auto shadow-[-20px_0_60px_-15px_rgba(0,0,0,0.5)]"
          style={{ background: 'var(--card-bg)', borderLeft: '1px solid var(--card-border)' }}
        >
          {/* Header proyecto */}
          <div 
            className="h-auto min-h-[80px] backdrop-blur-xl flex flex-col gap-4 px-4 sm:px-6 py-4 shrink-0"
            style={{ background: 'var(--table-header-bg)', borderBottom: '1px solid var(--card-border)' }}
          >
            <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 w-full min-w-0">
              <div className="flex items-start sm:items-center gap-4 flex-1 min-w-0 w-full">
                <div className="w-12 h-12 bg-corporate-blue/20 rounded-xl flex items-center justify-center border border-corporate-blue/30 shrink-0 hidden sm:flex">
                  <Calculator className="w-6 h-6 text-corporate-blueLight" />
                </div>
                <div className="flex-1 min-w-0">
                  <input
                    type="text"
                    value={projectName}
                    onChange={(e) => setProjectName(e.target.value)}
                    onBlur={handleProjectNameBlur}
                    disabled={projectClosed || !canEdit}
                    className="bg-transparent text-xl font-semibold focus:outline-none focus:border-b border-corporate-blue w-full disabled:opacity-75 truncate"
                    style={{ color: 'var(--heading-text)' }}
                    placeholder="Nombre del Proyecto..."
                  />
                  <div className="flex flex-wrap items-center gap-y-1 gap-x-2 sm:gap-x-3 mt-1 text-xs">
                    <span className="text-slate-400">RUT: <span className="font-medium pr-2 border-r border-slate-600 mr-2" style={{ color: 'var(--heading-text)' }}>{client?.rut || "—"}</span>Cliente: <span className="font-medium" style={{ color: 'var(--heading-text)' }}>{client?.name || "—"}</span></span>
                    <span className="text-slate-600 hidden sm:inline">•</span>
                    <span className="text-slate-500" title="Fecha de creación">{projectDate}</span>
                    <span className="text-slate-600">•</span>
                    <div className="flex items-center bg-slate-800/50 rounded px-2 py-0.5 border border-slate-700/50 hover:border-corporate-blue/50 transition-colors" title="Fecha de Compra Estimada">
                      <select
                        value={estimatedPurchaseMonth || ""}
                        onChange={(e) => handleEstimatedDateChange(e.target.value ? parseInt(e.target.value) : null, estimatedPurchaseYear)}
                        disabled={projectClosed || !canEdit}
                        className="bg-transparent text-slate-300 focus:outline-none cursor-pointer text-xs appearance-none"
                      >
                        <option value="">Mes</option>
                        {["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"].map((m, i) => (
                          <option key={m} value={i + 1}>{m}</option>
                        ))}
                      </select>
                      <span className="text-slate-500 mx-1">/</span>
                      <select
                        value={estimatedPurchaseYear || ""}
                        onChange={(e) => handleEstimatedDateChange(estimatedPurchaseMonth, e.target.value ? parseInt(e.target.value) : null)}
                        disabled={projectClosed || !canEdit}
                        className="bg-transparent text-slate-300 focus:outline-none cursor-pointer text-xs appearance-none"
                      >
                        <option value="">Año</option>
                        {[new Date().getFullYear(), new Date().getFullYear() + 1, new Date().getFullYear() + 2].map(y => (
                          <option key={y} value={y}>{y}</option>
                        ))}
                      </select>
                    </div>
                    <span className="text-slate-600">•</span>
                    <span className={`px-2 py-0.5 rounded font-semibold uppercase text-[10px] tracking-wider ${
                      projectStage === "compra_real" ? "bg-green-500/10 text-green-400 border border-green-500/20" :
                      projectStage === "rechazada" ? "bg-red-500/10 text-red-400 border border-red-500/20" :
                      projectStage === "compra_real" ? "bg-corporate-orange/10 text-corporate-orange border border-corporate-orange/20" :
                      "bg-slate-500/10 text-slate-400 border border-slate-500/20"
                    }`}>
                      {STAGE_LABELS[projectStage] || projectStage}
                    </span>
                    <span className="text-slate-600">•</span>
                    <span className="text-slate-400">{totalsForHeader.vehicleCount} vehículos · {formatMoney(totalsForHeader.totalBruto)}</span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 w-full xl:w-auto mt-2 xl:mt-0 justify-end relative">
                {!canEdit && (
                  <div className="bg-red-500/10 border border-red-500/20 text-red-400 rounded-lg px-3 py-1.5 text-xs font-semibold flex items-center justify-center gap-1.5 shrink-0 mr-2 w-full xl:w-auto mb-2 xl:mb-0">
                    <Lock className="w-3.5 h-3.5" />
                    <span>Sólo lectura (Pertenece a otro vendedor)</span>
                  </div>
                )}
                <button
                  onClick={() => setTramitesModalOpen(true)}
                  className="flex-1 xl:flex-none justify-center h-10 px-3 rounded-xl font-semibold text-sm border inline-flex items-center gap-1.5 transition-colors"
                  style={{ background: "var(--card-bg)", color: "var(--card-text)", borderColor: "var(--card-border)" }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = "rgba(255,92,0,0.08)";
                    e.currentTarget.style.borderColor = "rgba(255,92,0,0.4)";
                    e.currentTarget.style.color = "#ff5c00";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = "var(--card-bg)";
                    e.currentTarget.style.borderColor = "var(--card-border)";
                    e.currentTarget.style.color = "var(--card-text)";
                  }}
                >
                  <Calculator className="w-4 h-4 shrink-0" /> <span className="truncate">Trámites</span>
                </button>
                <button onClick={handleOpenPDFModal}
                  className="flex-1 xl:flex-none justify-center h-10 px-3 bg-corporate-blue hover:bg-corporate-blueDark text-white rounded-xl font-semibold text-sm border border-transparent shadow-[0_0_15px_rgba(0,77,230,0.4)] inline-flex items-center gap-1.5">
                  <FileText className="w-4 h-4 shrink-0" /> <span className="truncate">Previsualizar</span>
                </button>
                <button onClick={onClose}
                  className="h-10 w-10 shrink-0 flex items-center justify-center rounded-xl absolute top-[-60px] right-0 xl:static xl:top-auto xl:right-auto"
                  style={{ color: "var(--muted-text)", background: "var(--card-bg)", border: "1px solid var(--card-border)" }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.color = "var(--heading-text)";
                    e.currentTarget.style.background = "var(--table-row-hover)";
                    e.currentTarget.style.borderColor = "rgba(255,92,0,0.4)";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.color = "var(--muted-text)";
                    e.currentTarget.style.background = "var(--card-bg)";
                    e.currentTarget.style.borderColor = "var(--card-border)";
                  }}
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {toast && (
              <div className={`text-xs font-medium px-3 py-1.5 rounded-lg self-end animate-in fade-in duration-200 ${
                toast.kind === "ok"
                  ? "bg-green-500/10 text-green-400 border border-green-500/20"
                  : "bg-red-500/10 text-red-400 border border-red-500/20"
              }`}>
                {toast.msg}
              </div>
            )}
          </div>

          <div className="px-5 mt-2">
            <SalesPath 
              projectId={initialData?.id || ""} 
              currentStage={currentSalesStage} 
              readOnly={projectClosed || !canEdit}
              isLost={initialData?.stage === "rechazada"}
              onStageChange={(newStage) => {
                setCurrentSalesStage(newStage);
                if (initialData) {
                  initialData.salesStage = newStage;
                }
              }}
            />
          </div>

          {/* Body: 2 columnas */}
          <div className="flex-1 min-h-0 p-3 sm:p-5 gap-5 flex flex-col xl:flex-row overflow-y-auto xl:overflow-hidden">
            <QuoteColumn
              quote={preliminar}
              isFinal={false}
              isLocked={!!preliminar?.lockedAt || projectClosed || !canEdit}
              canEditStructure={!preliminar?.lockedAt && !projectClosed && canEdit}
              onChange={(vehicles) => {
                setPreliminar((p) => p ? { ...p, vehicles } : p);
                // Auto-avance del path según vehículos
                if (vehicles.length > 0) {
                  advanceSalesStage("Análisis");
                } else {
                  regressSalesStage("Contacto Inicial");
                }
              }}
              onConditionsChange={(c) => setPreliminar((p) => p ? { ...p, conditions: c } : p)}
              onStatusChange={handlePreliminarStatusChange}
              onSave={(status) => {
                if (!preliminar) return;
                setPendingSaveStatus(status || "vigente");
                setShowConditionsAlert(true);
              }}
              conditionsExpanded={prelConditionsExpanded}
              onToggleConditions={() => setPrelConditionsExpanded(!prelConditionsExpanded)}
              onSendToClient={handleEnviarCliente}
              onFracasar={(reason) => { if (!preliminar) return; const q = { ...preliminar, status: "rechazada", closeReason: reason }; setPreliminar(q); saveQuote(q, "PRELIMINAR"); logFracaso(preliminar.folio, reason); }}
              saving={savingPrel}
              openCalculadora={openCalculadora}
              setPreliminar={setPreliminar}
              setFinal={setFinal}
              placeholder={
                <div className="text-center text-slate-500 text-sm p-8">
                  <FileText className="w-8 h-8 mx-auto mb-2 opacity-40" />
                  El proyecto aún no tiene cotización preliminar. Guarda primero el proyecto.
                </div>
              }
            />

            {/* Botón generar FINAL en el medio (solo cuando aplica) */}
            {preliminar && !final && !projectClosed && (
              <div className="flex flex-col items-center justify-center w-12 shrink-0">
                <button
                  onClick={() => setGenerateModalOpen(true)}
                  disabled={!!preliminar.lockedAt || preliminar.vehicles.length === 0 || !canEdit}
                  className="w-12 h-12 rounded-full bg-corporate-orange hover:bg-corporate-orange/90 text-white flex items-center justify-center shadow-[0_0_20px_rgba(255,92,0,0.4)] transition-all disabled:opacity-30 disabled:cursor-not-allowed group"
                  title="Marcar compra real → generar cotización FINAL"
                >
                  <ArrowRight className="w-5 h-5 group-hover:translate-x-0.5 transition-transform" />
                </button>
                <p className="text-[9px] text-center text-slate-500 mt-2 font-bold uppercase tracking-wider leading-tight">Marcar<br/>compra<br/>real</p>
              </div>
            )}

            <QuoteColumn
              quote={final}
              isFinal={true}
              isLocked={!!final?.lockedAt || projectClosed || !canEdit}
              canEditStructure={false}
              onChange={(vehicles) => setFinal((f) => f ? { ...f, vehicles } : f)}
              onConditionsChange={(c) => setFinal((f) => f ? { ...f, conditions: c } : f)}
              onStatusChange={handleFinalStatusChange}
              onSave={(status) => { if (!final) return; const q = status ? { ...final, status } : final; if (status) setFinal(q); saveQuote(q, "FINAL"); }}
              conditionsExpanded={finalConditionsExpanded}
              onToggleConditions={() => setFinalConditionsExpanded(!finalConditionsExpanded)}
              onFracasar={(reason) => { if (!final) return; const q = { ...final, status: "rechazada", closeReason: reason }; setFinal(q); saveQuote(q, "FINAL"); logFracaso(final.folio, reason); }}
              saving={savingFinal}
              openCalculadora={openCalculadora}
              setPreliminar={setPreliminar}
              setFinal={setFinal}
              placeholder={
                <div className="text-center text-slate-500 text-sm p-8">
                  <Lock className="w-8 h-8 mx-auto mb-2 opacity-40" />
                  <p className="font-semibold text-slate-400 mb-1">Cotización FINAL no generada</p>
                  <p className="text-xs leading-relaxed max-w-xs mx-auto">
                    Cuando el cliente confirme los vehículos que comprará, pulsa el botón naranja en el centro para generar la FINAL heredando solo esos vehículos.
                  </p>
                </div>
              }
            />
          </div>
        </div>
      </div>

      {/* Modal generar FINAL */}
      <GenerateFinalModal
        isOpen={generateModalOpen}
        preliminar={preliminar}
        onClose={() => setGenerateModalOpen(false)}
        onConfirm={handleGenerateFinal}
      />

      {/* Vista oculta impresión */}
      <PrintableQuote
        project={{ id: initialData?.id || "PRJ-001", name: projectName }}
        vehicles={previewVehiclesForPdf}
        accessories={previewAccessoriesForPdf}
        conditions={{ ...(preliminar?.conditions ?? DEFAULT_CONDITIONS), bonoFinanciamiento: 0 }}
        client={client}
        seller={originalSeller}
        triggerPrint={triggerPrint}
        onPrinted={() => setTriggerPrint(false)}
      />

      {isPDFModalOpen && (
        <QuotePDFPreviewModal
          isOpen={isPDFModalOpen}
          quote={{
            id: preliminar?.folio || "COT-VIGENTE",
            client: client?.name || "",
            date: projectDate,
            amount: formatMoney(totalsForHeader.totalBruto),
            vehicles: totalsForHeader.vehicleCount,
            status: STAGE_LABELS[projectStage] || projectStage,
            validity: preliminar?.conditions.fechaValidez ?? "",
            folio: preliminar?.folio,
            project: { name: projectName },
          }}
          calculatedVehicles={previewVehiclesForPdf}
          calculatedAccessories={previewAccessoriesForPdf}
          conditions={{ ...(preliminar?.conditions ?? DEFAULT_CONDITIONS), bonoFinanciamiento: 0 }}
          seller={originalSeller}
          client={client}
          quoteProjectId={initialData?.id}
          autoOpenSend={autoOpenSend}
          autoOpenWhatsApp={autoOpenWhatsApp}
          onClose={() => { setIsPDFModalOpen(false); setAutoOpenSend(false); setAutoOpenWhatsApp(false); }}
          onSendEmail={() => { setAutoOpenSend(false); advanceSalesStage("Cotización Enviada"); setIsPDFModalOpen(false); }}
          onSendWhatsApp={() => { setAutoOpenWhatsApp(false); advanceSalesStage("Cotización Enviada"); setIsPDFModalOpen(false); }}
          onDownloadPDF={() => { advanceSalesStage("Cotización Enviada"); }}
          onPrint={() => { advanceSalesStage("Cotización Enviada"); }}
        />
      )}

      {/* MODAL: ¿Por qué medio se envió? */}
      {showMedioModal && (
        <div className="fixed inset-0 flex items-center justify-center p-4" style={{ zIndex: 10000 }}>
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setShowMedioModal(false)} />
          <div className="relative w-full max-w-sm rounded-2xl shadow-2xl animate-in fade-in zoom-in-95 duration-200" style={{ background: "var(--card-bg)", border: "1px solid var(--card-border)" }}>
            <div className="flex items-center justify-between px-5 py-4" style={{ borderBottom: "1px solid var(--card-border)" }}>
              <h3 className="font-bold text-sm flex items-center gap-2" style={{ color: "var(--heading-text)" }}>
                <Send className="w-4 h-4 text-corporate-blue" /> ¿Por qué medio se envió?
              </h3>
              <button onClick={() => setShowMedioModal(false)} className="p-1.5 rounded-lg" style={{ color: "var(--muted-text)" }}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-2">
              <p className="text-xs mb-3" style={{ color: "var(--muted-text)" }}>
                Selecciona el canal por el que se entregó la cotización al cliente. Esto quedará registrado en el historial.
              </p>
              {[
                { key: "Correo",     label: "Correo electrónico", icon: <Mail className="w-5 h-5 text-purple-400" />,     desc: "Envía el PDF por email" },
                { key: "WhatsApp",   label: "WhatsApp",           icon: <MessageCircle className="w-5 h-5 text-green-400" />, desc: "Registra envío por WhatsApp" },
                { key: "Presencial", label: "Presencial",         icon: <MapPin className="w-5 h-5 text-yellow-400" />,   desc: "Entregado en sucursal o visita" },
              ].map((opt) => (
                <button
                  key={opt.key}
                  onClick={() => handleMedioSelected(opt.key)}
                  className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-left transition-all hover:scale-[1.01]"
                  style={{ background: "var(--table-header-bg)", border: "1px solid var(--card-border)" }}
                  onMouseEnter={(e) => { e.currentTarget.style.borderColor = "rgba(0,77,230,0.4)"; }}
                  onMouseLeave={(e) => { e.currentTarget.style.borderColor = "var(--card-border)"; }}
                >
                  {opt.icon}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold" style={{ color: "var(--heading-text)" }}>{opt.label}</p>
                    <p className="text-xs" style={{ color: "var(--muted-text)" }}>{opt.desc}</p>
                  </div>
                  <ArrowRight className="w-4 h-4 shrink-0" style={{ color: "var(--muted-text)" }} />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Modal de éxito al guardar cotización preliminar */}
      {showSaveSuccessModal && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center p-4 pointer-events-none">
          <div className="pointer-events-auto animate-in fade-in zoom-in-95 duration-200 rounded-2xl shadow-2xl px-8 py-6 flex flex-col items-center gap-3"
            style={{ background: 'var(--card-bg)', border: '1px solid rgba(34,197,94,0.3)' }}>
            <div className="w-14 h-14 rounded-full bg-green-500/20 flex items-center justify-center">
              <CheckCircle2 className="w-8 h-8 text-green-400" />
            </div>
            <p className="font-bold text-lg" style={{ color: 'var(--heading-text)' }}>Cotización Guardada Exitosamente</p>
            <p className="text-sm text-center" style={{ color: 'var(--muted-text)' }}>Los cambios han sido guardados.</p>
          </div>
        </div>
      )}

      {/* MODAL CALCULADORA DE TRÁMITES */}
      {tramitesModalOpen && (
        <CalculadoraTramitesModal
          isOpen={tramitesModalOpen}
          onClose={() => setTramitesModalOpen(false)}
          onPegarComentario={handlePegarTramitesEnComentario}
          quoteVehicles={(final || preliminar)?.vehicles.filter((v) => v.tipo !== "Adicional") || []}
          onSaveVehicleTramites={(vehicleId, tramitesData) => {
            // Antes esto solo actualizaba el estado local (setFinal/setPreliminar) sin
            // persistir nunca en el servidor ni avisar éxito/error — si el usuario cerraba
            // el modal sin además guardar la cotización completa aparte, el ajuste manual
            // de trámites se perdía en silencio. Ahora reutiliza saveQuote(), la misma
            // función del botón "Guardar" principal (persiste, muestra toast, resincroniza).
            const target = final || preliminar;
            if (!target) return;
            const updatedVehicles = target.vehicles.map((v) =>
              v.id === vehicleId ? { ...v, calcConfig: { ...(v.calcConfig || {}), tramites: tramitesData } } : v
            );
            const updatedQuote = { ...target, vehicles: updatedVehicles };
            if (final) setFinal(updatedQuote); else setPreliminar(updatedQuote);
            saveQuote(updatedQuote, final ? "FINAL" : "PRELIMINAR");
          }}
        />
      )}

      {/* MODAL ALERTA VEHÍCULO FALTANTE */}
      {alertModalMessage && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4" style={{ zIndex: 9999 }}>
          <div className="bg-[#111827] border border-corporate-blue/20 rounded-xl max-w-sm w-full p-6 shadow-xl">
            <div className="flex items-center gap-3 text-red-400 mb-4">
              <AlertTriangle className="w-6 h-6" />
              <h3 className="text-lg font-semibold text-white">Atención</h3>
            </div>
            <p className="text-slate-300 text-sm mb-6">{alertModalMessage}</p>
            <div className="flex justify-end">
              <button
                onClick={() => setAlertModalMessage(null)}
                className="px-4 py-2 bg-corporate-blue hover:bg-corporate-blueLight text-white text-sm font-medium rounded-lg transition-colors"
              >
                Entendido
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL CALCULADORA */}
      {(() => {
        if (!calcModalState.isOpen) return null;
        const targetQuote = calcModalState.quoteKind === "PRELIMINAR" ? preliminar : final;
        const v = targetQuote?.vehicles[calcModalState.vehicleIndex];
        if (!v) return null;
        
        const priceEntry = calcModalState.priceEntry;

        return (
          <CalculadoraModal
            isOpen={calcModalState.isOpen}
            onClose={() => setCalcModalState({ ...calcModalState, isOpen: false })}
            initialVehicleName={`${v.marca} ${v.modelo}`}
            priceEntry={priceEntry || { 
              precioSinIva: v.precioLista || 0,
              precioConIva: Math.round((v.precioLista || 0) * 1.19),
              bonoRed: v.bonoRed || 0,
              bonoStellantis: v.bonoStellantis || 0,
              bonoFi: v.bonoFi || 0,
            }}
            initialConfig={v.calcConfig || null}
            appliedBonos={{ bonoStellantis: v.bonoStellantis || 0, bonoRed: v.bonoRed || 0, bonoFi: v.bonoFi || 0 }}
            onApply={handleApplyCalculadora}
          />
        );
      })()}

      {/* Modal de confirmación de condiciones (Guardar Preliminar) */}
      {showConditionsAlert && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl shadow-2xl flex flex-col overflow-hidden" style={{ background: "var(--card-bg)", border: "1px solid var(--card-border)" }}>
            <div className="px-5 py-4 flex items-center justify-between" style={{ borderBottom: "1px solid var(--card-border)" }}>
              <h3 className="font-semibold" style={{ color: "var(--heading-text)" }}>Condiciones Comerciales</h3>
              <button onClick={() => setShowConditionsAlert(false)} className="text-slate-400 hover:text-white transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div className="flex items-start gap-3 bg-corporate-blue/10 border border-corporate-blue/20 p-4 rounded-xl text-sm">
                <Info className="w-5 h-5 text-corporate-blueLight shrink-0 mt-0.5" />
                <p className="text-slate-200">
                  ¿Revisaste las condiciones comerciales antes de guardar? <br/>
                  <span className="text-slate-400 text-xs">Asegúrate de que la forma de pago y los comentarios sean correctos para tu cliente.</span>
                </p>
              </div>
              <div className="flex gap-3 justify-end pt-2">
                <button
                  onClick={() => {
                    setShowConditionsAlert(false);
                    setPrelConditionsExpanded(true);
                    setTimeout(() => {
                      document.getElementById("conditions-prelim")?.scrollIntoView({ behavior: "smooth" });
                    }, 100);
                  }}
                  className="px-4 py-2 border text-sm font-semibold rounded-lg transition-colors"
                  style={{ color: "var(--card-text)", borderColor: "var(--card-border)", background: "transparent" }}
                >
                  No, revisar ahora
                </button>
                <button
                  onClick={() => {
                    setShowConditionsAlert(false);
                    if (preliminar && pendingSaveStatus) {
                      const q = { ...preliminar, status: pendingSaveStatus };
                      setPreliminar(q);
                      saveQuote(q, "PRELIMINAR");
                    }
                  }}
                  className="px-4 py-2 bg-corporate-blue hover:bg-corporate-blueDark text-white text-sm font-semibold rounded-lg shadow-md transition-colors"
                >
                  Sí, guardar cotización
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
