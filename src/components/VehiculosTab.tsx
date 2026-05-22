"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { Upload, Car, CheckCircle2, AlertCircle, RefreshCw, Database, FileSpreadsheet } from "lucide-react";

type Status = {
  vehicleCount: number;
  equipCount: number;
  lastUpdated: string | null;
};

type ImportState = "idle" | "uploading" | "success" | "error";

function formatDate(iso: string) {
  return new Intl.DateTimeFormat("es-CL", {
    dateStyle: "long",
    timeStyle: "short",
  }).format(new Date(iso));
}

export function VehiculosTab() {
  const [status, setStatus] = useState<Status | null>(null);
  const [importState, setImportState] = useState<ImportState>("idle");
  const [message, setMessage] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/vehicles/status");
      const data = await res.json();
      setStatus(data);
    } catch {
      // status stays null
    }
  }, []);

  useEffect(() => { fetchStatus(); }, [fetchStatus]);

  const handleFile = async (file: File) => {
    if (!file.name.endsWith(".xlsx") && !file.name.endsWith(".xls")) {
      setImportState("error");
      setMessage("El archivo debe ser .xlsx o .xls (formato SII).");
      return;
    }

    setImportState("uploading");
    setMessage("");

    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await fetch("/api/vehicles/import", { method: "POST", body: formData });
      const data = await res.json();

      if (!res.ok || !data.success) {
        setImportState("error");
        setMessage(data.error ?? "Error al importar el archivo.");
      } else {
        setImportState("success");
        setMessage(data.message);
        fetchStatus();
      }
    } catch {
      setImportState("error");
      setMessage("No se pudo conectar con el servidor. Intenta nuevamente.");
    }
  };

  const onFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
    e.target.value = "";
  };

  const onDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFile(file);
  };

  const hasData = status && status.vehicleCount > 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-base font-semibold" style={{ color: "var(--foreground)" }}>
          Base de Datos de Vehículos
        </h2>
        <p className="text-sm mt-1" style={{ color: "var(--muted-text)" }}>
          Carga el archivo de Tasación de Vehículos del SII (formato .xlsx). Al subir un nuevo archivo se reemplaza completamente la base anterior.
        </p>
      </div>

      {/* Status cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl p-4" style={{ background: "var(--card-bg)", border: "1px solid var(--card-border)" }}>
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-blue-500/10">
              <Car className="w-5 h-5 text-blue-400" />
            </div>
            <div>
              <p className="text-xs font-medium uppercase tracking-wide" style={{ color: "var(--muted-text)" }}>Vehículos</p>
              <p className="text-2xl font-semibold mt-0.5" style={{ color: "var(--foreground)" }}>
                {status ? status.vehicleCount.toLocaleString("es-CL") : "—"}
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-xl p-4" style={{ background: "var(--card-bg)", border: "1px solid var(--card-border)" }}>
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-purple-500/10">
              <Database className="w-5 h-5 text-purple-400" />
            </div>
            <div>
              <p className="text-xs font-medium uppercase tracking-wide" style={{ color: "var(--muted-text)" }}>Equipamientos</p>
              <p className="text-2xl font-semibold mt-0.5" style={{ color: "var(--foreground)" }}>
                {status ? status.equipCount.toLocaleString("es-CL") : "—"}
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-xl p-4" style={{ background: "var(--card-bg)", border: "1px solid var(--card-border)" }}>
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-emerald-500/10">
              <RefreshCw className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <p className="text-xs font-medium uppercase tracking-wide" style={{ color: "var(--muted-text)" }}>Última actualización</p>
              <p className="text-sm font-medium mt-0.5" style={{ color: "var(--foreground)" }}>
                {status?.lastUpdated ? formatDate(status.lastUpdated) : "Sin datos"}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Upload zone */}
      <div
        onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={onDrop}
        onClick={() => importState !== "uploading" && fileInputRef.current?.click()}
        className="relative rounded-2xl border-2 border-dashed transition-all duration-200 cursor-pointer"
        style={{
          borderColor: isDragging
            ? "var(--color-corporate-blue)"
            : importState === "error"
            ? "#ef4444"
            : importState === "success"
            ? "#10b981"
            : "var(--card-border)",
          background: isDragging
            ? "rgba(0, 77, 230, 0.05)"
            : "var(--card-bg)",
        }}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".xlsx,.xls"
          className="hidden"
          onChange={onFileChange}
        />

        <div className="flex flex-col items-center justify-center gap-4 py-12 px-6 text-center">
          {importState === "uploading" ? (
            <>
              <div className="p-4 rounded-full bg-blue-500/10">
                <RefreshCw className="w-8 h-8 text-blue-400 animate-spin" />
              </div>
              <div>
                <p className="text-sm font-semibold" style={{ color: "var(--foreground)" }}>
                  Importando base de datos…
                </p>
                <p className="text-xs mt-1" style={{ color: "var(--muted-text)" }}>
                  Esto puede tomar hasta 30 segundos para 80.000+ filas. No cierres la página.
                </p>
              </div>
            </>
          ) : importState === "success" ? (
            <>
              <div className="p-4 rounded-full bg-emerald-500/10">
                <CheckCircle2 className="w-8 h-8 text-emerald-400" />
              </div>
              <div>
                <p className="text-sm font-semibold text-emerald-400">{message}</p>
                <p className="text-xs mt-1" style={{ color: "var(--muted-text)" }}>
                  Haz clic aquí para cargar una nueva versión
                </p>
              </div>
            </>
          ) : importState === "error" ? (
            <>
              <div className="p-4 rounded-full bg-red-500/10">
                <AlertCircle className="w-8 h-8 text-red-400" />
              </div>
              <div>
                <p className="text-sm font-semibold text-red-400">{message}</p>
                <p className="text-xs mt-1" style={{ color: "var(--muted-text)" }}>
                  Haz clic para intentar nuevamente
                </p>
              </div>
            </>
          ) : (
            <>
              <div className="p-4 rounded-full bg-blue-500/10">
                <FileSpreadsheet className="w-8 h-8 text-blue-400" />
              </div>
              <div>
                <p className="text-sm font-semibold" style={{ color: "var(--foreground)" }}>
                  {hasData ? "Actualizar base de datos" : "Cargar base de datos de vehículos"}
                </p>
                <p className="text-xs mt-1" style={{ color: "var(--muted-text)" }}>
                  Arrastra el archivo <strong>liv2026.xlsx</strong> aquí, o haz clic para seleccionarlo
                </p>
                <p className="text-xs mt-1" style={{ color: "var(--muted-text)" }}>
                  Formato: Tasación de Vehículos SII · Hoja LIV2026 · Encabezados en fila 12
                </p>
              </div>
              <div
                className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors"
                style={{ background: "var(--color-corporate-blue)", color: "white" }}
              >
                <Upload className="w-4 h-4" />
                Seleccionar archivo .xlsx
              </div>
            </>
          )}
        </div>
      </div>

      {/* Info note */}
      <div
        className="rounded-xl p-4 text-xs space-y-1"
        style={{ background: "var(--card-bg)", border: "1px solid var(--card-border)", color: "var(--muted-text)" }}
      >
        <p className="font-medium" style={{ color: "var(--foreground)" }}>Información del archivo esperado</p>
        <p>• Fuente: <strong>SII — Subdirección de Avaluaciones, Departamento de Tasaciones</strong></p>
        <p>• Hoja principal: <strong>LIV2026</strong> · Encabezados en fila 12 · Columnas: Código SII, Año, Tipo, Marca, Modelo, Versión, Cilindrada, Potencia, Transmisión, Tracción, País, Equipamiento</p>
        <p>• Segunda hoja: <strong>Equipamiento Detallado</strong> · Códigos y descripciones de equipamiento estándar</p>
        <p>• Al subir un nuevo archivo, los datos anteriores se eliminan completamente antes de insertar los nuevos</p>
      </div>
    </div>
  );
}
