"use client";

import { useEffect, useState, useCallback } from "react";
import { ChevronDown, Car } from "lucide-react";

export type VehicleSelection = {
  tipo:        string;
  marca:       string;
  modelo:      string;
  version:     string;
  transmision: string | null;
  traccion:    string | null;
  anio:        number | null;
};

type VersionOption = {
  version:     string;
  transmision: string | null;
  traccion:    string | null;
  label:       string;
};

type Props = {
  value?: Partial<VehicleSelection>;
  onChange: (sel: VehicleSelection) => void;
  disabled?: boolean;
  className?: string;
  compact?: boolean;
};

const EMPTY: VehicleSelection = {
  tipo: "", marca: "", modelo: "", version: "", transmision: null, traccion: null, anio: null,
};

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) return [] as unknown as T;
  return res.json();
}

function SelectField({
  label, value, options, onChange, disabled, placeholder,
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (v: string) => void;
  disabled: boolean;
  placeholder: string;
}) {
  return (
    <div>
      <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5 truncate" title={label}>
        {label}
      </label>
      <div className="relative">
        <select
          value={value}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled || options.length === 0}
          className={`w-full appearance-none rounded-lg px-3 py-2 pr-8 transition-colors border border-dark-border bg-slate-900/50 ${value ? "text-white" : "text-slate-400"} ${disabled || options.length === 0 ? "opacity-50 cursor-not-allowed" : "cursor-pointer focus:ring-2 focus:ring-corporate-blue focus:border-corporate-blue"}`}
        >
          <option value="" disabled className="bg-slate-900 text-slate-400">{placeholder}</option>
          {options.map((o) => (
            <option key={o} value={o} className="bg-slate-900 text-white">{o}</option>
          ))}
        </select>
        <ChevronDown
          className="absolute right-2 top-1/2 -translate-y-1/2 w-4 h-4 pointer-events-none text-slate-400"
        />
      </div>
    </div>
  );
}

function VersionSelectField({
  label, value, options, onChange, disabled,
}: {
  label: string;
  value: string;
  options: VersionOption[];
  onChange: (opt: VersionOption | null) => void;
  disabled: boolean;
}) {
  const selectedLabel = options.find((o) => o.version === value && true)?.label ?? "";

  return (
    <div>
      <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5 truncate" title={label}>
        {label}
      </label>
      <div className="relative">
        <select
          value={value}
          onChange={(e) => {
            const opt = options.find((o) => o.label === e.target.value) ?? null;
            onChange(opt);
          }}
          disabled={disabled || options.length === 0}
          className={`w-full appearance-none rounded-lg px-3 py-2 pr-8 transition-colors border border-dark-border bg-slate-900/50 ${value ? "text-white" : "text-slate-400"} ${disabled || options.length === 0 ? "opacity-50 cursor-not-allowed" : "cursor-pointer focus:ring-2 focus:ring-corporate-blue focus:border-corporate-blue"}`}
        >
          <option value="" disabled className="bg-slate-900 text-slate-400">Selecciona versión · transmisión · tracción</option>
          {options.map((o) => (
            <option key={o.label} value={o.label} className="bg-slate-900 text-white">{o.label}</option>
          ))}
        </select>
        <ChevronDown
          className="absolute right-2 top-1/2 -translate-y-1/2 w-4 h-4 pointer-events-none text-slate-400"
        />
      </div>
    </div>
  );
}

export function VehicleSelector({ value, onChange, disabled = false, className = "", compact = false }: Props) {
  const sel: VehicleSelection = { ...EMPTY, ...value };

  const [tipos,    setTipos]    = useState<string[]>([]);
  const [marcas,   setMarcas]   = useState<string[]>([]);
  const [modelos,  setModelos]  = useState<string[]>([]);
  const [versiones,setVersiones]= useState<VersionOption[]>([]);
  const [hasData,  setHasData]  = useState<boolean | null>(null);

  // Check if DB has data
  useEffect(() => {
    fetchJson<{ vehicleCount: number }>("/api/vehicles/status").then((s) => {
      setHasData(s.vehicleCount > 0);
    });
  }, []);

  // Load tipos on mount
  useEffect(() => {
    if (!hasData) return;
    fetchJson<string[]>("/api/vehicles/tipos").then(setTipos);
  }, [hasData]);

  // Cascade: tipo → marcas
  useEffect(() => {
    if (!sel.tipo) { setMarcas([]); return; }
    fetchJson<string[]>(`/api/vehicles/marcas?tipo=${encodeURIComponent(sel.tipo)}`).then(setMarcas);
  }, [sel.tipo]);

  // Cascade: tipo + marca → modelos
  useEffect(() => {
    if (!sel.tipo || !sel.marca) { setModelos([]); return; }
    fetchJson<string[]>(
      `/api/vehicles/modelos?tipo=${encodeURIComponent(sel.tipo)}&marca=${encodeURIComponent(sel.marca)}`
    ).then(setModelos);
  }, [sel.tipo, sel.marca]);

  // Cascade: tipo + marca + modelo → versiones
  useEffect(() => {
    if (!sel.tipo || !sel.marca || !sel.modelo) { setVersiones([]); return; }
    fetchJson<VersionOption[]>(
      `/api/vehicles/versiones?tipo=${encodeURIComponent(sel.tipo)}&marca=${encodeURIComponent(sel.marca)}&modelo=${encodeURIComponent(sel.modelo)}`
    ).then(setVersiones);
  }, [sel.tipo, sel.marca, sel.modelo]);

  const reset = useCallback((from: keyof VehicleSelection) => {
    const next = { ...sel };
    const order: (keyof VehicleSelection)[] = ["tipo","marca","modelo","version","transmision","traccion","anio"];
    const idx = order.indexOf(from);
    order.slice(idx).forEach((k) => {
      (next[k] as unknown) = k === "anio" || k === "transmision" || k === "traccion" ? null : "";
    });
    onChange(next);
  }, [sel, onChange]);

  if (hasData === false) {
    return (
      <div className={`flex items-center gap-3 rounded-xl p-4 bg-dark-surface border border-dark-border ${className}`}>
        <Car className="w-5 h-5 shrink-0 text-slate-400" />
        <p className="text-sm text-slate-400">
          La base de datos de vehículos aún no ha sido cargada. Ve a{" "}
          <strong>Configuración → Vehículos</strong> para importar el archivo del SII.
        </p>
      </div>
    );
  }

  const gridClass = compact
    ? `grid grid-cols-4 gap-3 ${className}`
    : `grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 ${className}`;

  return (
    <div className={gridClass}>
      <SelectField
        label="Tipo"
        value={sel.tipo}
        options={tipos}
        disabled={disabled}
        placeholder="Selecciona tipo"
        onChange={(v) => { onChange({ ...EMPTY, tipo: v }); }}
      />
      <SelectField
        label="Marca"
        value={sel.marca}
        options={marcas}
        disabled={disabled || !sel.tipo}
        placeholder="Selecciona marca"
        onChange={(v) => { onChange({ ...sel, marca: v, modelo: "", version: "", transmision: null, traccion: null, anio: null }); }}
      />
      <SelectField
        label="Modelo"
        value={sel.modelo}
        options={modelos}
        disabled={disabled || !sel.marca}
        placeholder="Selecciona modelo"
        onChange={(v) => { onChange({ ...sel, modelo: v, version: "", transmision: null, traccion: null, anio: null }); }}
      />
      <div className={compact ? undefined : "sm:col-span-2"}>
        <VersionSelectField
          label="Versión · Transmisión · Tracción"
          value={sel.version}
          options={versiones}
          disabled={disabled || !sel.modelo}
          onChange={(opt) => {
            if (!opt) return;
            onChange({ ...sel, version: opt.version, transmision: opt.transmision, traccion: opt.traccion, anio: null });
          }}
        />
      </div>
    </div>
  );
}
