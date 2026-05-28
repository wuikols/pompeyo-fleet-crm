"use client";

import React, { useState } from "react";
import { X, Send, CheckCircle2, AlertCircle, Loader2 } from "lucide-react";

interface EmailPreviewProps {
  isOpen: boolean;
  onClose: () => void;
  onSave?: () => void;
  client: any;
  seller: any;
  project: any;
  totalBruto: number;
  vehicleCount: number;
  clientId?: string;
  quoteProjectId?: string;
}

export default function EmailPreview({
  isOpen, onClose, client, seller, project, totalBruto, vehicleCount, clientId, quoteProjectId,
}: EmailPreviewProps) {
  const [recipientEmail, setRecipientEmail] = useState("");
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<{ ok?: boolean; error?: string } | null>(null);

  if (!isOpen) return null;

  const fmt = (v: number) =>
    new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP" }).format(v);
  const today = new Date().toLocaleDateString("es-CL", { day: "2-digit", month: "long", year: "numeric" });

  const primaryContact = client?.contacts?.find((c: any) => c.isPrimary) || client?.contacts?.[0];
  const toName = primaryContact?.name || client?.name || "";
  const defaultEmail = primaryContact?.email || "";

  const sellerName = seller?.name || "";
  const sellerEmail = seller?.email || "";
  const sellerPhone = seller?.phone || "";
  const sellerPosition = (seller as any)?.position || "";
  const sellerBranchAddress = (seller as any)?.branchAddress || "";

  const handleSend = async () => {
    const email = recipientEmail.trim() || defaultEmail;
    if (!email) return;
    setSending(true);
    setResult(null);
    try {
      const res = await fetch("/api/quotes/send-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          to: email,
          toName,
          projectName: project?.name,
          vehicleCount,
          totalBruto,
          clientName: client?.name,
          clientId: clientId || client?.id,
          quoteProjectId: quoteProjectId || project?.id,
          sellerName,
          sellerEmail,
          sellerPhone,
          sellerPosition,
          sellerBranchAddress,
        }),
      });
      const data = await res.json();
      if (res.ok) setResult({ ok: true });
      else setResult({ error: data.error || "Error al enviar." });
    } catch { setResult({ error: "Error de red." }); }
    setSending(false);
  };

  return (
    <div
      className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-[100] flex items-center justify-center p-4 print:hidden animate-in fade-in duration-300"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        className="bg-dark-surface border border-dark-border rounded-2xl w-full max-w-2xl max-h-[92vh] overflow-y-auto shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-dark-border shrink-0" style={{ background: "var(--card-bg)" }}>
          <h2 className="text-base font-semibold" style={{ color: "var(--heading-text)" }}>Vista Previa del Correo al Cliente</h2>
          <button onClick={onClose} className="p-2 rounded-xl hover:bg-slate-800 transition-colors" style={{ color: "var(--muted-text)" }}>
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Email preview — same layout as what gets sent */}
        <div className="p-5 overflow-y-auto">
          <div style={{ fontFamily: "Arial, sans-serif", backgroundColor: "#f4f7fc", borderRadius: "12px", overflow: "hidden", border: "1px solid #e2e8f0" }}>

            {/* Header azul con logo */}
            <div style={{ backgroundColor: "#004de6", padding: "28px 40px", textAlign: "center" as const }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/actualizar-color-azul-a-blanco.png" alt="Pompeyo Carrasco Empresas y Flotas" style={{ height: "52px", display: "block", margin: "0 auto" }} />
            </div>

            {/* Body */}
            <div style={{ padding: "40px", backgroundColor: "#ffffff" }}>
              <h1 style={{ color: "#004de6", fontSize: "22px", fontWeight: "bold", margin: "0 0 6px" }}>
                Cotización — {project?.name || "Proyecto de Flota"}
              </h1>
              <p style={{ color: "#64748b", fontSize: "13px", margin: "0 0 28px" }}>{today}</p>

              <p style={{ color: "#1e293b", fontSize: "14px", lineHeight: "1.7", margin: "0 0 16px" }}>
                Estimado/a <strong>{toName || "Cliente"}</strong>,
              </p>
              <p style={{ color: "#1e293b", fontSize: "14px", lineHeight: "1.7", margin: "0 0 28px" }}>
                Le hacemos llegar la cotización correspondiente al proyecto{" "}
                <strong>&quot;{project?.name || "Flota"}&quot;</strong> según lo conversado con nuestro ejecutivo.
              </p>

              {/* Summary box */}
              <div style={{ backgroundColor: "#f0f4ff", border: "1px solid #dbeafe", borderRadius: "10px", padding: "20px", margin: "0 0 28px" }}>
                <table style={{ width: "100%", fontSize: "14px", color: "#1e293b", borderCollapse: "collapse" }}>
                  <tbody>
                    <tr>
                      <td style={{ padding: "6px 0", fontWeight: "bold", color: "#64748b" }}>Proyecto</td>
                      <td style={{ padding: "6px 0", textAlign: "right" as const }}>{project?.name || "—"}</td>
                    </tr>
                    <tr>
                      <td style={{ padding: "6px 0", fontWeight: "bold", color: "#64748b" }}>Vehículos</td>
                      <td style={{ padding: "6px 0", textAlign: "right" as const }}>{vehicleCount} unidades</td>
                    </tr>
                    <tr style={{ borderTop: "1px solid #dbeafe" }}>
                      <td style={{ padding: "12px 0 6px", fontWeight: "bold", color: "#004de6", fontSize: "16px" }}>Total</td>
                      <td style={{ padding: "12px 0 6px", textAlign: "right" as const, fontWeight: "bold", color: "#004de6", fontSize: "16px" }}>{fmt(totalBruto)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <p style={{ color: "#1e293b", fontSize: "14px", lineHeight: "1.7", margin: "0 0 28px" }}>
                Puede revisar el detalle completo y descargar la cotización en PDF desde el siguiente enlace:
              </p>

              {/* CTA */}
              <div style={{ textAlign: "center" as const, margin: "0 0 28px" }}>
                <div style={{ display: "inline-block", backgroundColor: "#ff5c00", color: "#ffffff", padding: "14px 36px", borderRadius: "8px", fontWeight: "bold", fontSize: "14px" }}>
                  ⬇ Descargar / Ver Cotización PDF
                </div>
              </div>

              <p style={{ color: "#64748b", fontSize: "13px", lineHeight: "1.6", margin: "0" }}>
                Quedamos atentos a cualquier consulta o modificación que requiera.
              </p>
            </div>

            {/* Footer firma — fondo oscuro */}
            <div style={{ backgroundColor: "#0f172a", padding: "28px 40px" }}>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <tbody>
                  <tr>
                    <td style={{ verticalAlign: "top" }}>
                      <p style={{ margin: "0 0 4px", color: "#ffffff", fontWeight: "bold", fontSize: "14px" }}>{sellerName || "Ejecutivo Comercial"}</p>
                      {sellerPosition && <p style={{ margin: "0 0 4px", color: "#94a3b8", fontSize: "12px" }}>{sellerPosition}</p>}
                      {sellerBranchAddress && <p style={{ margin: "0 0 4px", color: "#94a3b8", fontSize: "12px" }}>📍 {sellerBranchAddress}</p>}
                      {sellerPhone && <p style={{ margin: "0 0 4px", color: "#94a3b8", fontSize: "12px" }}>📱 {sellerPhone}</p>}
                      {sellerEmail && <p style={{ margin: "0", color: "#94a3b8", fontSize: "12px" }}>✉️ {sellerEmail}</p>}
                    </td>
                    <td style={{ verticalAlign: "middle", textAlign: "right" as const, width: "160px" }}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src="/actualizar-color-azul-a-blanco.png" alt="Pompeyo" style={{ height: "36px", opacity: 0.85 }} />
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

          </div>
        </div>

        {/* Send controls */}
        <div className="p-5 border-t border-dark-border shrink-0" style={{ background: "var(--card-bg)" }}>
          {result?.ok ? (
            <div className="flex items-center gap-3 p-4 rounded-xl bg-green-500/10 border border-green-500/20">
              <CheckCircle2 className="w-5 h-5 text-green-400 shrink-0" />
              <div>
                <p className="font-bold text-green-400 text-sm">¡Correo enviado exitosamente!</p>
                <p className="text-xs text-slate-400 mt-0.5">Se envió a <strong className="text-white">{recipientEmail || defaultEmail}</strong></p>
              </div>
              <button onClick={onClose} className="ml-auto px-4 py-1.5 rounded-lg bg-green-500/20 text-green-400 text-sm font-bold hover:bg-green-500/30 transition-colors">Cerrar</button>
            </div>
          ) : (
            <>
              <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Correo del destinatario</p>
              <div className="flex gap-3">
                <input
                  type="email"
                  placeholder={defaultEmail || "correo@empresa.cl"}
                  value={recipientEmail}
                  onChange={e => setRecipientEmail(e.target.value)}
                  className="flex-1 bg-slate-900/50 border border-dark-border rounded-lg px-3 py-2.5 text-sm text-white placeholder:text-slate-500 focus:ring-2 focus:ring-corporate-blue outline-none"
                />
                <button
                  onClick={handleSend}
                  disabled={sending || (!recipientEmail.trim() && !defaultEmail)}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-corporate-blue hover:bg-corporate-blueDark text-white font-bold text-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                  {sending ? "Enviando..." : "Enviar Correo"}
                </button>
                <button onClick={onClose} className="px-4 py-2.5 rounded-lg text-sm font-medium transition-colors" style={{ background: "var(--table-row-hover)", color: "var(--muted-text)", border: "1px solid var(--card-border)" }}>
                  Cancelar
                </button>
              </div>
              {result?.error && (
                <div className="mt-3 flex items-center gap-2 text-xs text-red-400 p-3 rounded-lg bg-red-500/10 border border-red-500/20">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />{result.error}
                </div>
              )}
              {defaultEmail && !recipientEmail && (
                <p className="mt-2 text-[11px] text-slate-500">Se enviará al contacto principal: <span className="text-slate-400">{defaultEmail}</span></p>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
