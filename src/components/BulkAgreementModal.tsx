"use client";

import { useState, useEffect } from "react";
import { X, Briefcase, AlertCircle } from "lucide-react";

interface BulkAgreementModalProps {
  isOpen: boolean;
  onClose: () => void;
  clientIds: string[];
  onSuccess: () => void;
}

export default function BulkAgreementModal({
  isOpen,
  onClose,
  clientIds,
  onSuccess,
}: BulkAgreementModalProps) {
  const [agreements, setAgreements] = useState<any[]>([]);
  const [selectedAgreementIds, setSelectedAgreementIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isOpen) return;

    setLoading(true);
    setError("");
    setSelectedAgreementIds([]);

    fetch("/api/agreements")
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        setAgreements(Array.isArray(data) ? data.filter((a) => a.status === "Activo") : []);
      })
      .catch((err) => {
        console.error("Error al cargar convenios:", err);
        setError("Error al cargar convenios.");
      })
      .finally(() => setLoading(false));
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError("");

    try {
      const res = await fetch("/api/clients/bulk-agreements", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ids: clientIds,
          agreementIds: selectedAgreementIds,
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Ocurrió un error al guardar los convenios.");
      }

      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message || "Error al conectar con el servidor.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200"
        onClick={onClose}
      />

      {/* Modal */}
      <div
        className="relative w-full max-w-md rounded-2xl p-6 shadow-2xl animate-in zoom-in-95 duration-200"
        style={{ background: "var(--dropdown-bg)", border: "1px solid var(--card-border)" }}
      >
        <div className="flex items-start justify-between mb-4">
          <h3 className="text-lg font-semibold flex items-center gap-2" style={{ color: "var(--heading-text)" }}>
            <Briefcase className="w-5 h-5 text-corporate-blue" />
            Asignar Origen en Lote
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="transition-colors cursor-pointer"
            style={{ color: "var(--muted-text)" }}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-xs mb-4" style={{ color: "var(--muted-text)" }}>
          Se actualizarán los convenios comerciales de los <strong>{clientIds.length}</strong> clientes seleccionados. Los convenios marcados reemplazarán por completo la configuración actual de estos clientes.
        </p>

        {error && (
          <div className="mb-4 flex items-center gap-2 px-3 py-2 rounded-lg bg-red-500/10 text-red-400 text-xs">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {loading ? (
            <div className="py-8 text-center text-xs flex items-center justify-center gap-2" style={{ color: "var(--muted-text)" }}>
              <span className="inline-block w-4 h-4 border-2 border-corporate-blue border-t-transparent rounded-full animate-spin" />
              Cargando convenios...
            </div>
          ) : (
            <div
              className="border rounded-lg p-3 max-h-[220px] overflow-y-auto custom-scrollbar space-y-2.5"
              style={{ background: "var(--input-bg)", borderColor: "var(--input-border)" }}
            >
              {agreements.length === 0 ? (
                <p className="text-xs italic text-center py-4" style={{ color: "var(--muted-text)" }}>
                  No hay convenios comerciales activos
                </p>
              ) : (
                agreements.map((agg) => {
                  const isChecked = selectedAgreementIds.includes(agg.id);
                  return (
                    <label
                      key={agg.id}
                      className="flex items-start gap-2.5 text-sm cursor-pointer select-none transition-colors"
                      style={{ color: "var(--card-text)" }}
                      onMouseEnter={(e) => { e.currentTarget.style.color = "var(--heading-text)"; }}
                      onMouseLeave={(e) => { e.currentTarget.style.color = "var(--card-text)"; }}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedAgreementIds([...selectedAgreementIds, agg.id]);
                          } else {
                            setSelectedAgreementIds(selectedAgreementIds.filter((id) => id !== agg.id));
                          }
                        }}
                        className="mt-1 w-3.5 h-3.5 accent-corporate-blue cursor-pointer"
                      />
                      <div>
                        <span className="font-semibold">{agg.name}</span>
                        {agg.code && (
                          <span className="text-xs font-mono ml-1.5" style={{ color: "var(--muted-text)" }}>
                            ({agg.code})
                          </span>
                        )}
                      </div>
                    </label>
                  );
                })
              )}
            </div>
          )}

          <div className="flex justify-end gap-3 pt-3" style={{ borderTop: "1px solid var(--card-border)" }}>
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 text-sm font-medium rounded-lg border border-dark-border bg-transparent text-slate-500 hover:bg-slate-800/10 hover:text-slate-700 transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving || loading}
              className="px-5 py-2 text-sm font-medium text-white bg-corporate-blue hover:bg-corporate-blueDark disabled:opacity-50 rounded-lg transition-all cursor-pointer"
            >
              {saving ? "Asignando..." : "Asignar Origen"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
