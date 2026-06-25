"use client";

import { useState, useEffect, useRef } from "react";
import { Upload, Trash2, RefreshCw, FileSpreadsheet, CheckCircle, AlertCircle, ChevronDown, AlertTriangle } from "lucide-react";

interface HomologRecord {
  id: string;
  cit: string;
  marca: string;
  tipo: string;
  modelo: string;
  tipoLey: string | null;
  cargaKg: number | null;
  noxGrKm: number | null;
  rendimiento: number | null;
  vigencia: string;
  fileName: string | null;
}

const fmt2 = (n: number | null) => (n == null ? "—" : n.toFixed(2));
const fmtDate = (s: string) =>
  new Date(s).toLocaleDateString("es-CL", { day: "2-digit", month: "2-digit", year: "numeric" });

export default function HomologacionTab() {
  const [records, setRecords]       = useState<HomologRecord[]>([]);
  const [marcas, setMarcas]         = useState<string[]>([]);
  const [filterMarca, setFilterMarca] = useState("");
  const [search, setSearch]         = useState("");
  const [loading, setLoading]       = useState(false);
  const [uploading, setUploading]   = useState(false);
  const [showConfirmDelete, setShowConfirmDelete] = useState(false);
  const [toast, setToast] = useState<{ type: "ok" | "err"; msg: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const showToast = (type: "ok" | "err", msg: string) => {
    setToast({ type, msg });
    setTimeout(() => setToast(null), 5000);
  };

  const fetchRecords = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filterMarca) params.set("marca", filterMarca);
      const res  = await fetch(`/api/vehicle-homologacion?${params}`);
      const data = await res.json();
      setRecords(data.records ?? []);
      if (data.marcas) setMarcas(data.marcas);
    } catch {
      showToast("err", "Error al cargar datos de homologación");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchRecords(); }, [filterMarca]);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files?.length) return;
    setUploading(true);
    try {
      const fd = new FormData();
      for (const f of Array.from(files)) fd.append("files", f);
      const res  = await fetch("/api/vehicle-homologacion", { method: "POST", body: fd });
      const data = await res.json();
      if (res.ok) {
        showToast("ok", `Importados ${data.inserted} nuevos + ${data.updated} actualizados`);
        fetchRecords();
      } else {
        showToast("err", data.error ?? "Error al importar");
      }
    } catch {
      showToast("err", "Error de red al subir archivo");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const handleDeleteAll = async () => {
    setShowConfirmDelete(false);
    try {
      const res  = await fetch("/api/vehicle-homologacion", { method: "DELETE" });
      const data = await res.json();
      if (res.ok) {
        showToast("ok", `Eliminados ${data.deleted} registros`);
        fetchRecords();
      }
    } catch {
      showToast("err", "Error al eliminar registros");
    }
  };

  const filtered = records.filter((r) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      r.cit.toLowerCase().includes(q) ||
      r.modelo.toLowerCase().includes(q) ||
      r.marca.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      {/* Toast */}
      {toast && (
        <div className={`fixed top-6 right-6 z-[200] flex items-center gap-3 px-4 py-3 rounded-xl shadow-2xl text-sm font-medium animate-in slide-in-from-right-4 duration-300 ${toast.type === "ok" ? "bg-emerald-900/90 text-emerald-200 border border-emerald-700" : "bg-red-900/90 text-red-200 border border-red-700"}`}>
          {toast.type === "ok" ? <CheckCircle className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
          {toast.msg}
        </div>
      )}

      {/* Cabecera */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold" style={{ color: "var(--heading-text)" }}>
            Rendimiento y Emisiones
          </h2>
          <p className="text-sm mt-0.5" style={{ color: "var(--muted-text)" }}>
            Datos de homologación CIT — base para el cálculo del Impuesto Verde (Ley 20.780)
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => fetchRecords()}
            disabled={loading}
            className="p-2.5 rounded-lg border transition-all"
            style={{ color: "var(--muted-text)", borderColor: "var(--card-border)" }}
            title="Recargar"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
          <button
            onClick={() => setShowConfirmDelete(true)}
            className="flex items-center gap-1.5 px-3 py-2 text-sm rounded-lg border transition-all"
            style={{ color: "#f87171", borderColor: "rgba(239,68,68,0.3)", background: "rgba(239,68,68,0.06)" }}
          >
            <Trash2 className="w-4 h-4" /> Limpiar todo
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            multiple
            className="hidden"
            onChange={handleUpload}
          />
          <button
            onClick={() => fileRef.current?.click()}
            disabled={uploading}
            className="flex items-center gap-2 px-4 py-2 text-sm rounded-lg font-medium transition-all bg-corporate-blue hover:bg-corporate-blueDark text-white shadow-[0_0_12px_rgba(0,77,230,0.3)]"
          >
            {uploading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
            {uploading ? "Importando…" : "Subir Excel / CSV"}
          </button>
        </div>
      </div>

      {/* Instrucciones */}
      <div className="flex items-start gap-3 p-4 rounded-xl text-sm" style={{ background: "rgba(0,77,230,0.06)", border: "1px solid rgba(0,77,230,0.2)", color: "var(--muted-text)" }}>
        <FileSpreadsheet className="w-5 h-5 shrink-0 mt-0.5 text-corporate-blue" />
        <div>
          <p className="font-medium mb-1" style={{ color: "var(--heading-text)" }}>Formato esperado del archivo</p>
          <p>El Excel debe contener columnas: <strong>CIT</strong>, <strong>MARCA</strong>, <strong>TIPO</strong>, <strong>MODELO</strong>, <strong>NOX</strong> (g/km), <strong>RENDIMIENTO</strong> (km/L), <strong>CARGA</strong> (kg), <strong>VIGENCIA</strong>. Los valores -1 se tratan como no disponibles. Se conserva el registro con mayor vigencia por CIT.
          </p>
        </div>
      </div>

      {/* Filtros */}
      <div className="flex flex-wrap items-center gap-3">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar por CIT, marca o modelo…"
          className="flex-1 min-w-48 px-3 py-2 text-sm rounded-lg focus:outline-none focus:ring-2 focus:ring-corporate-blue"
          style={{ background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)" }}
        />
        <div className="relative">
          <select
            value={filterMarca}
            onChange={(e) => setFilterMarca(e.target.value)}
            className="appearance-none py-2 pl-3 pr-8 text-sm rounded-lg focus:outline-none focus:ring-2 focus:ring-corporate-blue"
            style={{ background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)", minWidth: 160 }}
          >
            <option value="">Todas las marcas</option>
            {marcas.map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
          <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-4 h-4 pointer-events-none" style={{ color: "var(--muted-text)" }} />
        </div>
      </div>

      {/* Tabla */}
      <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid var(--card-border)" }}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm" style={{ borderCollapse: "collapse", minWidth: 860 }}>
            <thead>
              <tr className="text-xs font-semibold uppercase tracking-wider" style={{ background: "var(--table-header-bg)", borderBottom: "1px solid var(--card-border)", color: "var(--muted-text)" }}>
                <th className="px-4 py-3 text-left">CIT</th>
                <th className="px-4 py-3 text-left">Marca</th>
                <th className="px-4 py-3 text-left">Tipo</th>
                <th className="px-4 py-3 text-left">Modelo</th>
                <th className="px-4 py-3 text-right">NOx (g/km)</th>
                <th className="px-4 py-3 text-right">Rendim. (km/L)</th>
                <th className="px-4 py-3 text-right">Carga (kg)</th>
                <th className="px-4 py-3 text-center">Vigencia</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center text-sm" style={{ color: "var(--muted-text)" }}>
                    <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2" />
                    Cargando datos…
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center text-sm" style={{ color: "var(--muted-text)" }}>
                    <FileSpreadsheet className="w-8 h-8 mx-auto mb-2 opacity-30" />
                    {records.length === 0 ? "Sin datos de homologación. Sube un archivo Excel para comenzar." : "Sin resultados para la búsqueda."}
                  </td>
                </tr>
              ) : (
                filtered.map((r, i) => (
                  <tr
                    key={r.id}
                    style={{
                      borderBottom: "1px solid var(--card-border)",
                      background: i % 2 === 0 ? "var(--card-bg)" : "var(--table-header-bg)",
                    }}
                    onMouseEnter={(e) => { e.currentTarget.style.background = "var(--table-row-hover)"; }}
                    onMouseLeave={(e) => { e.currentTarget.style.background = i % 2 === 0 ? "var(--card-bg)" : "var(--table-header-bg)"; }}
                  >
                    <td className="px-4 py-3 font-mono text-xs font-semibold" style={{ color: "var(--heading-text)" }}>{r.cit}</td>
                    <td className="px-4 py-3" style={{ color: "var(--card-text)" }}>{r.marca}</td>
                    <td className="px-4 py-3 text-xs" style={{ color: "var(--muted-text)" }}>{r.tipo}</td>
                    <td className="px-4 py-3" style={{ color: "var(--card-text)" }}>{r.modelo}</td>
                    <td className="px-4 py-3 text-right font-mono text-xs" style={{ color: r.noxGrKm != null ? "var(--heading-text)" : "var(--muted-text)" }}>
                      {fmt2(r.noxGrKm)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs" style={{ color: r.rendimiento != null ? "var(--heading-text)" : "var(--muted-text)" }}>
                      {fmt2(r.rendimiento)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs" style={{ color: r.cargaKg != null ? "var(--heading-text)" : "var(--muted-text)" }}>
                      {r.cargaKg != null ? r.cargaKg.toLocaleString("es-CL") : "—"}
                    </td>
                    <td className="px-4 py-3 text-center text-xs" style={{ color: "var(--muted-text)" }}>
                      {fmtDate(r.vigencia)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {filtered.length > 0 && (
          <div className="px-4 py-2 text-xs" style={{ borderTop: "1px solid var(--card-border)", color: "var(--muted-text)", background: "var(--table-header-bg)" }}>
            {filtered.length} de {records.length} registros
          </div>
        )}
      </div>

      {/* Modal confirmación borrar */}
      {showConfirmDelete && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="rounded-2xl p-6 max-w-sm w-full shadow-2xl" style={{ background: "var(--card-bg)", border: "1px solid var(--card-border)" }}>
            <div className="flex items-center gap-3 mb-4">
              <AlertTriangle className="w-6 h-6 text-amber-400 shrink-0" />
              <h3 className="font-semibold text-base" style={{ color: "var(--heading-text)" }}>
                ¿Eliminar todos los registros?
              </h3>
            </div>
            <p className="text-sm mb-6" style={{ color: "var(--muted-text)" }}>
              Esta acción borrará <strong>{records.length}</strong> registros de homologación. No se puede deshacer.
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setShowConfirmDelete(false)}
                className="flex-1 py-2 text-sm rounded-lg border transition-all"
                style={{ borderColor: "var(--card-border)", color: "var(--muted-text)" }}
              >
                Cancelar
              </button>
              <button
                onClick={handleDeleteAll}
                className="flex-1 py-2 text-sm rounded-lg font-medium bg-red-600 hover:bg-red-700 text-white transition-all"
              >
                Eliminar todo
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
