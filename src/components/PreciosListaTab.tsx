"use client";

import { useState, useEffect, useRef } from "react";
import { Upload, Trash2, RefreshCw, FileSpreadsheet, CheckCircle, AlertCircle, ChevronDown } from "lucide-react";

interface PriceEntry {
  id: string;
  marca: string;
  version: string;
  precioConIva: number;
  precioSinIva: number;
  mes: number;
  anio: number;
  mediosPago?: any;
  b2bData?: any;
  fileName: string | null;
}

const fmt = (n: number) =>
  n.toLocaleString("es-CL", { style: "currency", currency: "CLP", minimumFractionDigits: 0 });

const pct = (n: number) => (n > 0 ? `${Math.round(n * 100)}%` : "—");

const getB2BTramo = (b2bData: any, tramo: "t1" | "t2" | "gc") => {
  if (!b2bData) return 0;
  const s = b2bData.stellantis || {};
  const r = b2bData.red || {};
  if (tramo === "t1") return (s.prof_t1 || 0) + (r.prof_t1 || 0);
  if (tramo === "t2") return (s.prof_t2 || 0) + (r.prof_t2 || 0);
  if (tramo === "gc") return (s.gc || 0) + (r.gc || 0);
  return 0;
};

const MESES = ["", "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];

export default function PreciosListaTab() {
  const [entries, setEntries] = useState<PriceEntry[]>([]);
  const [marcas, setMarcas] = useState<string[]>([]);
  const [filterMarca, setFilterMarca] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [toast, setToast] = useState<{ type: "ok" | "err"; msg: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const showToast = (type: "ok" | "err", msg: string) => {
    setToast({ type, msg });
    setTimeout(() => setToast(null), 4000);
  };

  const fetchEntries = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filterMarca) params.set("marca", filterMarca);
      if (search) params.set("q", search);
      const res = await fetch(`/api/price-lists?${params}`);
      const data = await res.json();
      setEntries(data.entries ?? []);
      if (data.marcas) setMarcas(data.marcas);
    } catch {
      showToast("err", "Error al cargar precios");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchEntries(); }, [filterMarca]);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files?.length) return;
    setUploading(true);
    try {
      const fd = new FormData();
      for (const f of Array.from(files)) fd.append("files", f);
      const res = await fetch("/api/price-lists", { method: "POST", body: fd });
      const data = await res.json();
      if (res.ok) {
        const msg = data.message ? data.message : `✓ ${data.saved} versiones importadas correctamente`;
        showToast("ok", msg);
        await fetchEntries();
      } else {
        showToast("err", data.error || "Error al importar");
      }
    } catch {
      showToast("err", "Error de conexión");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const handleDelete = async (marca?: string) => {
    const msg = marca
      ? `¿Eliminar todos los precios de ${marca}?`
      : "¿Eliminar TODOS los precios de lista?";
    if (!confirm(msg)) return;
    const url = marca ? `/api/price-lists?marca=${encodeURIComponent(marca)}` : "/api/price-lists";
    const res = await fetch(url, { method: "DELETE" });
    const data = await res.json();
    showToast("ok", `${data.deleted} registros eliminados`);
    await fetchEntries();
  };

  const cardStyle = {
    background: "var(--card-bg)",
    border: "1px solid var(--card-border)",
    color: "var(--card-text)",
  };

  return (
    <div className="space-y-5">
      {/* Toast */}
      {toast && (
        <div
          className={`fixed top-5 right-5 z-50 flex items-center gap-2 px-4 py-3 rounded-xl shadow-lg text-sm font-medium animate-in slide-in-from-top-2 duration-200 ${
            toast.type === "ok" ? "bg-green-600 text-white" : "bg-red-600 text-white"
          }`}
        >
          {toast.type === "ok" ? <CheckCircle className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
          {toast.msg}
        </div>
      )}

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold" style={{ color: "var(--card-text)" }}>
            Precios de Lista
          </h2>
          <p className="text-xs mt-0.5" style={{ color: "var(--muted-text)" }}>
            Sube los archivos Excel del fabricante. Los precios se autocompletarán al crear cotizaciones.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => fileRef.current?.click()}
            disabled={uploading}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-corporate-blue hover:bg-corporate-blueDark text-white text-sm font-medium transition-all disabled:opacity-50 cursor-pointer"
          >
            {uploading ? (
              <RefreshCw className="w-4 h-4 animate-spin" />
            ) : (
              <Upload className="w-4 h-4" />
            )}
            {uploading ? "Procesando..." : "Subir Excel(s)"}
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".xlsx,.xls"
            multiple
            className="hidden"
            onChange={handleUpload}
          />
          {entries.length > 0 && (
            <button
              onClick={() => handleDelete()}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm text-red-400 hover:bg-red-500/10 transition-all cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              Limpiar todo
            </button>
          )}
        </div>
      </div>

      {/* Info box */}
      <div
        className="rounded-xl p-4 text-sm space-y-1"
        style={{ background: "var(--table-header-bg)", border: "1px solid var(--card-border)", color: "var(--muted-text)" }}
      >
        <p className="font-medium" style={{ color: "var(--card-text)" }}>¿Cómo funciona?</p>
        <p>1. Sube uno o varios archivos Excel de listas de precios del fabricante (Opel, Peugeot, Citroën, Leapmotor).</p>
        <p>2. También puedes subir el archivo de <strong>Descuentos B2B</strong> junto con los de precios — el sistema los cruzará automáticamente.</p>
        <p>3. Al crear o editar una cotización, el precio neto se autocompletará al seleccionar el modelo del vehículo.</p>
      </div>

      {/* Filtros */}
      {marcas.length > 0 && (
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setFilterMarca("")}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
              filterMarca === "" ? "bg-corporate-blue text-white" : "hover:opacity-80"
            }`}
            style={filterMarca === "" ? {} : cardStyle}
          >
            Todas ({entries.length || "..."})
          </button>
          {marcas.map((m) => (
            <button
              key={m}
              onClick={() => setFilterMarca(m === filterMarca ? "" : m)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                filterMarca === m ? "bg-corporate-blue text-white" : "hover:opacity-80"
              }`}
              style={filterMarca === m ? {} : cardStyle}
            >
              {m}
            </button>
          ))}
        </div>
      )}

      {/* Tabla */}
      {loading ? (
        <div className="flex justify-center py-12">
          <RefreshCw className="w-6 h-6 animate-spin" style={{ color: "var(--muted-text)" }} />
        </div>
      ) : entries.length === 0 ? (
        <div
          className="rounded-xl p-12 text-center"
          style={cardStyle}
        >
          <FileSpreadsheet className="w-10 h-10 mx-auto mb-3 opacity-30" style={{ color: "var(--muted-text)" }} />
          <p className="text-sm font-medium" style={{ color: "var(--muted-text)" }}>
            No hay precios cargados aún
          </p>
          <p className="text-xs mt-1" style={{ color: "var(--muted-text)" }}>
            Sube los archivos Excel del fabricante para comenzar
          </p>
        </div>
      ) : (
        <div className="rounded-xl overflow-x-auto" style={{ border: "1px solid var(--card-border)" }}>
          <table className="w-full text-sm" style={{ minWidth: 640 }}>
            <thead>
              <tr style={{ background: "var(--table-header-bg)", borderBottom: "1px solid var(--card-border)" }}>
                <th className="text-left px-4 py-3 text-xs font-semibold" style={{ color: "var(--muted-text)" }}>Marca</th>
                <th className="text-left px-4 py-3 text-xs font-semibold" style={{ color: "var(--muted-text)" }}>Versión</th>
                <th className="text-right px-4 py-3 text-xs font-semibold" style={{ color: "var(--muted-text)" }}>Precio Neto (SIN IVA)</th>
                <th className="text-right px-4 py-3 text-xs font-semibold" style={{ color: "var(--muted-text)" }}>Precio (CON IVA)</th>
                <th className="text-center px-4 py-3 text-xs font-semibold" style={{ color: "var(--muted-text)" }}>T1</th>
                <th className="text-center px-4 py-3 text-xs font-semibold" style={{ color: "var(--muted-text)" }}>T2</th>
                <th className="text-center px-4 py-3 text-xs font-semibold" style={{ color: "var(--muted-text)" }}>GC</th>
                <th className="text-center px-4 py-3 text-xs font-semibold" style={{ color: "var(--muted-text)" }}>Mes</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((e, i) => (
                <tr
                  key={e.id}
                  style={{
                    background: i % 2 === 0 ? "var(--card-bg)" : "var(--table-header-bg)",
                    borderBottom: "1px solid var(--card-border)",
                  }}
                >
                  <td className="px-4 py-2.5">
                    <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-corporate-blue/10 text-corporate-blue">
                      {e.marca}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-xs" style={{ color: "var(--card-text)" }}>{e.version}</td>
                  <td className="px-4 py-2.5 text-xs text-right font-mono font-semibold" style={{ color: "var(--card-text)" }}>
                    {fmt(e.precioSinIva)}
                  </td>
                  <td className="px-4 py-2.5 text-xs text-right font-mono" style={{ color: "var(--muted-text)" }}>
                    {fmt(e.precioConIva)}
                  </td>
                  <td className="px-4 py-2.5 text-xs text-center" style={{ color: "var(--muted-text)" }}>{pct(getB2BTramo(e.b2bData, "t1"))}</td>
                  <td className="px-4 py-2.5 text-xs text-center" style={{ color: "var(--muted-text)" }}>{pct(getB2BTramo(e.b2bData, "t2"))}</td>
                  <td className="px-4 py-2.5 text-xs text-center" style={{ color: "var(--muted-text)" }}>{pct(getB2BTramo(e.b2bData, "gc"))}</td>
                  <td className="px-4 py-2.5 text-xs text-center" style={{ color: "var(--muted-text)" }}>
                    {MESES[e.mes]} {e.anio}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="px-4 py-2 text-xs" style={{ color: "var(--muted-text)", borderTop: "1px solid var(--card-border)", background: "var(--table-header-bg)" }}>
            {entries.length} versiones cargadas
          </div>
        </div>
      )}
    </div>
  );
}
