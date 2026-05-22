"use client";

import { useState, useMemo, useEffect, useRef } from "react";
import { X, Plus, Trash2, FileText, Calculator, Car, Wrench, Save, Send, ChevronDown } from "lucide-react";
import PrintableQuote from "./PrintableQuote";
import { QuotePDFPreviewModal } from "./QuotePDFPreviewModal";
import EmailPreview from "./EmailPreview";
import Image from "next/image";

const PROJECT_STATUSES = [
  { key: "borrador", label: "Borrador", color: "bg-slate-500/10 text-slate-400 border-slate-500/20", dotClass: "bg-slate-400" },
  { key: "enviada", label: "Enviada", color: "bg-blue-500/10 text-blue-400 border-blue-500/20", dotClass: "bg-blue-400" },
  { key: "negociacion", label: "En Negociación", color: "bg-corporate-orange/10 text-corporate-orange border-corporate-orange/20", dotClass: "bg-corporate-orange" },
  { key: "pendiente", label: "Pendiente", color: "bg-yellow-500/10 text-yellow-400 border-yellow-500/20", dotClass: "bg-yellow-400" },
  { key: "aprobada", label: "Aprobada", color: "bg-green-500/10 text-green-400 border-green-500/20", dotClass: "bg-green-400" },
  { key: "rechazada", label: "Rechazada", color: "bg-red-500/10 text-red-400 border-red-500/20", dotClass: "bg-red-400" },
  { key: "en_pago", label: "En Proceso de Pago", color: "bg-purple-500/10 text-purple-400 border-purple-500/20", dotClass: "bg-purple-400" },
];

interface QuoteProjectEditorProps {
  isOpen: boolean;
  onClose: () => void;
  client: any;
  initialData?: any;
  onSave?: (project: any) => void;
}

const VEHICLE_TYPES = [
  { category: "Vehículos de Pasajeros y Familiares", types: ["Sedán", "Hatchback", "Citycar (Segmento A)", "Station Wagon (Universal)"] },
  { category: "Vehículos Utilitarios y Deportivos", types: ["SUV (Utilitario Deportivo)", "Crossover", "Deportivo / Coupé", "Convertible"] },
  { category: "Carga, Trabajo y Transporte Masivo", types: ["Pick-up (Camioneta)", "Furgoneta / Van", "Camión", "Autobús / Minibús"] },
  { category: "Movilidad Ágil y Alternativa", types: ["Motocicleta", "Vehículo Eléctrico (VE)", "Híbrido"] },
];

const DELIVERY_OPTIONS = ["Por totalidad", "Por partes", "Por definir"];

interface VehicleLine {
  id: string;
  cantidad: number;
  tipoVehiculo: string;
  marca: string;
  modelo: string;
  version: string;
  transmision: string | null;
  traccion: string | null;
  anio: number;
  color: string;
  precioLista: number;
  descuentoDealerPct: number;
  descuentoMarcaPct: number;
}

interface AccessoryLine {
  id: string;
  descripcion: string;
  cantidad: number;
  precioUnitarioBruto: number; // precio bruto (c/IVA)
}

function getEndOfMonth(): string {
  const now = new Date();
  const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  return lastDay.toLocaleDateString("es-CL", { day: "2-digit", month: "2-digit", year: "numeric" }).replace(/\//g, "-");
}

export default function QuoteProjectEditor({ isOpen, onClose, client, initialData, onSave }: QuoteProjectEditorProps) {
  const [projectName, setProjectName] = useState("Nuevo Proyecto de Flota");
  const [projectStatus, setProjectStatus] = useState("borrador");
  const [showStatusMenu, setShowStatusMenu] = useState(false);
  const statusMenuRef = useRef<HTMLDivElement>(null);
  const [showEmailPreview, setShowEmailPreview] = useState(false);
  const [projectDate, setProjectDate] = useState(() => new Date().toLocaleDateString("es-CL", { day: "2-digit", month: "2-digit", year: "numeric" }).replace(/\//g, "-"));
  const [vehicles, setVehicles] = useState<VehicleLine[]>([
    {
      id: Date.now().toString(),
      cantidad: 1,
      tipoVehiculo: "", marca: "", modelo: "", version: "",
      transmision: null, traccion: null,
      anio: new Date().getFullYear(),
      color: "Blanco", precioLista: 0, descuentoDealerPct: 0, descuentoMarcaPct: 0,
    },
  ]);

  const [accessories, setAccessories] = useState<AccessoryLine[]>([]);

  const [conditions, setConditions] = useState({
    fechaValidez: getEndOfMonth(),
    plazoEntrega: "Por definir",
    lugarEntrega: "Sucursal Flota Professional",
    garantia: "Por definir",
    comentario: "Valores solo disponibles hasta el último día hábil del mes en curso.",
    bonoFinanciamiento: 0,
  });

  const [isPDFModalOpen, setIsPDFModalOpen] = useState(false);
  const [triggerPrint, setTriggerPrint] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");
  const [isBlocked, setIsBlocked] = useState(false);

  useEffect(() => {
    if (isOpen) {
      if (initialData) {
        setProjectName(initialData.name || "Nuevo Proyecto de Flota");
        setProjectStatus(initialData.status || "borrador");
        setIsBlocked(!!initialData.isBlocked);
        if (initialData.date) {
          setProjectDate(initialData.date);
        }
        if (initialData.vehicles && initialData.vehicles.length > 0) {
          setVehicles(initialData.vehicles);
        } else {
          setVehicles([]);
        }
        if (initialData.accessories) {
          setAccessories(initialData.accessories);
        } else {
          setAccessories([]);
        }
        if (initialData.conditions) {
          setConditions(initialData.conditions);
        } else {
          setConditions({
            fechaValidez: getEndOfMonth(),
            plazoEntrega: "Por totalidad",
            lugarEntrega: "Sucursal Vicuña Mackenna",
            garantia: "3 años o 100.000 km",
            comentario: "Valores sujetos a evaluación crediticia.",
            bonoFinanciamiento: 0,
          });
        }
      } else {
        setProjectName("Nuevo Proyecto de Flota");
        setProjectStatus("borrador");
        setIsBlocked(false);
        setProjectDate(new Date().toLocaleDateString("es-CL", { day: "2-digit", month: "2-digit", year: "numeric" }).replace(/\//g, "-"));
        setVehicles([]);
        setAccessories([]);
        setConditions({
          fechaValidez: getEndOfMonth(),
          plazoEntrega: "Por totalidad",
          lugarEntrega: "Sucursal Vicuña Mackenna",
          garantia: "3 años o 100.000 km",
          comentario: "Valores sujetos a evaluación crediticia.",
          bonoFinanciamiento: 0,
        });
      }
    }
  }, [isOpen, initialData]);

  // Escape key navigation: Vista Previa → Configuración → Ficha cliente
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (showEmailPreview) {
          e.stopImmediatePropagation();
          setShowEmailPreview(false);
        } else {
          onClose();
        }
      }
    };
    if (isOpen) {
      window.addEventListener("keydown", handleKeyDown, true);
    }
    return () => {
      window.removeEventListener("keydown", handleKeyDown, true);
    };
  }, [isOpen, onClose, showEmailPreview]);

  // Click outside status menu to close
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (showStatusMenu && statusMenuRef.current && !statusMenuRef.current.contains(e.target as Node)) {
        setShowStatusMenu(false);
      }
    };
    if (showStatusMenu) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [showStatusMenu]);

  const formatMoney = (value: number) =>
    new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP" }).format(value);

  // ── Calculations: Vehicles ────────────────────────────────────────────────
  const calculatedVehicles = useMemo(() => {
    return vehicles.map((v) => {
      // precioLista ahora es NETO (precio de lista del vehículo sin IVA)
      const lista = v.precioLista || 0;
      const descuentoDealer$ = Math.round(lista * (v.descuentoDealerPct || 0) / 100);
      const descuentoMarca$  = Math.round(lista * (v.descuentoMarcaPct  || 0) / 100);
      const descuentoTotal$  = descuentoDealer$ + descuentoMarca$;
      const bono             = conditions.bonoFinanciamiento || 0;
      const valorUniNeto     = lista - descuentoTotal$ - bono;
      const precioFinalBruto = Math.round(valorUniNeto * 1.19);
      const totalLineaNeto   = valorUniNeto * (v.cantidad || 1);
      const totalLineaBruto  = precioFinalBruto * (v.cantidad || 1);

      return {
        ...v,
        descuentoDealer$,
        descuentoMarca$,
        descuentoTotal$,
        bonoFinanciamiento: bono,
        precioFinalBruto,
        valorUniNeto,
        totalLineaBruto,
        totalLineaNeto,
      };
    });
  }, [vehicles, conditions.bonoFinanciamiento]);

  // ── Calculations: Accessories ─────────────────────────────────────────────
  const calculatedAccessories = useMemo(() => {
    return accessories.map((a) => {
      const bruto = (a.precioUnitarioBruto || 0) * (a.cantidad || 1);
      const neto  = Math.round(bruto / 1.19);
      return { ...a, totalBruto: bruto, totalNeto: neto, precioUniNeto: Math.round((a.precioUnitarioBruto || 0) / 1.19) };
    });
  }, [accessories]);

  // ── Grand Totals ──────────────────────────────────────────────────────────
  const grandTotals = useMemo(() => {
    const vehiclesNeto     = calculatedVehicles.reduce((acc, v) => acc + v.totalLineaNeto, 0);
    const accesoriosNeto   = calculatedAccessories.reduce((acc, a) => acc + a.totalNeto, 0);
    const totalNeto        = vehiclesNeto + accesoriosNeto;
    const totalBruto       = Math.round(totalNeto * 1.19);
    const totalImpuesto    = totalBruto - totalNeto;
    return { totalBruto, totalNeto, totalImpuesto };
  }, [calculatedVehicles, calculatedAccessories]);

  // ── Handlers ──────────────────────────────────────────────────────────────
  const EMPTY_VEHICLE: VehicleLine = {
    id: "v-tmp",
    cantidad: 1,
    tipoVehiculo: "", marca: "", modelo: "", version: "", transmision: null, traccion: null, anio: new Date().getFullYear(), color: "",
    precioLista: 0,
    descuentoDealerPct: 0,
    descuentoMarcaPct: 0,
  };

  const formatMonto = (monto: number | null | undefined) => {
    if (monto === null || monto === undefined || isNaN(monto) || monto === 0) return "";
    return monto.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  };

  const parseMonto = (val: string) => {
    return parseInt(val.replace(/\./g, "")) || 0;
  };

  const handleAddVehicle = () =>
    setVehicles([...vehicles, { ...EMPTY_VEHICLE, id: Date.now().toString() }]);

  const handleRemoveVehicle = (id: string) => setVehicles(vehicles.filter((v) => v.id !== id));
  const updateVehicle = (id: string, field: keyof VehicleLine, value: any) =>
    setVehicles(vehicles.map((v) => (v.id === id ? { ...v, [field]: value } : v)));

  const handleAddAccessory = () =>
    setAccessories([...accessories, { id: Date.now().toString(), descripcion: "", cantidad: 1, precioUnitarioBruto: 0 }]);

  const handleRemoveAccessory = (id: string) => setAccessories(accessories.filter((a) => a.id !== id));
  const updateAccessory = (id: string, field: keyof AccessoryLine, value: any) =>
    setAccessories(accessories.map((a) => (a.id === id ? { ...a, [field]: value } : a)));

  const handleGeneratePDF = () => {
    setIsPDFModalOpen(true);
  };

  const mockSeller = {
    name: "Juan P\u00e9rez",
    email: "jperez@pompeyocarrasco.cl",
    phone: "+56 9 8877 6655",
  };

  const handleSaveProject = () => {
    const projectData = {
      id: initialData?.id || `PRJ-${Date.now().toString(36).toUpperCase()}`,
      name: projectName,
      status: projectStatus,
      statusLabel: PROJECT_STATUSES.find(s => s.key === projectStatus)?.label || projectStatus,
      date: projectDate,
      dateISO: initialData?.dateISO || new Date().toISOString(),
      vehicleCount: calculatedVehicles.reduce((a, v) => a + (v.cantidad || 1), 0),
      amount: grandTotals.totalBruto,
      vehicles: calculatedVehicles,
      accessories: calculatedAccessories,
      conditions,
      isBlocked,
    };
    onSave?.(projectData);
    setSaveMessage("\u2705 Proyecto guardado exitosamente");
    setTimeout(() => setSaveMessage(""), 3000);
  };

  if (!isOpen) return null;

  const inputCls = "w-full bg-slate-900/50 border border-dark-border rounded-lg px-3 py-2 text-white focus:ring-2 focus:ring-corporate-blue outline-none transition-all [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none";

  return (
    <>
      {/* ── Editor panel ── */}
      <div
        onClick={(e) => {
          if (e.target === e.currentTarget) {
            onClose();
          }
        }}
        className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-sm animate-in fade-in duration-300 print:hidden cursor-pointer"
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-[95vw] 2xl:max-w-7xl bg-dark-bg h-full shadow-2xl flex flex-col animate-in slide-in-from-right duration-500 border-l border-dark-border cursor-default"
        >

          {/* Header */}
          <div className="relative z-20 h-auto min-h-[80px] border-b border-dark-border bg-dark-surface/80 backdrop-blur-xl flex flex-col gap-2 px-8 py-4 shrink-0">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4 flex-1">
                <div className="w-12 h-12 bg-corporate-blue/20 rounded-xl flex items-center justify-center border border-corporate-blue/30 shrink-0">
                  <Calculator className="w-6 h-6 text-corporate-blueLight" />
                </div>
                <div className="flex-1">
                  <input type="text" value={projectName} onChange={(e) => setProjectName(e.target.value)}
                    className="bg-transparent text-xl font-semibold text-white focus:outline-none focus:border-b border-corporate-blue w-full placeholder:text-slate-600 disabled:opacity-75 disabled:cursor-not-allowed"
                    placeholder="Nombre del Proyecto..."
                    disabled={isBlocked} />
                  <div className="flex items-center gap-3 mt-1">
                    <p className="text-sm text-slate-400">Cliente: {client?.name}</p>
                    <span className="text-slate-600">•</span>
                    <p className="text-sm text-slate-500">Fecha: {projectDate}</p>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {/* Status selector */}
                <div className="relative" ref={statusMenuRef}>
                  <button onClick={() => setShowStatusMenu(!showStatusMenu)}
                    className={`h-10 px-4 rounded-xl text-sm font-semibold border flex items-center justify-center gap-2 transition-colors relative z-10 ${PROJECT_STATUSES.find(s => s.key === projectStatus)?.color}`}>
                    <span className={`w-2 h-2 rounded-full shrink-0 ${PROJECT_STATUSES.find(s => s.key === projectStatus)?.dotClass}`} />
                    <span className="truncate max-w-[120px]">{PROJECT_STATUSES.find(s => s.key === projectStatus)?.label}</span>
                    <ChevronDown className="w-4 h-4 shrink-0 opacity-70" />
                  </button>
                  {showStatusMenu && (
                    <>
                      <div className="absolute right-0 top-full mt-1 w-56 bg-dark-surface border border-dark-border rounded-xl shadow-2xl z-50 py-1.5 animate-in fade-in duration-150">
                        {PROJECT_STATUSES.map(s => {
                          const isSelected = projectStatus === s.key;
                          return (
                            <button key={s.key} onClick={() => { setProjectStatus(s.key); setShowStatusMenu(false); }}
                              className={`w-full text-left px-4 py-2.5 text-xs font-semibold transition-all flex items-center justify-between border-l-3 border-transparent hover:border-corporate-orange hover:bg-corporate-blue/10 hover:text-white text-slate-300 ${
                                isSelected ? 'bg-corporate-blue/15 text-white border-l-corporate-orange' : ''
                              }`}>
                              <div className="flex items-center gap-2.5">
                                <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${s.dotClass} ${isSelected ? 'shadow-[0_0_8px_rgba(0,102,255,0.6)]' : ''}`} />
                                <span>{s.label}</span>
                              </div>
                              {isSelected && (
                                <div className="w-1.5 h-1.5 rounded-full bg-corporate-orange shadow-[0_0_8px_rgba(255,92,0,0.8)]" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </>
                  )}
                </div>
                <button onClick={() => setShowEmailPreview(true)}
                  className="h-10 px-3 bg-corporate-orange/10 hover:bg-corporate-orange/20 text-corporate-orange rounded-xl font-semibold transition-colors flex items-center justify-center gap-1.5 text-xs sm:text-sm border border-corporate-orange/20 shrink-0 cursor-pointer">
                  <Send className="w-4 h-4" /> Enviar
                </button>
                <button onClick={handleSaveProject}
                  className="h-10 px-3 bg-green-500/10 hover:bg-green-500/20 text-green-400 rounded-xl font-semibold transition-colors flex items-center justify-center gap-1.5 text-xs sm:text-sm border border-green-500/20 shrink-0 cursor-pointer">
                  <Save className="w-4 h-4" /> Guardar
                </button>
                <button onClick={handleGeneratePDF}
                  className="h-10 px-3 bg-corporate-blue hover:bg-corporate-blueDark !text-white rounded-xl font-semibold transition-all flex items-center justify-center gap-1.5 text-xs sm:text-sm border border-transparent shadow-[0_0_15px_rgba(0,77,230,0.4)] shrink-0 cursor-pointer">
                  <FileText className="w-4 h-4" />
                  PDF
                </button>
                <button
                  onClick={onClose}
                  className="relative h-10 w-10 flex items-center justify-center rounded-xl transition-all duration-300 group shadow-md shrink-0 cursor-pointer"
                  style={{ color: 'var(--muted-text)', background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.color = 'var(--heading-text)';
                    e.currentTarget.style.background = 'var(--table-row-hover)';
                    e.currentTarget.style.borderColor = 'rgba(255,92,0,0.4)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.color = 'var(--muted-text)';
                    e.currentTarget.style.background = 'var(--card-bg)';
                    e.currentTarget.style.borderColor = 'var(--card-border)';
                  }}
                  title="Cerrar Editor"
                >
                  <X className="w-5 h-5 transition-transform duration-300 group-hover:rotate-90 group-hover:scale-110" />
                </button>
              </div>
            </div>
            {saveMessage && (
              <div className="text-xs text-green-400 font-medium bg-green-500/10 px-3 py-1.5 rounded-lg border border-green-500/20 self-end animate-in fade-in duration-200">{saveMessage}</div>
            )}
          </div>

          {/* Content */}
          <div className="flex-1 overflow-y-auto custom-scrollbar p-8">
            {isBlocked && (
              <div className="mb-6 bg-amber-500/10 border border-amber-500/20 rounded-2xl p-4 flex items-start gap-3">
                <div className="w-8 h-8 bg-amber-500/15 rounded-lg flex items-center justify-center border border-amber-500/20 shrink-0">
                  <span className="text-amber-500 font-bold text-lg">⚠️</span>
                </div>
                <div className="text-sm text-amber-400">
                  <p className="font-semibold text-white">Cotización Bloqueada</p>
                  <p className="mt-1 leading-relaxed">
                    Esta cotización está bloqueada por haberse generado una compra real a partir de ella. Solo puede modificar su estado. Si requiere realizar modificaciones adicionales, marque esta cotización como <strong>Rechazada</strong> y cree una nueva.
                  </p>
                </div>
              </div>
            )}

            {/* ── VEHÍCULOS ── */}
            <div className="mb-8">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-lg font-semibold text-white flex items-center gap-2">
                  <Car className="w-5 h-5 text-corporate-orange" />
                  Vehículos del Proyecto
                </h3>
              </div>

              {vehicles.length === 0 ? (
                <div className="border-2 border-dashed border-dark-border rounded-2xl p-8 text-center text-slate-500">
                  <Car className="w-8 h-8 mx-auto mb-2 opacity-40" />
                  <p className="text-sm mb-4">Sin vehículos en el proyecto. Haz clic en "Agregar Línea" para incluir vehículos a esta cotización.</p>
                  {!isBlocked && (
                    <button onClick={handleAddVehicle}
                      className="mx-auto px-4 py-2 bg-dark-surface border border-dark-border hover:bg-slate-800 text-white rounded-lg transition-colors inline-flex items-center gap-2 text-sm font-medium">
                      <Plus className="w-4 h-4 text-corporate-blue" /> Agregar Línea
                    </button>
                  )}
                </div>
              ) : (
                <div className="space-y-6">
                  {calculatedVehicles.map((vehicle, index) => (
                  <div key={vehicle.id} className="bg-glass-gradient backdrop-blur-xl border border-dark-border rounded-2xl p-5 shadow-glass relative">
                    <div className="absolute top-4 right-4 flex items-center gap-2">
                      <span className="text-xs font-semibold text-slate-500 bg-slate-900 px-2 py-1 rounded-md">Línea #{index + 1}</span>
                      {vehicles.length > 1 && !isBlocked && (
                        <button onClick={() => handleRemoveVehicle(vehicle.id)}
                          className="p-1.5 text-slate-500 hover:text-red-400 hover:bg-red-500/10 rounded-md transition-colors">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    {/* Identificación del vehículo — fila única forzada */}
                    <div className="mt-2 flex flex-row items-end gap-3 w-full overflow-x-auto pb-2">
                      <div className="w-20 shrink-0">
                        <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">Cant.</label>
                        <input type="text" placeholder="1" title="Cantidad" value={vehicle.cantidad || ""} onChange={(e) => updateVehicle(vehicle.id, "cantidad", parseInt(e.target.value.replace(/\D/g, "")) || 1)} className={`${inputCls} disabled:opacity-50 disabled:cursor-not-allowed`} disabled={isBlocked} />
                      </div>
                      <div className="flex-1 min-w-[500px]">
                        <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">Vehículo (Tipo · Marca · Modelo · Versión)</label>
                        <input
                          type="text"
                          placeholder="Ej: SUV · BMW · X1 · SDRIVE20I Automática 4x2"
                          className={`${inputCls} disabled:opacity-50 disabled:cursor-not-allowed`}
                          disabled={isBlocked}
                          value={[vehicle.tipoVehiculo, vehicle.marca, vehicle.modelo, vehicle.version].filter(Boolean).join(" ")}
                          onChange={(e) => setVehicles(vehicles.map((v) => v.id !== vehicle.id ? v : {
                            ...v,
                            tipoVehiculo: "",
                            marca: e.target.value,
                            modelo: "",
                            version: "",
                          }))}
                        />
                      </div>
                      <div className="w-24 shrink-0">
                        <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">Año</label>
                        <input type="text" value={vehicle.anio || ""} onChange={(e) => updateVehicle(vehicle.id, "anio", parseInt(e.target.value.replace(/\D/g, "")) || null)} className={`${inputCls} disabled:opacity-50 disabled:cursor-not-allowed`} placeholder={String(new Date().getFullYear())} disabled={isBlocked} />
                      </div>
                      <div className="w-32 shrink-0">
                        <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">Color</label>
                        <input type="text" value={vehicle.color} onChange={(e) => updateVehicle(vehicle.id, "color", e.target.value)} className={`${inputCls} disabled:opacity-50 disabled:cursor-not-allowed`} placeholder="Blanco" disabled={isBlocked} />
                      </div>
                    </div>

                    {/* Precios y descuentos */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-dark-border/50 mt-4">
                      <div>
                        <label className="block text-xs font-medium text-slate-400 mb-1.5">Precio Lista (Neto $)</label>
                        <div className="relative">
                          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 font-medium">$</span>
                          <input type="text" value={formatMonto(vehicle.precioLista)} onChange={(e) => updateVehicle(vehicle.id, "precioLista", parseMonto(e.target.value))} className={`${inputCls} pl-7 disabled:opacity-50 disabled:cursor-not-allowed`} placeholder="10.000.000" disabled={isBlocked} />
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-400 mb-1.5">Desc. Dealer (%)</label>
                        <div className="relative">
                          <input type="text" value={vehicle.descuentoDealerPct || ""} onChange={(e) => updateVehicle(vehicle.id, "descuentoDealerPct", parseFloat(e.target.value.replace(/,/g, ".")) || 0)} className={`${inputCls} pr-8 disabled:opacity-50 disabled:cursor-not-allowed`} placeholder="0" disabled={isBlocked} />
                          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 font-medium">%</span>
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-400 mb-1.5">Desc. Marca (%)</label>
                        <div className="relative">
                          <input type="text" value={vehicle.descuentoMarcaPct || ""} onChange={(e) => updateVehicle(vehicle.id, "descuentoMarcaPct", parseFloat(e.target.value.replace(/,/g, ".")) || 0)} className={`${inputCls} pr-8 disabled:opacity-50 disabled:cursor-not-allowed`} placeholder="0" disabled={isBlocked} />
                          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 font-medium">%</span>
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-400 mb-1.5">Bono Finan. ($)</label>
                        <div className="relative">
                          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 font-medium">$</span>
                          <input type="text" value={formatMonto(conditions.bonoFinanciamiento)} onChange={(e) => setConditions({ ...conditions, bonoFinanciamiento: parseMonto(e.target.value) })} className={`${inputCls} pl-7 disabled:opacity-50 disabled:cursor-not-allowed`} placeholder="0" disabled={isBlocked} />
                        </div>
                      </div>
                    </div>

                    {/* Resultados */}
                    <div className="flex flex-wrap justify-end items-end gap-6 pt-4 border-t border-dark-border/50 mt-4 bg-dark-surface/30 p-4 rounded-xl">
                      <div className="text-right">
                        <p className="text-xs text-slate-400 mb-0.5">Desc. Total ($)</p>
                        <p className="font-semibold text-corporate-orange">{formatMoney(vehicle.descuentoTotal$)}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-xs text-slate-400 mb-0.5">Valor Uni. NETO</p>
                        <p className="text-lg font-semibold text-white">{formatMoney(vehicle.valorUniNeto)}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-xs text-slate-400 mb-0.5">Total Línea BRUTO</p>
                        <p className="text-xl font-semibold text-corporate-blue">{formatMoney(vehicle.totalLineaBruto)}</p>
                      </div>
                      </div>
                    </div>
                  ))}
                  {!isBlocked && (
                    <div className="flex justify-center pt-2">
                      <button onClick={handleAddVehicle}
                        className="px-4 py-2 bg-dark-surface border border-dark-border hover:bg-slate-800 text-white rounded-lg transition-colors inline-flex items-center gap-2 text-sm font-medium">
                        <Plus className="w-4 h-4 text-corporate-blue" /> Agregar Línea
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* ── ACCESORIOS ── */}
            <div className="mb-8">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-lg font-semibold text-white flex items-center gap-2">
                  <Wrench className="w-5 h-5 text-corporate-orange" />
                  Accesorios, Mantenciones y Documentos
                </h3>
              </div>

              {accessories.length === 0 ? (
                <div className="border-2 border-dashed border-dark-border rounded-2xl p-8 text-center text-slate-500">
                  <Wrench className="w-8 h-8 mx-auto mb-2 opacity-40" />
                  <p className="text-sm mb-4">Sin ítems adicionales. Haz clic en "Agregar Ítem" para incluir accesorios, mantenciones, documentos u otros cargos.</p>
                  {!isBlocked && (
                    <button onClick={handleAddAccessory}
                      className="mx-auto px-4 py-2 bg-dark-surface border border-dark-border hover:bg-slate-800 text-white rounded-lg transition-colors inline-flex items-center gap-2 text-sm font-medium">
                      <Plus className="w-4 h-4 text-corporate-blue" /> Agregar Ítem
                    </button>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  {calculatedAccessories.map((acc, index) => (
                    <div key={acc.id} className="bg-glass-gradient backdrop-blur-xl border border-dark-border rounded-xl p-4 shadow-glass flex items-end gap-4">
                      <div className="text-xs font-semibold text-slate-500 shrink-0 self-center">#{index + 1}</div>
                      <div className="flex-1">
                        <label className="block text-xs font-medium text-slate-400 mb-1.5">Descripción</label>
                        <input type="text" value={acc.descripcion} onChange={(e) => updateAccessory(acc.id, "descripcion", e.target.value)} className={`${inputCls} disabled:opacity-50 disabled:cursor-not-allowed`} placeholder="Ej: Kit accesorios, Mantención 10.000 km..." disabled={isBlocked} />
                      </div>
                      <div className="w-24 shrink-0">
                        <label className="block text-xs font-medium text-slate-400 mb-1.5">Cantidad</label>
                        <input type="number" min="1" value={acc.cantidad} onChange={(e) => updateAccessory(acc.id, "cantidad", parseInt(e.target.value) || 1)} className={`${inputCls} disabled:opacity-50 disabled:cursor-not-allowed`} disabled={isBlocked} />
                      </div>
                      <div className="w-44 shrink-0">
                        <label className="block text-xs font-medium text-slate-400 mb-1.5">Precio Unitario (Bruto $)</label>
                        <input type="number" value={acc.precioUnitarioBruto || ""} onChange={(e) => updateAccessory(acc.id, "precioUnitarioBruto", parseInt(e.target.value) || 0)} className={`${inputCls} disabled:opacity-50 disabled:cursor-not-allowed`} placeholder="0" disabled={isBlocked} />
                      </div>
                      <div className="w-36 shrink-0 text-right">
                        <p className="text-xs text-slate-400 mb-0.5">Total Bruto</p>
                        <p className="font-semibold text-corporate-blue">{formatMoney(acc.totalBruto)}</p>
                      </div>
                      {!isBlocked && (
                        <button onClick={() => handleRemoveAccessory(acc.id)} className="p-1.5 text-slate-500 hover:text-red-400 hover:bg-red-500/10 rounded-md transition-colors shrink-0">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ))}
                  {!isBlocked && (
                    <div className="flex justify-center pt-2">
                      <button onClick={handleAddAccessory}
                        className="px-4 py-2 bg-dark-surface border border-dark-border hover:bg-slate-800 text-white rounded-lg transition-colors inline-flex items-center gap-2 text-sm font-medium">
                        <Plus className="w-4 h-4 text-corporate-blue" /> Agregar Ítem
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* ── CONDICIONES + RESUMEN ── */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              {/* Condiciones Comerciales */}
              <div className="lg:col-span-2">
                <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-4">Condiciones Comerciales</h3>
                <div className="bg-slate-900/50 border border-dark-border rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-400 mb-1.5">Fecha Precio Válido (hasta fin de mes)</label>
                    <input type="text" value={conditions.fechaValidez} readOnly className={`${inputCls} cursor-default opacity-75`} />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-400 mb-1.5">Plazo de Entrega</label>
                    <select value={conditions.plazoEntrega} onChange={(e) => setConditions({ ...conditions, plazoEntrega: e.target.value })} className={`${inputCls} appearance-none disabled:opacity-50 disabled:cursor-not-allowed bg-[url('data:image/svg+xml;charset=US-ASCII,%3Csvg%20width%3D%2224%22%20height%3D%2224%22%20fill%3D%22none%22%20stroke%3D%22%2394a3b8%22%20stroke-width%3D%222%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%3E%3Cpolyline%20points%3D%226%209%2012%2015%2018%209%22%2F%3E%3C%2Fsvg%3E')] bg-[length:1.2em_1.2em] bg-[right_0.5rem_center] bg-no-repeat`} disabled={isBlocked}>
                      {DELIVERY_OPTIONS.map((opt) => <option key={opt} value={opt} className="bg-slate-900 text-white">{opt}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-400 mb-1.5">Lugar de Entrega</label>
                    <input type="text" value={conditions.lugarEntrega} onChange={(e) => setConditions({ ...conditions, lugarEntrega: e.target.value })} className={`${inputCls} disabled:opacity-50 disabled:cursor-not-allowed`} disabled={isBlocked} />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-400 mb-1.5">Garantía</label>
                    <input type="text" value={conditions.garantia} onChange={(e) => setConditions({ ...conditions, garantia: e.target.value })} className={`${inputCls} disabled:opacity-50 disabled:cursor-not-allowed`} disabled={isBlocked} />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-400 mb-1.5">Comentarios Adicionales</label>
                    <textarea value={conditions.comentario} onChange={(e) => setConditions({ ...conditions, comentario: e.target.value })} className={`${inputCls} resize-none h-20 disabled:opacity-50 disabled:cursor-not-allowed`} disabled={isBlocked} />
                  </div>
                </div>
              </div>

              {/* Totales */}
              <div>
                <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-4">Resumen Total</h3>
                <div className="bg-glass-gradient backdrop-blur-xl border border-corporate-blue/30 rounded-2xl p-6 shadow-[0_8px_30px_rgb(0,0,0,0.12)]">
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400 font-medium">Total Neto</span>
                      <span className="text-white font-semibold">{formatMoney(grandTotals.totalNeto)}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400 font-medium">IVA (19%)</span>
                      <span className="text-white font-semibold">{formatMoney(grandTotals.totalImpuesto)}</span>
                    </div>
                    <div className="pt-4 border-t border-dark-border flex items-center justify-between">
                      <span className="text-lg text-white font-semibold">Total Final</span>
                      <span className="text-2xl font-semibold text-corporate-blue">{formatMoney(grandTotals.totalBruto)}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ── Vista oculta para impresión ── */}
      <PrintableQuote
        project={{ id: initialData?.id || "PRJ-001", name: projectName }}
        vehicles={calculatedVehicles}
        accessories={calculatedAccessories}
        conditions={conditions}
        client={client}
        seller={mockSeller}
        triggerPrint={triggerPrint}
        onPrinted={() => {
          setTriggerPrint(false);
        }}
      />

      {/* ── Email Preview Modal ── */}
      <EmailPreview
        isOpen={showEmailPreview}
        onClose={() => setShowEmailPreview(false)}
        onSave={() => { handleSaveProject(); setShowEmailPreview(false); }}
        client={client}
        seller={mockSeller}
        project={{ name: projectName }}
        totalBruto={grandTotals.totalBruto}
        vehicleCount={calculatedVehicles.reduce((a, v) => a + (v.cantidad || 1), 0)}
      />

      {/* ── PDF Preview Modal (nuevo formato) ── */}
      {isPDFModalOpen && (
        <QuotePDFPreviewModal
          isOpen={isPDFModalOpen}
          quote={{
            id: initialData?.folio?.startsWith("BORRADOR-") ? "COT-BORRADOR" : (initialData?.folio || "COT-BORRADOR"),
            client: client?.name || "",
            date: projectDate,
            amount: formatMoney(grandTotals.totalBruto),
            vehicles: calculatedVehicles.reduce((a, v) => a + (v.cantidad || 1), 0),
            status: PROJECT_STATUSES.find(s => s.key === projectStatus)?.label || projectStatus,
            validity: conditions.fechaValidez,
          }}
          calculatedVehicles={calculatedVehicles}
          calculatedAccessories={calculatedAccessories}
          conditions={conditions}
          onClose={() => setIsPDFModalOpen(false)}
          onSendEmail={() => {
            setIsPDFModalOpen(false);
            setShowEmailPreview(true);
          }}
        />
      )}
    </>
  );
}
