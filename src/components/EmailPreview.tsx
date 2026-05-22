"use client";

import React, { useEffect } from "react";
import { X, Send, Save } from "lucide-react";

interface EmailPreviewProps {
  isOpen: boolean;
  onClose: () => void;
  onSave?: () => void;
  client: any;
  seller: any;
  project: any;
  totalBruto: number;
  vehicleCount: number;
}

export default function EmailPreview({ isOpen, onClose, onSave, client, seller, project, totalBruto, vehicleCount }: EmailPreviewProps) {

  if (!isOpen) return null;

  const fmt = (v: number) => new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP" }).format(v);
  const today = new Date().toLocaleDateString("es-CL", { day: "2-digit", month: "long", year: "numeric" });

  const subject = encodeURIComponent(`Cotización ${project?.name || "Flota"} — Pompeyo Carrasco Empresas y Flotas`);
  const bodyText = encodeURIComponent(
    `Estimado/a ${client?.contacts?.[0]?.name || client?.name},\n\n` +
    `Le adjuntamos la cotización correspondiente al proyecto "${project?.name || "Flota"}" por un total de ${fmt(totalBruto)} (${vehicleCount} vehículos).\n\n` +
    `Quedamos atentos a sus consultas.\n\n` +
    `Saludos cordiales,\n${seller?.name || "Equipo Comercial"}\n${seller?.phone || ""}\nPompeyo Carrasco Empresas y Flotas`
  );
  const mailto = `mailto:${client?.contacts?.[0]?.email || ""}?subject=${subject}&body=${bodyText}`;

  return (
    <div 
      className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-[100] flex items-center justify-center p-4 print:hidden animate-in fade-in duration-300"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div 
        className="bg-dark-surface border border-dark-border rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal header */}
        <div className="flex items-center justify-between p-6 border-b border-dark-border" style={{ background: "var(--card-bg)" }}>
          <h2 className="text-base font-semibold" style={{ color: "var(--heading-text)" }}>Vista Previa del Correo al Cliente</h2>
          <button
            onClick={onClose}
            className="relative h-9 w-9 flex items-center justify-center rounded-xl transition-all duration-300 group shadow-md shrink-0 cursor-pointer"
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
            title="Cerrar"
          >
            <X className="w-5 h-5 transition-transform duration-300 group-hover:rotate-90 group-hover:scale-110" />
          </button>
        </div>

        {/* Email Preview */}
        <div className="p-6 overflow-y-auto">
          <div style={{ fontFamily: "Arial, sans-serif", backgroundColor: "#f4f7fc", borderRadius: "12px", overflow: "hidden", border: "1px solid #e2e8f0" }}>
            {/* Email Header */}
            <div style={{ backgroundColor: "#004de6", padding: "24px 32px", textAlign: "center" as const }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/actualizar-color-azul-a-blanco.png" alt="Pompeyo Carrasco" style={{ height: "48px", margin: "0 auto", display: "block" }} />
            </div>

            {/* Email Body */}
            <div style={{ padding: "32px", backgroundColor: "#ffffff" }}>
              <h1 style={{ color: "#004de6", fontSize: "22px", fontWeight: "bold", margin: "0 0 8px" }}>
                Cotización — {project?.name || "Proyecto de Flota"}
              </h1>
              <p style={{ color: "#64748b", fontSize: "13px", margin: "0 0 24px" }}>{today}</p>

              <p style={{ color: "#1e293b", fontSize: "14px", lineHeight: "1.7", margin: "0 0 20px" }}>
                Estimado/a <strong>{client?.contacts?.[0]?.name || client?.name}</strong>,
              </p>
              <p style={{ color: "#1e293b", fontSize: "14px", lineHeight: "1.7", margin: "0 0 20px" }}>
                Le hacemos llegar la cotización correspondiente al proyecto <strong>&quot;{project?.name || "Flota"}&quot;</strong> según lo conversado con nuestro ejecutivo.
              </p>

              {/* Summary Box */}
              <div style={{ backgroundColor: "#f0f4ff", border: "1px solid #dbeafe", borderRadius: "10px", padding: "20px", margin: "0 0 24px" }}>
                <table style={{ width: "100%", fontSize: "14px", color: "#1e293b" }}>
                  <tbody>
                    <tr>
                      <td style={{ padding: "6px 0", fontWeight: "bold", color: "#64748b" }}>Proyecto</td>
                      <td style={{ padding: "6px 0", textAlign: "right" as const }}>{project?.name}</td>
                    </tr>
                    <tr>
                      <td style={{ padding: "6px 0", fontWeight: "bold", color: "#64748b" }}>Vehículos</td>
                      <td style={{ padding: "6px 0", textAlign: "right" as const }}>{vehicleCount} unidades</td>
                    </tr>
                    <tr style={{ borderTop: "1px solid #dbeafe" }}>
                      <td style={{ padding: "10px 0 6px", fontWeight: "bold", color: "#004de6", fontSize: "16px" }}>Total</td>
                      <td style={{ padding: "10px 0 6px", textAlign: "right" as const, fontWeight: "bold", color: "#004de6", fontSize: "16px" }}>{fmt(totalBruto)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <p style={{ color: "#1e293b", fontSize: "14px", lineHeight: "1.7", margin: "0 0 24px" }}>
                Adjunto encontrará el documento PDF con el detalle completo. Quedamos atentos a cualquier consulta.
              </p>

              {/* CTA Button */}
              <div style={{ textAlign: "center" as const, margin: "0 0 24px" }}>
                <div style={{ display: "inline-block", backgroundColor: "#ff5c00", color: "#ffffff", padding: "14px 32px", borderRadius: "8px", fontWeight: "bold", fontSize: "14px", textDecoration: "none" }}>
                  📄 Ver Cotización Adjunta
                </div>
              </div>

              {/* Attachment section */}
              <div style={{ borderTop: "1px solid #e2e8f0", padding: "16px 0 0", marginTop: "24px" }}>
                <p style={{ color: "#64748b", fontSize: "12px", fontWeight: "bold", margin: "0 0 8px", textTransform: "uppercase", letterSpacing: "0.05em", textAlign: "left" }}>Archivos Adjuntos (1)</p>
                <div style={{ display: "inline-flex", alignItems: "center", gap: "10px", backgroundColor: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: "8px", padding: "10px 14px", width: "100%", boxSizing: "border-box" }}>
                  <span style={{ fontSize: "18px" }}>📎</span>
                  <div style={{ textAlign: "left" }}>
                    <p style={{ color: "#0f172a", fontSize: "13px", fontWeight: "bold", margin: 0 }}>
                      cotizacion_{project?.name?.toLowerCase().replace(/[^a-z0-9]+/g, "_") || "flota"}.pdf
                    </p>
                    <p style={{ color: "#64748b", fontSize: "11px", margin: 0 }}>142 KB • Documento PDF Adjunto</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Email Footer */}
            <div style={{ backgroundColor: "#0f172a", padding: "24px 32px", color: "#94a3b8", fontSize: "12px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap" as const, gap: "12px" }}>
                <div>
                  <p style={{ margin: "0 0 4px", color: "#ffffff", fontWeight: "bold", fontSize: "13px" }}>{seller?.name}</p>
                  <p style={{ margin: "0 0 2px" }}>{seller?.email}</p>
                  <p style={{ margin: "0" }}>{seller?.phone}</p>
                </div>
                <div style={{ textAlign: "right" as const }}>
                  <p style={{ margin: "0 0 4px", color: "#ffffff", fontWeight: "bold", fontSize: "13px" }}>Pompeyo Carrasco</p>
                  <p style={{ margin: "0" }}>Empresas y Flotas</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Action buttons */}
        <div className="flex items-center justify-end gap-3 p-6 border-t border-dark-border" style={{ background: "var(--card-bg)" }}>
          <button
            onClick={onClose}
            className="px-5 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer"
            style={{ background: "var(--table-header-bg)", color: "var(--muted-text)", border: "1px solid var(--card-border)" }}
            onMouseEnter={(e) => { e.currentTarget.style.background = "var(--table-row-hover)"; e.currentTarget.style.color = "var(--foreground)"; }}
            onMouseLeave={(e) => { e.currentTarget.style.background = "var(--table-header-bg)"; e.currentTarget.style.color = "var(--muted-text)"; }}
          >
            Cerrar
          </button>
          {onSave && (
            <button
              type="button"
              onClick={onSave}
              className="px-5 py-2.5 bg-green-500/10 hover:bg-green-500/20 text-green-400 rounded-lg text-sm font-bold transition-colors flex items-center gap-2 cursor-pointer border border-green-500/30 hover:border-green-500/50"
            >
              <Save className="w-4 h-4" />
              Guardar
            </button>
          )}
          <a
            href={mailto}
            className="px-5 py-2.5 bg-corporate-blue hover:bg-corporate-blueDark text-white rounded-lg text-sm font-bold transition-colors flex items-center gap-2 cursor-pointer"
          >
            <Send className="w-4 h-4" />
            Enviar Correo
          </a>
        </div>
      </div>
    </div>
  );
}
