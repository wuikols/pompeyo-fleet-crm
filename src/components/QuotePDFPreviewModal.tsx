"use client";

import { useRef, useEffect, useState } from "react";
import Image from "next/image";
import { X, Printer, Download, Mail, Loader2, CheckCircle2, AlertCircle, MessageCircle, MapPin, Sparkles, FileText } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useAuth } from "@/context/AuthContext";
import { QuotePDFDocument } from "./QuotePDF";
import { PDFDocument } from "pdf-lib";

interface QuotePDFPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  quote: {
    id: string;
    client: string;
    date: string;
    amount: string;
    vehicles: number;
    status: string;
    validity: string;
    folio?: string;
    project?: { name?: string };
  };
  calculatedVehicles?: any[];
  calculatedAccessories?: any[];
  conditions?: any;
  onSendEmail?: () => void;
  onPrint?: () => void;
  seller?: any;
  client?: any;
  quoteProjectId?: string;
  autoOpenSend?: boolean;
  autoOpenWhatsApp?: boolean;
  onSendWhatsApp?: () => void;
  onDownloadPDF?: () => void;
}

export function QuotePDFPreviewModal({ 
  isOpen, 
  onClose, 
  quote, 
  calculatedVehicles, 
  calculatedAccessories, 
  conditions, 
  onSendEmail, 
  onPrint, 
  seller, 
  client, 
  quoteProjectId, 
  autoOpenSend = false, 
  autoOpenWhatsApp = false, 
  onSendWhatsApp, 
  onDownloadPDF 
}: QuotePDFPreviewModalProps) {
  const [exportingPDF, setExportingPDF] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [pdfBlobUrl, setPdfBlobUrl] = useState<string | null>(null);
  const [pdfBlob, setPdfBlob] = useState<Blob | null>(null);

  const [whatsappMsg, setWhatsappMsg] = useState("");
  const [userModifiedMsg, setUserModifiedMsg] = useState(false);
  const [showWhatsappModal, setShowWhatsappModal] = useState(false);
  const [whatsappContact, setWhatsappContact] = useState<any>(null);
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [channelSending, setChannelSending] = useState(false);
  const [channelError, setChannelError] = useState<string | null>(null);
  const { user } = useAuth();

  const sellerName     = seller?.name     || user?.name     || "Ejecutivo de Flotas";
  const sellerPosition = seller?.position || user?.position || "Jefe de Flotas B2B";
  const sellerEmail    = seller?.email    || user?.email    || "flotaspro@pompeyo.cl";
  const sellerPhoneDisplay = seller?.phone || user?.phone || "+56 9 8877 6655";
  const sellerPhone    = (seller?.phone || user?.phone || "").replace(/\D/g, "");
  const waText         = encodeURIComponent(`Hola ${sellerName}, tengo dudas con la cotización N° ${quote.id}`);
  const sellerQrUrl    = sellerPhone ? `https://wa.me/${sellerPhone}?text=${waText}` : `mailto:${sellerEmail}`;

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const defaultClientEmail = client?.contacts?.find((c: any) => c.isPrimary)?.email
    || client?.contacts?.[0]?.email
    || client?.email || "";

  // ── Generar PDF Combinado (Cotización + Fichas) ──
  useEffect(() => {
    if (!isOpen) return;
    let isCancelled = false;
    
    const buildMergedPdf = async () => {
      setIsGenerating(true);
      setPdfBlobUrl(null);
      setPdfBlob(null);

      try {
        const { pdf } = await import("@react-pdf/renderer");
        const QRCode  = (await import("qrcode")).default;

        let logoDataUrl: string | undefined;
        try {
          const res  = await fetch("/flotas-logo-1.png");
          const blob = await res.blob();
          logoDataUrl = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload  = () => resolve(reader.result as string);
            reader.onerror = reject;
            reader.readAsDataURL(blob);
          });
        } catch { /* ignore */ }

        let qrDataUrl: string | undefined;
        try {
          qrDataUrl = await QRCode.toDataURL(sellerQrUrl, { width: 130, margin: 1 });
        } catch { /* ignore */ }

        // 1) Cotizaciones de crédito reales agregadas desde "Seguimiento F&I" del cliente,
        // vinculadas a los vehículos de esta cotización.
        let dbFniSims: any[] = [];
        try {
          const vehicleIds = (calculatedVehicles ?? []).map((v: any) => v.id).filter(Boolean);
          if (vehicleIds.length > 0) {
            const res = await fetch(`/api/fni?vehicleIds=${vehicleIds.join(",")}`);
            if (res.ok) dbFniSims = await res.json();
          }
        } catch { /* no bloquear el PDF si falla la consulta */ }

        // 2) Simulación rápida embebida en cada línea de vehículo (calcConfig.fni).
        // Si ya existe una cotización de crédito real (arriba) para ese mismo vehículo,
        // se omite la embebida: es solo el borrador inicial del cotizador y puede haber
        // quedado desactualizada (ej. "Incluye Seguros" marcado después en Seguimiento F&I)
        // — mostrar ambas hacía aparecer dos bloques de "Condiciones del Crédito"
        // contradictorios en el mismo PDF.
        const vehicleIdsWithDbSim = new Set(dbFniSims.map((s: any) => s.quoteVehicleId));
        const embeddedFniSims = (calculatedVehicles ?? [])
          .filter((v: any) => v.calcConfig?.fni && !vehicleIdsWithDbSim.has(v.id))
          .map((v: any) => {
            const precioBruto = (v.precioUnitarioNet || 0) * 1.19;
            return {
              ...v.calcConfig.fni,
              estadoAprobacion: v.calcConfig.fni.estadoAprobacion || "En Evaluación",
              montoSolicitado: v.calcConfig.fni.montoSolicitado || precioBruto,
              montoAFinanciar: Math.max(0, precioBruto - (v.calcConfig.fni.pie || 0)),
              quoteVehicleId: v.id,
              quoteVehicle: {
                marca: v.marca,
                modelo: v.modelo,
                version: v.version,
                anio: v.anio,
                quote: { folio: quote.id, project: { name: quote.project?.name } }
              }
            };
          });

        const fniSims = [...dbFniSims, ...embeddedFniSims];

        const docElement = (
          <QuotePDFDocument
            quote={quote}
            calculatedVehicles={calculatedVehicles}
            calculatedAccessories={calculatedAccessories}
            conditions={conditions}
            sellerName={sellerName}
            sellerPosition={sellerPosition}
            sellerEmail={sellerEmail}
            sellerPhone={sellerPhoneDisplay}
            client={client}
            logoDataUrl={logoDataUrl}
            qrDataUrl={qrDataUrl}
            fniSimulations={fniSims}
          />
        );

        const baseBlob = await Promise.race([
          pdf(docElement).toBlob(),
          new Promise<never>((_, reject) => setTimeout(() => reject(new Error("Timeout generating PDF")), 30_000))
        ]);

        if (isCancelled) return;

        const uniqueVehicles = Array.from(new Set((calculatedVehicles || []).map((v: any) => `${v.marca}|${v.version || v.modelo}`)))
          .map((key: string) => {
            const [brand, model] = key.split("|");
            return { brand, model };
          })
          .filter((v) => v.brand && v.model);

        let finalPdfBytes: Uint8Array;

        if (uniqueVehicles.length > 0) {
          const res = await fetch("/api/fichas-tecnicas/query", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ vehicles: uniqueVehicles })
          });
          
          if (res.ok) {
            const fichas = await res.json();
            if (fichas && fichas.length > 0) {
              const baseDoc = await PDFDocument.load(await baseBlob.arrayBuffer());
              
              for (const ficha of fichas) {
                if (!ficha.fileData) continue;
                try {
                  const fichaDoc = await PDFDocument.load(ficha.fileData);
                  const copiedPages = await baseDoc.copyPages(fichaDoc, fichaDoc.getPageIndices());
                  copiedPages.forEach(page => baseDoc.addPage(page));
                } catch (e) {
                  console.error("Error al incrustar ficha", e);
                }
              }
              finalPdfBytes = await baseDoc.save();
            } else {
              finalPdfBytes = new Uint8Array(await baseBlob.arrayBuffer());
            }
          } else {
            finalPdfBytes = new Uint8Array(await baseBlob.arrayBuffer());
          }
        } else {
          finalPdfBytes = new Uint8Array(await baseBlob.arrayBuffer());
        }

        if (isCancelled) return;

        const finalBlob = new Blob([finalPdfBytes as unknown as BlobPart], { type: "application/pdf" });
        setPdfBlob(finalBlob);
        setPdfBlobUrl(URL.createObjectURL(finalBlob));
      } catch (err) {
        console.error("Error buildMergedPdf:", err);
      } finally {
        if (!isCancelled) setIsGenerating(false);
      }
    };

    buildMergedPdf();

    return () => {
      isCancelled = true;
    };
  }, [isOpen, quote, calculatedVehicles, calculatedAccessories, conditions, client, seller, user]);

  const blobToBase64 = (b: Blob): Promise<string> => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve((reader.result as string).split(",")[1]);
    reader.onerror = reject;
    reader.readAsDataURL(b);
  });

  const handleExportPDF = () => {
    if (!pdfBlobUrl) return;
    const safeClientName = (client?.name || "CLIENTE").replace(/[^a-zA-Z0-9_\s-]/g, "").replace(/\s+/g, "_").toUpperCase();
    const sanitizedFilename = `COTIZACION_${safeClientName}_${quote.id}.pdf`;
    
    const a = document.createElement("a");
    a.href = pdfBlobUrl;
    a.download = sanitizedFilename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    if (onDownloadPDF) {
      onDownloadPDF();
    }
  };

  const handlePrint = () => {
    if (pdfBlobUrl) {
      const printWindow = window.open(pdfBlobUrl, "_blank");
      if (printWindow) {
        printWindow.focus();
        printWindow.print();
        if (onPrint) {
          onPrint();
        }
      }
    }
  };

  // ── Enviar Correo ──
  const [sendingEmail, setSendingEmail] = useState(false);
  const [showSendModal, setShowSendModal] = useState(false);
  const [sendToEmail, setSendToEmail] = useState("");
  const [sendResult, setSendResult] = useState<{ ok?: boolean; error?: string } | null>(null);

  useEffect(() => {
    if (isOpen) {
      setShowSendModal(false);
      setSendToEmail(defaultClientEmail);
      
      // WhatsApp resets
      setShowWhatsappModal(false);
      setChannelSending(false);
      setChannelError(null);
      const primary = client?.contacts?.find((c: any) => c.isPrimary) || client?.contacts?.[0] || null;
      setWhatsappContact(primary);
      setWhatsappMsg("");
      setUserModifiedMsg(false);
    }
  }, [isOpen, defaultClientEmail, client]);

  useEffect(() => {
    if (isOpen && autoOpenSend && pdfBlob) {
       setShowSendModal(true);
    }
  }, [isOpen, autoOpenSend, pdfBlob]);

  useEffect(() => {
    if (isOpen && autoOpenWhatsApp && pdfBlob) {
       setShowWhatsappModal(true);
    }
  }, [isOpen, autoOpenWhatsApp, pdfBlob]);

  const handleSendViaResend = async () => {
    const email = sendToEmail.trim();
    if (!email || !pdfBlob) return;
    setSendingEmail(true);
    setSendResult(null);
    try {
      const pdfBase64 = await blobToBase64(pdfBlob);
      const res = await fetch("/api/quotes/send-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          to: email,
          toName: client?.contacts?.find((c: any) => c.isPrimary)?.name || client?.name || "",
          projectName: quote.id,
          vehicleCount: quote.vehicles,
          totalBruto: typeof quote.amount === "string" ? parseFloat(quote.amount.replace(/[^0-9]/g, "")) : parseFloat(String(quote.amount)),
          clientName: client?.name || quote.client,
          clientId: client?.id,
          quoteProjectId: quoteProjectId || (quote as any).projectId,
          sellerName: sellerName,
          sellerEmail: sellerEmail,
          sellerPhone: sellerPhoneDisplay,
          sellerPosition: sellerPosition,
          sellerBranchAddress: (seller as any)?.branchAddress || (user as any)?.branchAddress || "",
          pdfBase64,
          pdfFilename: `Cotizacion_${quote.id.replace(/[^a-zA-Z0-9_-]/g, "_")}.pdf`,
          calculatedVehicles: calculatedVehicles || [],
          calculatedAccessories: calculatedAccessories || [],
          conditions: conditions || {},
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setSendResult({ ok: true });
        if (onSendEmail) onSendEmail();
      } else {
        setSendResult({ error: data.error || "Error al enviar." });
      }
    } catch { setSendResult({ error: "Error de red." }); }
    setSendingEmail(false);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 flex flex-col bg-slate-900/90 backdrop-blur-sm sm:p-4" style={{ zIndex: 9999 }}>
      
      {/* ── HEADER DE ACCIONES ── */}
      <div className="bg-white border-b border-slate-200 p-4 sm:rounded-t-2xl shadow-sm shrink-0 relative">
        <button onClick={onClose} className="absolute top-4 right-4 sm:hidden p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors z-10">
          <X className="w-5 h-5" />
        </button>
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4 pr-10 sm:pr-0 w-full sm:w-auto">
            <div className="w-10 h-10 rounded-xl bg-corporate-blue/10 flex items-center justify-center shrink-0">
              <FileText className="w-5 h-5 text-corporate-blue" />
            </div>
            <div className="min-w-0">
              <h2 className="font-bold text-slate-800 text-lg leading-tight truncate">Cotización {quote.id}</h2>
              <p className="text-sm text-slate-500 truncate">{quote.client}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto mt-2 sm:mt-0">
            <button onClick={() => setShowSendModal(true)} disabled={!pdfBlob} className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-medium transition-colors text-sm disabled:opacity-50">
              <Mail className="w-4 h-4" /> <span className="hidden sm:inline">Correo</span>
            </button>
            <button onClick={() => setShowWhatsappModal(true)} disabled={!pdfBlob} className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2 bg-[#25D366]/10 hover:bg-[#25D366]/20 text-[#128C7E] rounded-lg font-medium transition-colors text-sm disabled:opacity-50">
              <MessageCircle className="w-4 h-4" /> <span className="hidden sm:inline">WhatsApp</span>
            </button>
            <button onClick={handlePrint} disabled={!pdfBlob} className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-medium transition-colors text-sm disabled:opacity-50">
              <Printer className="w-4 h-4" /> <span className="hidden sm:inline">Imprimir</span>
            </button>
            <button onClick={handleExportPDF} disabled={!pdfBlob} className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2 bg-corporate-blue hover:bg-corporate-blueDark text-white rounded-lg font-bold transition-colors text-sm shadow-sm disabled:opacity-50">
              {exportingPDF ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
              <span className="hidden sm:inline">PDF</span>
            </button>
            <div className="w-px h-8 bg-slate-200 mx-2 hidden sm:block"></div>
            <button onClick={onClose} className="hidden sm:block p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>

      {/* ── CUERPO (PREVIEW DEL PDF) ── */}
      <div className="flex-1 overflow-hidden bg-slate-100 sm:rounded-b-2xl relative">
        {isGenerating ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-500">
            <Loader2 className="w-10 h-10 animate-spin text-corporate-blue mb-4" />
            <p className="font-medium text-slate-700">Generando documento...</p>
            <p className="text-xs text-slate-400 mt-2">Adjuntando fichas técnicas si corresponde</p>
          </div>
        ) : pdfBlobUrl ? (
          <iframe 
            src={`${pdfBlobUrl}#toolbar=0&navpanes=0&scrollbar=1`}
            className="w-full h-full border-0"
            title="Vista previa PDF"
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center text-red-500">
            <p>Error al generar la previsualización.</p>
          </div>
        )}
      </div>

      {/* ── Modal Enviar Correo ── */}
      {showSendModal && (
        <div className="fixed inset-0 z-[170] flex items-center justify-center p-4 bg-black/60" onClick={() => { if (!sendingEmail) setShowSendModal(false); }}>
          <div className="w-full max-w-md rounded-2xl shadow-2xl bg-slate-900 border border-slate-700" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between p-5 border-b border-slate-700">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-corporate-blue/20 flex items-center justify-center">
                  <Mail className="w-4 h-4 text-corporate-blueLight" />
                </div>
                <div>
                  <p className="font-bold text-white text-sm">Enviar Cotización por Correo</p>
                  <p className="text-xs text-slate-400">Folio: {quote.id}</p>
                </div>
              </div>
              {!sendingEmail && <button onClick={() => setShowSendModal(false)} className="p-2 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-colors"><X className="w-4 h-4" /></button>}
            </div>
            <div className="p-5 space-y-4">
              {sendResult?.ok ? (
                <div className="flex flex-col items-center py-6 gap-3 text-center">
                  <CheckCircle2 className="w-12 h-12 text-green-400" />
                  <p className="font-bold text-white">¡Correo enviado!</p>
                  <p className="text-sm text-slate-400">La cotización fue enviada a <strong className="text-white">{sendToEmail}</strong></p>
                  <button onClick={() => { setShowSendModal(false); setSendResult(null); }} className="mt-2 px-6 py-2 rounded-lg bg-corporate-blue text-white font-bold text-sm">Cerrar</button>
                </div>
              ) : (
                <>
                  <div>
                    <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1.5">Correo del cliente *</label>
                    <input
                      type="email"
                      placeholder="correo@empresa.cl"
                      value={sendToEmail}
                      onChange={e => setSendToEmail(e.target.value)}
                      className="w-full bg-slate-800 border border-slate-600 rounded-lg px-3 py-2.5 text-sm text-white placeholder:text-slate-500 focus:ring-2 focus:ring-corporate-blue outline-none"
                      disabled={sendingEmail}
                    />
                    {defaultClientEmail && sendToEmail === defaultClientEmail && (
                      <p className="mt-1 text-[11px] text-slate-500">Contacto principal del cliente</p>
                    )}
                  </div>
                  {sendResult?.error && (
                    <div className="flex items-center gap-2 text-xs text-red-400 p-3 rounded-lg bg-red-500/10 border border-red-500/20">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />{sendResult.error}
                    </div>
                  )}
                  <div className="flex gap-3 pt-1">
                    <button
                      onClick={handleSendViaResend}
                      disabled={sendingEmail || !sendToEmail.trim()}
                      className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg bg-corporate-blue hover:bg-corporate-blueDark text-white font-bold text-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {sendingEmail ? <Loader2 className="w-4 h-4 animate-spin" /> : <Mail className="w-4 h-4" />}
                      {sendingEmail ? "Enviando..." : "Enviar Correo"}
                    </button>
                    <button onClick={() => setShowSendModal(false)} disabled={sendingEmail} className="px-4 py-2.5 rounded-lg text-sm font-medium bg-slate-800 text-slate-400 border border-slate-700 hover:bg-slate-700 hover:text-white transition-colors disabled:opacity-50">
                      Cancelar
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── Modal Enviar por WhatsApp ── */}
      {showWhatsappModal && (
        <div className="fixed inset-0 z-[170] flex items-center justify-center p-4 bg-black/60" onClick={() => { if (!channelSending) setShowWhatsappModal(false); }}>
          <div className="w-full max-w-md rounded-2xl shadow-2xl bg-white border border-slate-200" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between p-5 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-[#25D366]/20 flex items-center justify-center">
                  <MessageCircle className="w-4 h-4 text-[#128C7E]" />
                </div>
                <div>
                  <p className="font-bold text-slate-800 text-sm">Enviar por WhatsApp</p>
                  <p className="text-xs text-slate-500">Folio: {quote.id}</p>
                </div>
              </div>
              {!channelSending && <button onClick={() => setShowWhatsappModal(false)} className="p-2 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors"><X className="w-4 h-4" /></button>}
            </div>
            <div className="p-5 space-y-4">
              {(() => {
                const contacts = client?.contacts || [];
                const selectedContact = whatsappContact;
                const phone = (selectedContact?.phone || "").replace(/\D/g, "");
                const fmtCLP = (n: number) => new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", minimumFractionDigits: 0 }).format(n);
                
                const vehicleLines = (calculatedVehicles || []).map((v: any) => {
                  const unitNet = v.valorUniNeto || Math.max(0, (v.precioLista || 0) - (v.descuentoTotal$ || 0) - (v.bonoFinanciamiento || 0));
                  const listaNet = v.precioLista || 0;
                  const marca  = v.marca || "";
                  const modelo = v.modelo || v.tipoVehiculo || "";
                  return `* ${v.cantidad}x *${marca}* _${modelo}_ | Lista: ${fmtCLP(listaNet)} | Precio Final: *${fmtCLP(unitNet)}* + IVA`;
                }).join("\n");
                
                const contactName = selectedContact?.name ? `*${selectedContact.name}*` : "";
                const defaultMsg = [
                  `Hola ${contactName}, te comparto la cotización de flota de Pompeyo Carrasco SpA.`,
                  "",
                  `*Cotización N°*: ${quote.id}`,
                  `*Vehículos cotizados*:`,
                  vehicleLines,
                  "",
                  `¡Quedamos atentos a tus consultas!`,
                ].join("\n");
                
                const currentMsg = userModifiedMsg ? whatsappMsg : defaultMsg;

                const handleEnhanceWithAI = async () => {
                  setIsAiLoading(true);
                  setChannelError(null);
                  try {
                    const res = await fetch("/api/ai/enhance-whatsapp", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        originalMsg: currentMsg,
                        contactName: selectedContact?.name || "",
                        sellerName: sellerName,
                        quoteDetails: {
                          id: quote.id,
                          amount: quote.amount,
                          vehicles: quote.vehicles
                        }
                      })
                    });
                    const data = await res.json();
                    if (!res.ok) throw new Error(data.error || "Error al mejorar el mensaje");
                    setWhatsappMsg(data.enhancedMsg);
                    setUserModifiedMsg(true);
                  } catch (error: any) {
                    setChannelError(error.message);
                  } finally {
                    setIsAiLoading(false);
                  }
                };

                return (
                  <div className="space-y-4">
                    {contacts.length > 1 && (
                      <div>
                        <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">Contacto</label>
                        <div className="flex flex-col gap-1.5 max-h-[120px] overflow-y-auto pr-1">
                          {contacts.map((c: any, i: number) => (
                            <button
                              key={i}
                              onClick={() => setWhatsappContact(c)}
                              className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-sm text-left transition-all ${
                                whatsappContact === c
                                  ? "border-green-500 bg-green-50 text-green-800"
                                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                              }`}
                            >
                              <span className="font-semibold">{c.name || "Sin nombre"}</span>
                              {c.phone && <span className="text-xs text-slate-500">{c.phone}</span>}
                              {c.isPrimary && <span className="ml-auto text-[10px] text-green-700 font-bold bg-green-100 px-1.5 py-0.5 rounded">PRINCIPAL</span>}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                    <div className="relative group">
                      <textarea
                        className="w-full bg-slate-50 rounded-lg p-3 text-xs text-slate-800 border border-slate-200 font-mono leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#25D366] focus:border-[#25D366] transition-all resize-y min-h-[200px]"
                        value={currentMsg}
                        onChange={(e) => {
                          setWhatsappMsg(e.target.value);
                          setUserModifiedMsg(true);
                        }}
                      />
                      <button
                        onClick={handleEnhanceWithAI}
                        disabled={isAiLoading || channelSending}
                        className="absolute top-2 right-2 p-1.5 bg-white border border-slate-200 rounded-md text-amber-500 hover:text-amber-600 shadow-sm hover:bg-slate-50 transition-all disabled:opacity-50 disabled:cursor-not-allowed group-hover:opacity-100 opacity-70"
                        title="Mejorar texto con IA"
                      >
                        {isAiLoading ? <Loader2 className="w-4 h-4 animate-spin text-slate-400" /> : <Sparkles className="w-4 h-4" />}
                      </button>
                    </div>
                    {!phone && (
                      <p className="text-xs text-amber-600">Este contacto no tiene teléfono registrado.</p>
                    )}
                    {channelError && (
                      <div className="flex items-center gap-2 text-xs text-red-600 p-3 rounded-lg bg-red-50 border border-red-200">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" /> {channelError}
                      </div>
                    )}
                    <div className="flex gap-3 pt-1">
                      <button
                        onClick={async () => {
                          if (!phone) { setChannelError("El contacto no tiene teléfono registrado."); return; }
                          setChannelSending(true);
                          setChannelError(null);
                          
                          const encodeWaText = (t: string) => [...t].map(c => (c.codePointAt(0)! > 127 ? c : encodeURIComponent(c))).join("");
                          window.open(`https://wa.me/${phone}?text=${encodeWaText(currentMsg)}`, "_blank");
                          
                          setChannelSending(false);
                          setShowWhatsappModal(false);
                          // We trigger the hook from parent
                          if (onSendWhatsApp) onSendWhatsApp();
                        }}
                        disabled={channelSending || !phone}
                        className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#25D366] hover:bg-[#128C7E] text-white font-bold text-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {channelSending ? <Loader2 className="w-4 h-4 animate-spin" /> : <MessageCircle className="w-4 h-4" />}
                        {channelSending ? "Procesando..." : "Enviar por WhatsApp"}
                      </button>
                      <button onClick={() => setShowWhatsappModal(false)} disabled={channelSending} className="px-4 py-2.5 rounded-lg text-sm font-medium bg-white text-slate-600 border border-slate-300 hover:bg-slate-50 transition-colors disabled:opacity-50">
                        Cerrar
                      </button>
                    </div>
                    <p className="text-[11px] text-slate-500 text-center">Para entregar el PDF al cliente, usa descargar o imprimir.</p>
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
