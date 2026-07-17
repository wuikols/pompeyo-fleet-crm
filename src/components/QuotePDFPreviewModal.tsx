"use client";

import { useRef, useEffect, useState } from "react";
import Image from "next/image";
import { X, Printer, Download, Mail, Loader2, CheckCircle2, AlertCircle, MessageCircle, MapPin, Sparkles } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useAuth } from "@/context/AuthContext";
import { QuotePDFDocument } from "./QuotePDF";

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
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  calculatedVehicles?: any[];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  calculatedAccessories?: any[];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  conditions?: any;
  onSendEmail?: () => void;
  onPrint?: () => void;
  seller?: any;
  client?: any;
  quoteProjectId?: string;
  autoOpenSend?: boolean;
}

export function QuotePDFPreviewModal({ isOpen, onClose, quote, calculatedVehicles, calculatedAccessories, conditions, onSendEmail, onPrint, seller, client, quoteProjectId, autoOpenSend }: QuotePDFPreviewModalProps) {
  const printAreaRef = useRef<HTMLDivElement>(null);
  const [exportingPDF, setExportingPDF] = useState(false);
  const [whatsappMsg, setWhatsappMsg] = useState("");
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [userModifiedMsg, setUserModifiedMsg] = useState(false);
  const { user } = useAuth();

  // Datos del vendedor: preferir el prop seller (creador original) o caer al usuario de la sesión activa
  const sellerName     = seller?.name     || user?.name     || "Ejecutivo de Flotas";
  const sellerPosition = seller?.position || user?.position || "Jefe de Flotas B2B";
  const sellerEmail    = seller?.email    || user?.email    || "flotaspro@pompeyo.cl";
  const sellerPhoneDisplay = seller?.phone || user?.phone || "+56 9 8877 6655";
  // El QR abre WhatsApp del vendedor con mensaje pre-cargado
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

  // Reset canal al abrir/cerrar
  useEffect(() => {
    if (isOpen) {
      setActiveChannel(null);
      setChannelDone(false);
      setChannelSending(false);
      setChannelError(null);
      setSendToEmail(defaultClientEmail);
      setSendResult(null);
      // Contacto primario para WhatsApp
      const primary = client?.contacts?.find((c: any) => c.isPrimary) || client?.contacts?.[0] || null;
      setWhatsappContact(primary);
      setWhatsappMsg("");
      setUserModifiedMsg(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  // Si se abre directamente para enviar, activa el canal Correo automáticamente
  useEffect(() => {
    if (isOpen && autoOpenSend) {
      setActiveChannel("Correo");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, autoOpenSend]);

  if (!isOpen) return null;

  const totalAmount = typeof quote.amount === 'string' 
    ? parseFloat(quote.amount.replace(/[^0-9]/g, "")) 
    : parseFloat(String(quote.amount));
  const netAmount   = Math.round(totalAmount / 1.19);
  const vatAmount   = totalAmount - netAmount;

  const formatCurrency = (val: number) =>
    new Intl.NumberFormat("es-CL", {
      style: "currency",
      currency: "CLP",
      minimumFractionDigits: 0,
    }).format(val);

  // ─────────────────────────────────────────────────────────────
  // IMPRIMIR — clona el DOM, aplica estilos inline y llama print()
  // ─────────────────────────────────────────────────────────────
  const handlePrint = () => {
    if (onPrint) { onPrint(); return; }
    const printArea = printAreaRef.current;
    if (!printArea) return;

    const clone = printArea.cloneNode(true) as HTMLElement;

    // Contenedor raíz: flexbox vertical para que el bloque inferior quede al fondo
    clone.style.cssText =
      "display:flex;flex-direction:column;min-height:100vh;height:auto;" +
      "width:100%;max-width:100%;padding:24px;margin:0;" +
      "border:none;box-shadow:none;border-radius:0;background:white;" +
      "font-family:ui-sans-serif,system-ui,sans-serif;font-size:12px;color:#0f172a;box-sizing:border-box;";

    // Aplica cssText a un único selector dentro del clon
    const fix = (sel: string, css: string) => {
      const el = clone.querySelector<HTMLElement>(sel);
      if (el) el.style.cssText = css;
    };

    // Aplica propiedades individuales a todos los elementos del selector
    const fixAll = (sel: string, styles: Record<string, string>) => {
      clone.querySelectorAll<HTMLElement>(sel).forEach((el) => {
        Object.entries(styles).forEach(([prop, val]) => el.style.setProperty(prop, val));
      });
    };

    // Sección superior: ocupa el espacio disponible empujando el bloque inferior al fondo
    const topSection = clone.querySelector<HTMLElement>(".space-y-8");
    if (topSection) {
      topSection.style.setProperty("flex", "1");
      topSection.style.setProperty("display", "block");
      topSection.style.setProperty("row-gap", "8px");
      topSection.style.setProperty("gap", "8px");
      Array.from(topSection.children).forEach((child, i) => {
        (child as HTMLElement).style.marginTop = i === 0 ? "0" : "8px";
      });
    }

    // Bloque inferior: nunca se corta entre páginas; si no cabe en la página actual pasa íntegro a la siguiente
    const bottomSection = clone.querySelector<HTMLElement>(".quote-bottom-section");
    if (bottomSection) {
      bottomSection.style.setProperty("margin-top", "16px");
      bottomSection.style.setProperty("flex-shrink", "0");
      bottomSection.style.setProperty("break-inside", "avoid");
      bottomSection.style.setProperty("page-break-inside", "avoid");
      bottomSection.style.setProperty("break-before", "auto");
      bottomSection.style.setProperty("page-break-before", "auto");
      // Forzar que todos sus hijos tampoco se corten
      Array.from(bottomSection.querySelectorAll<HTMLElement>("*")).forEach(el => {
        el.style.setProperty("break-inside", "avoid");
      });
    }

    // Encabezado corporativo: logo + folio en fila
    fix(
      ".quote-header-row",
      "display:flex;flex-direction:row;justify-content:space-between;align-items:flex-start;" +
        "gap:10px;padding-bottom:10px;border-bottom:2px solid #e2e8f0;"
    );

    // Sección cliente / contacto / QR: 3 columnas
    fix(
      ".quote-grid-3",
      "display:grid;grid-template-columns:repeat(3,1fr);gap:8px;" +
        "background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:8px;align-items:start;"
    );

    // Condiciones + totales: 2 columnas
    fix(
      ".quote-grid-2",
      "display:grid;grid-template-columns:repeat(2,1fr);gap:10px;padding-top:6px;"
    );

    // Sección de firmas: reducir espacio superior
    const sigsSection = clone.querySelector<HTMLElement>(".pt-6.border-t");
    if (sigsSection) {
      sigsSection.style.paddingTop = "8px";
      sigsSection.style.marginTop  = "0";
    }

    // Thead: repetir encabezado automáticamente si la tabla ocupa más de 1 hoja
    fixAll("thead", { display: "table-header-group" });

    // Filas: no partir una fila entre dos páginas
    fixAll("tr", { "break-inside": "avoid", "page-break-inside": "avoid" });

    // Títulos de sección: no quedar solos al final de una página
    fixAll("h5", { "break-after": "avoid", "page-break-after": "avoid" });

    // Celdas: padding reducido para maximizar contenido por página
    fixAll("td", { "padding-top": "3px", "padding-bottom": "3px" });
    fixAll("th", { "padding-top": "4px", "padding-bottom": "4px" });

    // Crear o reutilizar el portal de impresión en <body>
    let portal = document.getElementById("print-portal");
    if (!portal) {
      portal = document.createElement("div");
      portal.id = "print-portal";
      document.body.appendChild(portal);
    }
    portal.innerHTML = "";
    portal.appendChild(clone);

    setTimeout(() => {
      window.print();
      setTimeout(() => { if (portal) portal.innerHTML = ""; }, 800);
    }, 300);
  };

  // ─────────────────────────────────────────────────────────────
  // GENERAR PDF con @react-pdf/renderer (PDF vectorial real)
  // ─────────────────────────────────────────────────────────────
  const generatePDFInstance = async (): Promise<{ save: (name: string) => void; output: (type: string) => string } | null> => {
    try {
      const { pdf } = await import("@react-pdf/renderer");
      const QRCode  = (await import("qrcode")).default;

      // Logo como data URL (fetch desde public/)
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
      } catch { /* sin logo fallback */ }

      // QR como PNG data URL
      let qrDataUrl: string | undefined;
      try {
        qrDataUrl = await QRCode.toDataURL(sellerQrUrl, { width: 130, margin: 1 });
      } catch { /* sin QR fallback */ }

      const fniSims = (calculatedVehicles ?? []).filter((v: any) => v.calcConfig?.fni)
        .map((v: any) => {
          const precioBruto = (v.precioUnitarioNet || 0) * 1.19;
          return {
            ...v.calcConfig.fni,
            estadoAprobacion: v.calcConfig.fni.estadoAprobacion || "En Evaluación",
            montoSolicitado: v.calcConfig.fni.montoSolicitado || precioBruto, // <-- Valor del vehículo
            montoAFinanciar: Math.max(0, precioBruto - (v.calcConfig.fni.pie || 0)),
            quoteVehicle: {
              marca: v.marca,
              modelo: v.modelo,
              version: v.version,
              anio: v.anio,
              quote: {
                folio: quote.folio, // <-- Folio
                project: {
                  name: quote.project?.name // <-- Nombre Proyecto
                }
              }
            }
          };
        });

      const doc = (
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

      // Timeout de 30s: react-pdf puede colgar en ciertos entornos (React 19 / CSP)
      const blobResult = await Promise.race([
        pdf(doc).toBlob(),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error("Tiempo de espera agotado al generar PDF. Intenta con 'Imprimir' como alternativa.")), 30_000)
        ),
      ]);
      const blob     = blobResult;
      const url      = URL.createObjectURL(blob);
      const b64      = await blobToBase64(blob);

        return {
          save: (filename: string) => {
            const a = document.createElement("a");
            a.href = url;
            a.download = filename;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            setTimeout(() => URL.revokeObjectURL(url), 5000);
          },
          output: (_type: string) => b64,
        };
    } catch (err) {
      console.error("react-pdf error:", err);
      return null;
    }
  };

  const blobToBase64 = (blob: Blob): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload  = () => resolve((reader.result as string).split(",")[1]);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });

  // Exportar PDF — descarga directa
  const handleExportPDF = async () => {
    setExportingPDF(true);
    try {
      const pdf = await generatePDFInstance();
      if (pdf) {
        const safeClientName = (client?.name || "CLIENTE").replace(/[^a-zA-Z0-9_\s-]/g, "").replace(/\s+/g, "_").toUpperCase();
        const sanitizedFilename = `COTIZACION_${safeClientName}_${quote.id}.pdf`;
        pdf.save(sanitizedFilename);
      }
    } catch (err) {
      console.error("Error generando PDF:", err);
      alert("Error al generar PDF: " + (err instanceof Error ? err.message : String(err)));
    } finally {
      setExportingPDF(false);
    }
  };

  // ── Enviar Correo directamente via Resend ──
  const [sendingEmail, setSendingEmail] = useState(false);
  const [preparingEmail, setPreparingEmail] = useState(false);
  const [showSendModal, setShowSendModal] = useState(false);
  const [sendToEmail, setSendToEmail] = useState("");
  const [sendResult, setSendResult] = useState<{ ok?: boolean; error?: string } | null>(null);
  const [preparedPdfBase64, setPreparedPdfBase64] = useState<string | undefined>(undefined);

  // ── Canal de envío integrado en el modal ──
  const [activeChannel, setActiveChannel] = useState<"Correo" | "WhatsApp" | "Presencial" | null>(null);
  const [channelDone, setChannelDone] = useState(false);
  const [channelSending, setChannelSending] = useState(false);
  const [channelError, setChannelError] = useState<string | null>(null);
  const [whatsappContact, setWhatsappContact] = useState<any>(null);

  const defaultClientEmail = client?.contacts?.find((c: any) => c.isPrimary)?.email
    || client?.contacts?.[0]?.email
    || client?.email || "";

  // Pre-generate PDF BEFORE opening the modal so the quote DOM is fully visible
  const handleOpenSendModal = async () => {
    setSendToEmail(defaultClientEmail);
    setSendResult(null);
    setPreparedPdfBase64(undefined);
    setPreparingEmail(true);
    try {
      const pdf = await generatePDFInstance();
      // output() ya retorna base64 puro (sin prefijo data URI), no necesita split
      if (pdf) setPreparedPdfBase64(pdf.output("datauristring"));
    } catch { /* proceed without attachment */ }
    setPreparingEmail(false);
    setShowSendModal(true);
  };

  const handleSendViaResend = async () => {
    const email = sendToEmail.trim();
    if (!email) return;
    setSendingEmail(true);
    setSendResult(null);
    try {
      const pdfBase64 = preparedPdfBase64;

      const res = await fetch("/api/quotes/send-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          to: email,
          toName: client?.contacts?.find((c: any) => c.isPrimary)?.name || client?.name || "",
          projectName: quote.id,
          vehicleCount: quote.vehicles,
          totalBruto: typeof quote.amount === "string"
            ? parseFloat(quote.amount.replace(/[^0-9]/g, ""))
            : parseFloat(String(quote.amount)),
          clientName: client?.name || quote.client,
          clientId: client?.id,
          quoteProjectId: quoteProjectId || (quote as any).projectId,
          sellerName: sellerName,
          sellerEmail: sellerEmail,
          sellerPhone: seller?.phone || user?.phone || "",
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
      if (res.ok) setSendResult({ ok: true });
      else setSendResult({ error: data.error || "Error al enviar." });
    } catch { setSendResult({ error: "Error de red." }); }
    setSendingEmail(false);
  };

  const handleSendEmailEML = handleOpenSendModal;

  // ── Registrar actividad de envío ──────────────────────────────
  const postActivity = async (type: string, description: string) => {
    const clientId = client?.id;
    if (!clientId) return;
    try {
      await fetch("/api/activities", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type,
          description,
          clientId,
          userId: user?.id ?? null,
        }),
      });
    } catch { /* silencioso */ }
  };

  // ── Sub-panel por canal (sobre fondo blanco) ─────────────────
  const renderChannelPanel = () => {
    if (!activeChannel) return null;

    if (activeChannel === "Correo") {
      return (
        <div className="space-y-3">
          <div>
            <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">Correo del cliente *</label>
            <input
              type="email"
              placeholder="correo@empresa.cl"
              value={sendToEmail}
              onChange={(e) => setSendToEmail(e.target.value)}
              className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:ring-2 focus:ring-corporate-blue outline-none"
              disabled={channelSending}
            />
          </div>
          {sendResult?.ok && (
            <div className="flex items-center gap-2 text-xs text-green-700 p-3 rounded-lg bg-green-50 border border-green-200">
              <CheckCircle2 className="w-4 h-4 shrink-0" /> Cotización enviada con éxito a <strong>{sendToEmail}</strong>
            </div>
          )}
          {channelError && (
            <div className="flex items-center gap-2 text-xs text-red-600 p-3 rounded-lg bg-red-50 border border-red-200">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" /> {channelError}
            </div>
          )}
          {!sendResult?.ok && (
            <button
              onClick={async () => {
                const email = sendToEmail.trim();
                if (!email) return;
                setChannelSending(true);
                setChannelError(null);
                setSendResult(null);
                let pdfBase64: string | undefined;
                try {
                  const pdfInst = await generatePDFInstance();
                  if (pdfInst) pdfBase64 = pdfInst.output("datauristring");
                } catch { /* continuar sin adjunto */ }
                setSendingEmail(true);
                try {
                  const res = await fetch("/api/quotes/send-email", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      to: email,
                      toName: client?.contacts?.find((c: any) => c.isPrimary)?.name || client?.name || "",
                      projectName: quote.id,
                      vehicleCount: quote.vehicles,
                      totalBruto: typeof quote.amount === "string"
                        ? parseFloat(quote.amount.replace(/[^0-9]/g, ""))
                        : parseFloat(String(quote.amount)),
                      clientName: client?.name || quote.client,
                      clientId: client?.id,
                      quoteProjectId: quoteProjectId || (quote as any).projectId,
                      sellerName,
                      sellerEmail,
                      sellerPhone: seller?.phone || user?.phone || "",
                      sellerPosition,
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
                    await postActivity("Correo", `Cotización ${quote.id} enviada por correo a ${email}`);
                    setChannelDone(true);
                    onSendEmail?.();
                  } else {
                    setChannelError(data.error || "Error al enviar.");
                  }
                } catch {
                  setChannelError("Error de red al enviar el correo.");
                }
                setSendingEmail(false);
                setChannelSending(false);
              }}
              disabled={channelSending || !sendToEmail.trim()}
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-corporate-blue hover:bg-corporate-blueDark text-white font-bold text-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {channelSending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Mail className="w-4 h-4" />}
              {channelSending ? "Enviando..." : "Enviar correo"}
            </button>
          )}
        </div>
      );
    }

    if (activeChannel === "WhatsApp") {
      const contacts = client?.contacts || [];
      const selectedContact = whatsappContact;
      const phone = (selectedContact?.phone || "").replace(/\D/g, "");
      const fmtCLP = (n: number) => new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", minimumFractionDigits: 0 }).format(n);
      const totalBruto = typeof quote.amount === "string"
        ? quote.amount
        : fmtCLP(Number(quote.amount));
      const totalNeto = typeof quote.amount === "string"
        ? Math.round(parseFloat(quote.amount.replace(/[^0-9]/g, "")) / 1.19)
        : Math.round(Number(quote.amount) / 1.19);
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
              sellerName: seller?.name || user?.name || "",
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
        <div className="space-y-3">
          {contacts.length > 1 && (
            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">Contacto</label>
              <div className="flex flex-col gap-1.5">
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
              className="w-full bg-slate-50 rounded-lg p-3 text-xs text-slate-800 border border-slate-200 font-mono leading-relaxed focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all resize-y min-h-[200px]"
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
          <button
            onClick={async () => {
              if (!phone) { setChannelError("El contacto no tiene teléfono registrado."); return; }
              setChannelSending(true);
              setChannelError(null);
              // IRI encoding: encode ASCII reserved chars, leave emoji/Unicode as raw chars
              // encodeURIComponent() converts emoji to %F0%9F... (UTF-8 bytes) that some
              // Windows URL handlers corrupt. Leaving emoji as raw Unicode avoids this.
              const encodeWaText = (t: string) =>
                [...t].map(c => (c.codePointAt(0)! > 127 ? c : encodeURIComponent(c))).join("");
              window.open(`https://wa.me/${phone}?text=${encodeWaText(currentMsg)}`, "_blank");
              await postActivity("WhatsApp", `Cotización ${quote.id} enviada por WhatsApp a ${selectedContact?.name || phone}`);
              setChannelDone(true);
              setChannelSending(false);
              onSendEmail?.();
            }}
            disabled={channelSending || !phone}
            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-green-600 hover:bg-green-700 text-white font-bold text-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {channelSending ? <Loader2 className="w-4 h-4 animate-spin" /> : <MessageCircle className="w-4 h-4" />}
            {channelSending ? "Procesando..." : "Enviar por WhatsApp"}
          </button>
          <p className="text-[11px] text-slate-500 text-center">Para entregar el PDF al cliente, usa la opción Presencial.</p>
        </div>
      );
    }

    if (activeChannel === "Presencial") {
      return (
        <div className="space-y-3">
          <p className="text-xs text-slate-600">Descarga o imprime la cotización para entregarla al cliente presencialmente.</p>
          {channelError && (
            <div className="flex items-center gap-2 text-xs text-red-600 p-3 rounded-lg bg-red-50 border border-red-200">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" /> {channelError}
            </div>
          )}
          <div className="flex gap-2">
            <button
              onClick={async () => {
                setChannelSending(true);
                handlePrint();
                await postActivity("Presencial", `Cotización ${quote.id} impresa para entrega presencial`);
                setChannelDone(true);
                setChannelSending(false);
                onSendEmail?.();
              }}
              disabled={channelSending}
              className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-bold text-sm transition-colors disabled:opacity-50"
            >
              <Printer className="w-4 h-4" /> Imprimir
            </button>
            <button
              onClick={async () => {
                setChannelSending(true);
                await handleExportPDF();
                await postActivity("Presencial", `Cotización ${quote.id} descargada para entrega presencial`);
                setChannelDone(true);
                setChannelSending(false);
                onSendEmail?.();
              }}
              disabled={channelSending || exportingPDF}
              className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg bg-corporate-blue hover:bg-corporate-blueDark text-white font-bold text-sm transition-colors disabled:opacity-50"
            >
              {exportingPDF ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
              Descargar PDF
            </button>
          </div>
        </div>
      );
    }

    return null;
  };

  const handleBackdropClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target === e.currentTarget) onClose();
  };

  // ─────────────────────────────────────────────────────────────
  // RENDER
  // ─────────────────────────────────────────────────────────────
  return (
    <div
      onClick={handleBackdropClick}
      className="fixed inset-0 z-[160] flex flex-col justify-start items-center p-4 sm:p-6 md:p-8 bg-slate-950/85 backdrop-blur-md overflow-y-auto print:p-0 print:bg-white print:static animate-in fade-in duration-300"
    >
      {/* Barra de herramientas — fondo blanco, igual que el documento */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex items-center justify-between gap-3 w-full max-w-[816px] bg-white border border-slate-200 px-5 py-3 rounded-2xl mb-3 shadow-lg print:hidden animate-in slide-in-from-top-4 duration-300"
      >
        <div className="min-w-0 flex-1 shrink-0">
          <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2 whitespace-nowrap truncate">
            <span className="w-2 h-2 rounded-full bg-corporate-blue animate-pulse shrink-0"></span>
            Vista Previa · Cotización Preliminar
          </h3>
          <p className="text-xs text-slate-500 mt-0.5 truncate">
            Folio: <span className="text-slate-800 font-bold">{quote.id}</span>
          </p>
        </div>

        {/* Selector de canal — icono a color, fondo blanco, estilo limpio */}
        {!channelDone && (
          <div className="flex items-center gap-1.5 shrink-0">
            {([
              { key: "Correo",     label: "Correo",     icon: <Mail className="w-4 h-4 text-purple-600" />,          activeBg: "border-slate-300 bg-slate-100" },
              { key: "WhatsApp",   label: "WhatsApp",   icon: <MessageCircle className="w-4 h-4 text-green-600" />,  activeBg: "border-slate-300 bg-slate-100" },
              { key: "Presencial", label: "Presencial", icon: <MapPin className="w-4 h-4 text-amber-500" />,         activeBg: "border-slate-300 bg-slate-100" },
            ] as const).map((ch) => (
              <button
                key={ch.key}
                onClick={() => { setActiveChannel(ch.key); setChannelError(null); }}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium text-slate-700 transition-all ${activeChannel === ch.key ? ch.activeBg : "border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300"}`}
              >
                {ch.icon} {ch.label}
              </button>
            ))}
          </div>
        )}

        {/* Botón cerrar */}
        <button
          onClick={onClose}
          className="relative p-2 rounded-lg transition-all duration-300 cursor-pointer shrink-0 border group"
          style={{ color: "var(--muted-text)", borderColor: "var(--card-border)", backgroundColor: "var(--dropdown-bg)" }}
          onMouseEnter={(e) => { e.currentTarget.style.color = "var(--heading-text)"; e.currentTarget.style.backgroundColor = "var(--hover-bg)"; }}
          onMouseLeave={(e) => { e.currentTarget.style.color = "var(--muted-text)"; e.currentTarget.style.backgroundColor = "var(--dropdown-bg)"; }}
          title="Cerrar Previsualización"
        >
          <X className="w-4 h-4 transition-transform duration-300 group-hover:rotate-90 group-hover:scale-110" />
        </button>
      </div>

      {/* Sub-panel del canal activo — también sobre fondo blanco */}
      {!channelDone && activeChannel && (
        <div onClick={(e) => e.stopPropagation()} className="w-full max-w-[816px] mb-3 print:hidden">
          <div className="bg-white border border-slate-200 rounded-2xl px-5 py-4 shadow-lg">
            {renderChannelPanel()}
          </div>
        </div>
      )}

      {/* Banner de éxito */}
      {channelDone && (
        <div onClick={(e) => e.stopPropagation()} className="w-full max-w-[816px] mb-3 print:hidden">
          <div className="bg-green-50 border border-green-200 rounded-2xl px-5 py-3 flex items-center gap-3 shadow-lg">
            <CheckCircle2 className="w-5 h-5 text-green-600 shrink-0" />
            <p className="text-sm font-semibold text-green-800">Cotización enviada y registrada en interacciones</p>
            <button onClick={onClose} className="ml-auto text-xs text-slate-600 hover:text-slate-900 px-3 py-1 rounded-lg bg-white border border-slate-200 transition-colors">Cerrar</button>
          </div>
        </div>
      )}

      {/* ── Documento de cotización — tamaño carta 21.6×27.9 cm ── */}
      <div
        onClick={(e) => e.stopPropagation()}
        ref={printAreaRef}
        id="quote-print-area"
        style={{ width: "21.6cm", maxWidth: "100%" }}
        className="bg-white dark:bg-white text-slate-900 border border-slate-200 rounded-xl shadow-2xl p-10 sm:p-12 font-sans text-sm mx-auto flex flex-col quote-container-print print:border-none print:shadow-none print:p-0 print:m-0 print:w-full print:static"
      >

        {/* ══ SECCIÓN SUPERIOR — crece para empujar footer al fondo ══ */}
        <div className="space-y-8 print:space-y-3 flex-1">

          {/* Encabezado corporativo */}
          <div className="quote-header-row flex flex-col sm:flex-row justify-between items-start gap-4 pb-6 print:pb-2 border-b-2 border-slate-100">
            <div>
              <div className="relative w-44 h-12 mb-2">
                <Image
                  src="/flotas-logo-1.png"
                  alt="Pompeyo Carrasco Flotas Logo"
                  fill
                  className="object-contain object-left"
                  priority
                />
              </div>
              <p className="text-xs text-slate-500 leading-relaxed max-w-[320px]">
                <strong>Pompeyo Carrasco SpA</strong><br />
                RUT: 81.318.700-0<br />
                Casa Matriz: Avenida Irarrázaval 965, Ñuñoa, Santiago<br />
                Sucursal Flotas: Avda Salvador 2288, Ñuñoa<br />
                Mesa Central: 600 006 1300 | flotaspro@pompeyo.cl
              </p>
            </div>

            <div className="text-right sm:self-center">
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 print:p-2 inline-block text-left min-w-[220px]">
                <h4 className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-1">Cotización Corporativa</h4>
                <div className="text-lg font-semibold text-slate-800 tracking-tight mb-2">FOLIO: {quote.id}</div>
                <div className="space-y-1 text-xs text-slate-600">
                  <div className="flex justify-between">
                    <span>Fecha Emisión:</span>
                    <span className="font-semibold text-slate-700">{quote.date}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Fecha Validez:</span>
                    <span className="font-semibold text-slate-700">{quote.validity}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Datos del cliente, ejecutivo y QR */}
          <div className="quote-grid-3 grid grid-cols-1 md:grid-cols-3 gap-6 print:gap-2 bg-slate-50/50 rounded-xl p-6 print:p-2 border border-slate-100 items-center">
            <div className="md:col-span-1 border-r border-slate-100 pr-2">
              <h5 className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-2 break-after-avoid">
                Datos del Cliente
              </h5>
              <div className="space-y-1.5">
                <div className="font-semibold text-base text-slate-800 leading-tight">{quote.client}</div>
                <div className="text-xs text-slate-600">
                  <span className="font-medium text-slate-400">RUT:</span> {client?.rut || "N/A"}
                </div>
                <div className="text-xs text-slate-600">
                  <span className="font-medium text-slate-400">Dirección:</span> {client?.address || "N/A"}
                </div>
                <div className="text-xs text-slate-600">
                  <span className="font-medium text-slate-400">Comuna:</span> {client?.comuna || "N/A"}
                </div>
                <div className="text-xs text-slate-600">
                  <span className="font-medium text-slate-400">Región:</span> {client?.region || "N/A"}
                </div>
              </div>
            </div>

            {/* Contacto comercial — datos dinámicos desde la sesión activa */}
            <div className="md:col-span-1 pr-2">
              <h5 className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-2 break-after-avoid">
                Contacto Comercial
              </h5>
              <div className="space-y-1 text-xs text-slate-600">
                <div>
                  <span className="font-medium text-slate-400">Ejecutivo:</span>{" "}
                  {sellerName}
                </div>
                <div>
                  <span className="font-medium text-slate-400">Cargo:</span>{" "}
                  {sellerPosition}
                </div>
                <div>
                  <span className="font-medium text-slate-400">Email:</span>{" "}
                  {sellerEmail}
                </div>
                <div>
                  <span className="font-medium text-slate-400">Celular:</span>{" "}
                  {sellerPhoneDisplay}
                </div>
              </div>
            </div>

            {/* QR dinámico — mailto del ejecutivo conectado */}
            <div className="md:col-span-1 flex flex-col items-center justify-center border-l border-slate-100 pl-4 md:pl-2">
              <QRCodeSVG value={sellerQrUrl} size={76} />
              <div className="mt-2 text-center flex items-center justify-center gap-1.5 bg-corporate-blue text-white font-semibold py-1 px-2.5 rounded text-[9px] uppercase tracking-wider">
                Contacta a tu Vendedor
              </div>
            </div>
          </div>

          {/* Tabla de vehículos cotizados */}
          <div>
            <h5 className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-3 break-after-avoid">
              Detalle de Flota Cotizada
            </h5>
            <div className="border border-slate-200 rounded-xl overflow-x-auto shadow-sm">
              <table className="w-full text-left text-[10px] border-collapse" style={{ tableLayout: "fixed", minWidth: 640 }}>
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-normal text-[9px]">
                    <th className="px-0.5 py-1.5 text-left" style={{ width: "5%" }}>Cant</th>
                    <th className="px-1 py-1.5 text-left" style={{ width: "22%" }}>Descripción</th>
                    <th className="px-0.5 py-1.5 text-left" style={{ width: "10%" }}>P. Lista</th>
                    <th className="px-0.5 py-1.5 text-left" style={{ width: "9%" }}>Dscto.</th>
                    <th className="px-0.5 py-1.5 text-left" style={{ width: "9%" }}>Bono F&amp;I</th>
                    <th className="px-0.5 py-1.5 text-left" style={{ width: "11%" }}>Unit. Neto</th>
                    <th className="px-0.5 py-1.5 text-left" style={{ width: "11%" }}>Unit. Bruto</th>
                    <th className="px-0.5 py-1.5 text-left" style={{ width: "11%" }}>Total Neto</th>
                    <th className="px-0.5 py-1.5 text-left" style={{ width: "12%" }}>Total Bruto</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {calculatedVehicles && calculatedVehicles.length > 0 ? (
                    calculatedVehicles.map((v: any) => {
                      // precioLista ya es neto (precioSinIva del Excel) — NO dividir por 1.19
                      const listaNet    = v.precioLista || 0;
                      const descNet     = v.descuentoTotal$ || 0;
                      const bonoNet     = v.bonoFinanciamiento || 0;
                      const unitNet     = v.valorUniNeto || Math.max(0, listaNet - descNet - bonoNet);
                      const unitBruto   = Math.round(unitNet * 1.19);
                      const totalNet    = v.totalLineaNeto || unitNet * (v.cantidad || 1);
                      const totalBruto  = v.totalLineaBruto || Math.round(totalNet * 1.19);
                      return (
                        <tr key={v.id} className="break-inside-avoid">
                          <td className="px-0.5 py-1.5 text-left font-bold text-slate-800">{v.cantidad}</td>
                          <td className="px-1 py-1.5 print:py-0.5 truncate-text text-left">
                            <div className="font-bold text-slate-900 text-[9px] leading-tight">{v.marca || ""}</div>
                            <div className="text-slate-700 text-[9px] leading-tight mt-0.5">{v.modelo || v.tipoVehiculo || "—"}</div>
                            {v.anio && <div className="text-slate-400 text-[8px] leading-tight mt-0.5">{v.anio}</div>}
                          </td>
                          <td className="px-0.5 py-1.5 text-left">{formatCurrency(listaNet)}</td>
                          <td className="px-0.5 py-1.5 text-left text-red-600">{descNet > 0 ? `-${formatCurrency(descNet)}` : "—"}</td>
                          <td className="px-0.5 py-1.5 text-left text-red-600">{bonoNet > 0 ? `-${formatCurrency(bonoNet)}` : "—"}</td>
                          <td className="px-0.5 py-1.5 text-left font-semibold text-slate-800">{formatCurrency(unitNet)}</td>
                          <td className="px-0.5 py-1.5 text-left font-semibold text-slate-800">{formatCurrency(unitBruto)}</td>
                          <td className="px-0.5 py-1.5 text-left font-semibold text-slate-900">{formatCurrency(totalNet)}</td>
                          <td className="px-0.5 py-1.5 text-left font-bold text-slate-900">{formatCurrency(totalBruto)}</td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr className="break-inside-avoid">
                      <td className="px-0.5 py-1.5 text-slate-400 italic text-left" colSpan={9}>Sin vehículos cotizados</td>
                    </tr>
                  )}
                  {calculatedAccessories && calculatedAccessories.length > 0 && calculatedAccessories.map((a: any) => {
                    const accNet   = a.precioUniNeto || 0;
                    const accBruto = Math.round(accNet * 1.19);
                    const accTotalNet   = a.totalNeto || accNet * (a.cantidad || 1);
                    const accTotalBruto = Math.round(accTotalNet * 1.19);
                    return (
                      <tr key={a.id} className="break-inside-avoid bg-slate-50/50">
                        <td className="px-0.5 py-1 text-left text-slate-600">{a.cantidad}</td>
                        <td className="px-1 py-1 text-slate-600 truncate-text text-left">
                          <div className="truncate text-[9px]">{a.descripcion || "Accesorio"}</div>
                        </td>
                        <td className="px-0.5 py-1 text-left text-slate-600">{formatCurrency(accNet)}</td>
                        <td className="px-0.5 py-1 text-left text-slate-600">—</td>
                        <td className="px-0.5 py-1 text-left text-slate-600">—</td>
                        <td className="px-0.5 py-1 text-left text-slate-600">{formatCurrency(accNet)}</td>
                        <td className="px-0.5 py-1 text-left text-slate-600">{formatCurrency(accBruto)}</td>
                        <td className="px-0.5 py-1 text-left text-slate-600">{formatCurrency(accTotalNet)}</td>
                        <td className="px-0.5 py-1 text-left text-slate-600">{formatCurrency(accTotalBruto)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
        {/* ── fin SECCIÓN SUPERIOR ── */}

        {/* ══ BLOQUE INFERIOR — flujo natural debajo del contenido ══ */}
        <div className="quote-bottom-section mt-6 space-y-0 bg-white">

          {/* Condiciones comerciales + totales */}
          <div className="quote-grid-2 grid grid-cols-1 md:grid-cols-2 gap-8 print:gap-2 pt-4 print:pt-1 mb-10 print:mb-8 print-avoid-break">
            <div className="space-y-4">
              <h5 className="text-xs font-medium text-slate-400 uppercase tracking-wider break-after-avoid">
                Condiciones Generales
              </h5>
              <div className="space-y-2 text-xs text-slate-600">
                <div className="flex gap-2">
                  <span className="font-semibold text-slate-600 min-w-[120px]">Plazo de Entrega:</span>
                  <span>{conditions?.plazoEntrega || "Inmediata a la confirmación de orden de compra."}</span>
                </div>
                <div className="flex gap-2">
                  <span className="font-semibold text-slate-600 min-w-[120px]">Lugar de Entrega:</span>
                  <span>{conditions?.lugarEntrega || "Avda Salvador 2288, Ñuñoa (Flotas Pompeyo)."}</span>
                </div>
                <div className="flex gap-2">
                  <span className="font-semibold text-slate-600 min-w-[120px]">Garantía Oficial:</span>
                  <span>{conditions?.garantia || "3 años o 100.000 kilómetros (lo que ocurra primero)."}</span>
                </div>
                <div className="flex gap-2">
                  <span className="font-semibold text-slate-600 min-w-[120px]">Forma de Pago:</span>
                  <span>{conditions?.formaPago || "Por definir"}</span>
                </div>
                <div className="flex gap-2 mt-4 pt-4 border-t border-slate-100 text-slate-500 italic">
                  <span>* {conditions?.comentario || "Precios válidos según disponibilidad de inventario o hasta la fecha de vigencia establecida."}</span>
                </div>
              </div>
            </div>

            <div className="flex flex-col justify-end items-end">
              <div className="w-full max-w-[280px] bg-slate-50 border border-slate-200 rounded-xl p-4 print:p-2 space-y-2.5">
                <div className="flex justify-between text-xs text-slate-500">
                  <span>Subtotal Neto:</span>
                  <span className="font-semibold text-slate-800">{formatCurrency(netAmount)}</span>
                </div>
                <div className="flex justify-between text-xs text-slate-500">
                  <span>IVA (19%):</span>
                  <span className="font-semibold text-slate-800">{formatCurrency(vatAmount)}</span>
                </div>
                <div className="border-t border-slate-200 my-1 pt-2 flex flex-col gap-1 text-slate-900">
                  <div className="flex justify-between">
                    <span className="font-bold text-xs text-slate-700">TOTAL NETO:</span>
                    <span className="font-bold text-xs text-slate-800">{formatCurrency(netAmount)}</span>
                  </div>
                  <div className="flex justify-between border-t border-slate-200/60 pt-1">
                    <span className="font-bold text-sm text-blue-700">TOTAL BRUTO:</span>
                    <span className="font-bold text-base text-corporate-blue">{formatCurrency(totalAmount)}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Firmas y pie de documento */}
          <div className="pt-8 print:pt-6 border-t-2 border-slate-200 print-avoid-break">
            <div className="grid grid-cols-2 gap-8 print:gap-4 text-center text-xs pb-8 print:pb-4">
              <div className="flex flex-col items-center">
                <div className="w-48 border-b border-slate-300 h-28 print:h-24 mb-2"></div>
                <span className="font-semibold text-slate-700">{sellerName}</span>
                <span className="text-slate-400">{sellerPosition}</span>
                <span className="text-slate-400">Pompeyo Carrasco SpA</span>
              </div>
              <div className="flex flex-col items-center">
                <div className="w-48 border-b border-slate-300 h-28 print:h-24 mb-2"></div>
                <span className="font-semibold text-slate-700">Aceptación de Cliente</span>
                <span className="text-slate-400">Firma y RUT del Representante</span>
                <span className="text-slate-400">{quote.client}</span>
              </div>
            </div>

            <div className="text-center text-[10px] text-slate-400 border-t border-slate-100 pt-4 print:pt-2 leading-normal">
              Este documento constituye una propuesta técnica y comercial formal emitida por Pompeyo Carrasco SpA. Para concretar su orden de compra, por favor remita este documento firmado digitalmente o en físico junto a su orden de compra respectiva.
            </div>
          </div>
        </div>
        {/* ── fin BLOQUE INFERIOR ── */}

      </div>

      {/* ── Modal: Enviar correo al cliente ── */}
      {showSendModal && (
        <div className="fixed inset-0 z-[170] flex items-center justify-center p-4" style={{ background: "rgba(0,0,0,0.75)" }} onClick={() => { if (!sendingEmail) setShowSendModal(false); }}>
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

      {/* Print-specific styles: footer block never splits across pages */}
      <style>{`
        @media print {
          @page {
            size: letter;
            margin: 12mm 10mm;
          }
          body {
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
          /* Evita que una fila de la tabla se corte a la mitad */
          #print-portal table tr {
            break-inside: avoid !important;
            page-break-inside: avoid !important;
          }
          /* La sección inferior AHORA PUEDE ROMPERSE para no dejar hojas en blanco */
          #print-portal .quote-bottom-section {
            break-inside: auto !important;
            page-break-inside: auto !important;
          }
          /* Bloque de firmas unificado */
          #print-portal .print-avoid-break {
            break-inside: avoid !important;
            page-break-inside: avoid !important;
          }
          /* Paginación mediante pie de página repetido */
          #print-portal::after {
            content: "Cotización B2B Pompeyo - Impreso desde Fleet CRM";
            position: fixed;
            bottom: 0;
            right: 0;
            font-size: 8px;
            color: #94a3b8;
          }
        }
      `}</style>
    </div>
  );
}
