"use client";

import { useRef, useEffect, useState } from "react";
import Image from "next/image";
import { X, Printer, Download, Mail, Loader2 } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useAuth } from "@/context/AuthContext";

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
}

export function QuotePDFPreviewModal({ isOpen, onClose, quote, calculatedVehicles, calculatedAccessories, conditions, onSendEmail, onPrint, seller, client }: QuotePDFPreviewModalProps) {
  const printAreaRef = useRef<HTMLDivElement>(null);
  const [exportingPDF, setExportingPDF] = useState(false);
  const { user } = useAuth();

  // Datos del vendedor: preferir el prop seller (creador original) o caer al usuario de la sesión activa
  const sellerName     = seller?.name     || user?.name     || "Ejecutivo de Flotas";
  const sellerPosition = seller?.position || user?.position || "Jefe de Flotas B2B";
  const sellerEmail    = seller?.email    || user?.email    || "flotas@pompeyo.cl";
  // El QR apunta a un mailto dinámico del ejecutivo conectado
  const sellerQrUrl    = `mailto:${sellerEmail}?subject=Consulta%20Cotizaci%C3%B3n%20${encodeURIComponent(quote.id)}`;

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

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

    // Bloque inferior: siempre al fondo gracias al flex-grow de la sección superior
    const bottomSection = clone.querySelector<HTMLElement>(".quote-bottom-section");
    if (bottomSection) {
      bottomSection.style.setProperty("margin-top", "16px");
      bottomSection.style.setProperty("flex-shrink", "0");
      bottomSection.style.setProperty("break-inside", "avoid");
      bottomSection.style.setProperty("page-break-inside", "avoid");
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
  // GENERAR INSTANCIA PDF (html2canvas + jsPDF)
  // ─────────────────────────────────────────────────────────────
  const generatePDFInstance = async () => {
    const printArea = printAreaRef.current;
    if (!printArea) return null;

    const container = document.createElement("div");
    container.style.cssText =
      "position:fixed;top:-20000px;left:0;width:800px;background:white;overflow:visible;z-index:-1;";

    const clone = printArea.cloneNode(true) as HTMLElement;
    // Quitar clases responsivas que limitan el ancho o centran
    clone.classList.remove("max-w-[800px]", "w-full", "mx-auto");
    clone.style.cssText =
      "display:block;width:800px;max-w:800px;padding:32px;margin:0;" +
      "border:none;box-shadow:none;border-radius:0;background:white;" +
      "font-family:ui-sans-serif,system-ui,sans-serif;color:#0f172a;box-sizing:border-box;";

    const fix = (sel: string, css: string) => {
      const el = clone.querySelector<HTMLElement>(sel);
      if (el) el.style.cssText = css;
    };

    const topSection = clone.querySelector<HTMLElement>(".space-y-8");
    if (topSection) {
      topSection.style.setProperty("flex", "none");
      topSection.style.setProperty("display", "block");
    }
    const bottomSection = clone.querySelector<HTMLElement>(".quote-bottom-section");
    if (bottomSection) {
      bottomSection.style.setProperty("margin-top", "24px");
      bottomSection.style.setProperty("flex-shrink", "0");
    }

    fix(".quote-header-row", "display:flex;flex-direction:row;justify-content:space-between;align-items:flex-start;gap:16px;padding-bottom:20px;margin-bottom:16px;border-bottom:2px solid #f1f5f9;");
    fix(".quote-grid-3", "display:grid;grid-template-columns:repeat(3,1fr);gap:20px;background:#f8fafc;border-radius:12px;padding:20px;border:1px solid #f1f5f9;margin-bottom:16px;align-items:center;");
    fix(".quote-grid-2", "display:grid;grid-template-columns:repeat(2,1fr);gap:24px;padding-top:12px;");

    // Fix folio box min-width
    const folioInner = clone.querySelector<HTMLElement>(".quote-header-row .bg-slate-50");
    if (folioInner) {
      folioInner.style.minWidth = "220px";
      folioInner.style.display = "inline-block";
    }

    // Allow description cells to wrap instead of truncating
    clone.querySelectorAll<HTMLElement>("td.truncate-text").forEach((td) => {
      td.style.overflow = "visible";
      td.style.whiteSpace = "normal";
      td.style.wordBreak = "break-word";
      td.querySelectorAll<HTMLElement>("div").forEach((d) => {
        d.style.overflow = "visible";
        d.style.whiteSpace = "normal";
        d.style.textOverflow = "clip";
        d.style.wordBreak = "break-word";
      });
    });

    // Fix QR / "Contacta a tu Vendedor" section
    const qrCol = clone.querySelector<HTMLElement>(".quote-grid-3 > div:nth-child(3)") ||
                  clone.querySelector<HTMLElement>(".quote-grid-3 > div:last-child");
    if (qrCol) {
      qrCol.style.display = "flex";
      qrCol.style.flexDirection = "column";
      qrCol.style.alignItems = "center";
      qrCol.style.justifyContent = "center";
      qrCol.style.textAlign = "center";
      qrCol.style.borderLeft = "1px solid #f1f5f9";
      qrCol.style.paddingLeft = "10px";
    }
    const contactBtn = clone.querySelector<HTMLElement>(".quote-grid-3 .bg-corporate-blue, .quote-grid-3 .bg-blue-600");
    if (contactBtn) {
      contactBtn.style.backgroundColor = "#004de6";
      contactBtn.style.color = "#ffffff";
      contactBtn.style.whiteSpace = "nowrap";
      contactBtn.style.overflow = "visible";
      contactBtn.style.display = "inline-flex";
      contactBtn.style.alignItems = "center";
      contactBtn.style.justifyContent = "center";
      contactBtn.style.padding = "3px 8px";
      contactBtn.style.borderRadius = "4px";
      contactBtn.style.fontSize = "8px";
      contactBtn.style.fontWeight = "bold";
      contactBtn.style.marginTop = "6px";
      contactBtn.style.letterSpacing = "0.05em";
    }
    // Remove the animate-ping dot that may misrender
    const pingDot = contactBtn?.querySelector<HTMLElement>(".animate-ping");
    if (pingDot) pingDot.remove();

    container.appendChild(clone);
    document.body.appendChild(container);

    let restoreStyleSheets: (() => void) | null = null;

    try {
      await new Promise<void>((resolve) => {
        const imgs = Array.from(container.querySelectorAll("img"));
        if (imgs.length === 0) { resolve(); return; }
        if (imgs.every((i) => (i as HTMLImageElement).complete)) { resolve(); return; }
        let loaded = 0;
        imgs.forEach((img) => {
          img.onload = img.onerror = () => { if (++loaded >= imgs.length) resolve(); };
        });
        setTimeout(resolve, 2000);
      });

      const normalizeOklchColors = (root: HTMLElement) => {
        const props = [
          "color", "background-color", "border-color",
          "border-top-color", "border-right-color", "border-bottom-color", "border-left-color",
          "fill", "stroke", "box-shadow", "background-image", "background", "outline-color"
        ];
        const els = [root, ...Array.from(root.querySelectorAll<HTMLElement>("*"))];
        els.forEach((el) => {
          const cs = getComputedStyle(el);
          props.forEach((p) => {
            const v = cs.getPropertyValue(p);
            if (v && (v.includes("oklch") || v.includes("oklab") || v.includes("lab"))) {
              let fallbackColor = "#000000";
              
              if (p === "box-shadow") {
                el.style.setProperty(p, "none", "important");
                return;
              }
              if (p === "background-image" || p === "background") {
                let bgVal = "none";
                if (el.classList.contains("bg-gradient-to-r") && el.classList.contains("from-corporate-blue/20")) {
                  bgVal = "rgba(0, 77, 230, 0.05)";
                }
                el.style.setProperty(p, bgVal, "important");
                return;
              }

              if (p === "background-color") {
                fallbackColor = "transparent";
                if (el.classList.contains("bg-corporate-blue") || el.classList.contains("bg-blue-600")) fallbackColor = "#004de6";
                else if (el.classList.contains("bg-corporate-orange")) fallbackColor = "#ff5c00";
                else if (el.classList.contains("bg-slate-50")) fallbackColor = "#f8fafc";
                else if (el.classList.contains("bg-slate-100")) fallbackColor = "#f1f5f9";
                else if (el.classList.contains("bg-slate-800")) fallbackColor = "#1e293b";
                else if (el.classList.contains("bg-blue-500/10")) fallbackColor = "#e6f0ff";
                else if (el.classList.contains("bg-red-500/10")) fallbackColor = "#ffebee";
                else if (v.includes("0.04") || v.includes("0.05") || v.includes("0.1")) fallbackColor = "#f8fafc";
              } else if (p.includes("border-color") || p.startsWith("border-")) {
                fallbackColor = "#e2e8f0";
                if (el.classList.contains("border-corporate-blue")) fallbackColor = "#004de6";
                else if (el.classList.contains("border-corporate-orange")) fallbackColor = "#ff5c00";
              } else if (p === "color") {
                fallbackColor = "#0f172a";
                if (el.classList.contains("text-corporate-blue") || el.classList.contains("text-blue-700") || el.classList.contains("text-blue-600")) fallbackColor = "#004de6";
                else if (el.classList.contains("text-corporate-orange") || el.classList.contains("text-red-600")) fallbackColor = "#ff5c00";
                else if (el.classList.contains("text-slate-400")) fallbackColor = "#94a3b8";
                else if (el.classList.contains("text-slate-500")) fallbackColor = "#64748b";
                else if (el.classList.contains("text-slate-600")) fallbackColor = "#475569";
                else if (el.classList.contains("text-slate-700")) fallbackColor = "#334155";
                else if (el.classList.contains("text-slate-800")) fallbackColor = "#1e293b";
                else if (el.classList.contains("text-white")) fallbackColor = "#ffffff";
              } else if (p === "fill") {
                fallbackColor = "#004de6";
              }

              el.style.setProperty(p, fallbackColor, "important");
            }
          });
        });
      };
      normalizeOklchColors(container);

      const cleanStyleSheets = () => {
        const disabledSheets: CSSStyleSheet[] = [];

        for (let i = 0; i < document.styleSheets.length; i++) {
          const sheet = document.styleSheets[i];
          try {
            const rules = sheet.cssRules || sheet.rules;
            if (!rules) {
              sheet.disabled = true;
              disabledSheets.push(sheet);
              continue;
            }

            const processRules = (ruleList: CSSRuleList, parent: any) => {
              const toRemove: number[] = [];
              for (let j = ruleList.length - 1; j >= 0; j--) {
                const rule = ruleList[j];
                try {
                  if (rule instanceof CSSGroupingRule) {
                    processRules(rule.cssRules, rule);
                  } else {
                    const text = rule.cssText;
                    if (
                      text.includes("lab(") ||
                      text.includes("oklab(") ||
                      text.includes("oklch(")
                    ) {
                      toRemove.push(j);
                    }
                  }
                } catch {
                  toRemove.push(j);
                }
              }
              for (const idx of toRemove) {
                try {
                  parent.deleteRule(idx);
                } catch {}
              }
            };

            processRules(rules, sheet);
          } catch (e) {
            try {
              sheet.disabled = true;
              disabledSheets.push(sheet);
            } catch {}
          }
        }
        return () => {
          for (const sheet of disabledSheets) {
            try {
              sheet.disabled = false;
            } catch {}
          }
        };
      };

      restoreStyleSheets = cleanStyleSheets();

      const html2canvas = (await import("html2canvas")).default;
      const { jsPDF }   = await import("jspdf");

      const scale = 2;
      const canvas = await html2canvas(container, {
        scale,
        useCORS: true,
        allowTaint: true,
        backgroundColor: "#ffffff",
        logging: false,
        width: 800,
        windowWidth: 800,
      });

      const containerRect = container.getBoundingClientRect();
      const breakSet = new Set<number>([0]);
      container.querySelectorAll<HTMLElement>("tr, .quote-grid-2, .quote-bottom-section > div").forEach((el) => {
        const r = el.getBoundingClientRect();
        breakSet.add(Math.round((r.top - containerRect.top) * scale));
      });
      breakSet.add(canvas.height);
      const breakYs = Array.from(breakSet).sort((a, b) => a - b);

      const pdf       = new jsPDF({ orientation: "portrait", unit: "mm", format: "letter" });
      const margin    = 8;
      const pageW     = pdf.internal.pageSize.getWidth();
      const pageH     = pdf.internal.pageSize.getHeight();
      const contentW  = pageW - margin * 2;
      const contentH  = pageH - margin * 2;
      const pxPerMm   = canvas.width / contentW;
      const pageHpx   = contentH * pxPerMm;

      let pageStart = 0;
      let pageIdx   = 0;
      const safety  = 50;
      while (pageStart < canvas.height - 1) {
        const target = pageStart + pageHpx - safety;
        let pageEnd  = canvas.height;
        for (let i = breakYs.length - 1; i >= 0; i--) {
          if (breakYs[i] > pageStart + 100 && breakYs[i] <= target) {
            pageEnd = breakYs[i];
            break;
          }
        }
        if (pageEnd === canvas.height && canvas.height - pageStart > pageHpx) {
          pageEnd = pageStart + Math.floor(pageHpx);
        }

        const sliceH = pageEnd - pageStart;
        const slice  = document.createElement("canvas");
        slice.width  = canvas.width;
        slice.height = sliceH;
        const ctx    = slice.getContext("2d")!;
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, slice.width, slice.height);
        ctx.drawImage(canvas, 0, -pageStart);
        const imgData = slice.toDataURL("image/png");
        const imgHmm  = sliceH / pxPerMm;

        if (pageIdx > 0) pdf.addPage();
        pdf.addImage(imgData, "PNG", margin, margin, contentW, imgHmm);
        pageIdx++;
        pageStart = pageEnd;
      }

      return pdf;
    } finally {
      if (document.body.contains(container)) document.body.removeChild(container);
      if (restoreStyleSheets) {
        try {
          restoreStyleSheets();
        } catch {}
      }
    }
  };

  // Exportar PDF — descarga directa
  const handleExportPDF = async () => {
    setExportingPDF(true);
    try {
      const pdf = await generatePDFInstance();
      if (pdf) {
        const sanitizedFilename = `Cotizacion_${quote.id.replace(/[^a-zA-Z0-9_-]/g, "_")}.pdf`;
        pdf.save(sanitizedFilename);
      }
    } catch (err) {
      console.error("Error generando PDF:", err);
      alert("Error al generar PDF: " + (err instanceof Error ? err.message : String(err)));
    } finally {
      setExportingPDF(false);
    }
  };

  // Enviar Correo (Generar .eml y descargar para abrir en Outlook)
  const [sendingEmail, setSendingEmail] = useState(false);
  const handleSendEmailEML = async () => {
    setSendingEmail(true);
    try {
      const pdf = await generatePDFInstance();
      if (!pdf) throw new Error("No se pudo generar el PDF");

      // Obtener el PDF como string Base64 sin prefijo URI
      const pdfDataUri = pdf.output("datauristring");
      const base64Index = pdfDataUri.indexOf("base64,");
      if (base64Index === -1) throw new Error("Error al convertir PDF a base64");
      const pdfBase64 = pdfDataUri.substring(base64Index + 7);

      const toEmail = client?.contacts?.[0]?.email || client?.email || "";
      const emailSubject = `Cotización de tu vehículo Pompeyo Carrasco - Cotización N° ${quote.id}`;
      const pdfFilename = `Cotizacion_${quote.id.replace(/[^a-zA-Z0-9_-]/g, "_")}.pdf`;

      // Armar el diseño HTML corporativo para el cuerpo
      const fmt = (v: number) => new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", minimumFractionDigits: 0 }).format(v);
      const amountVal = typeof quote.amount === "string" 
        ? parseFloat(quote.amount.replace(/[^0-9]/g, "")) 
        : parseFloat(String(quote.amount));
      const todayStr = new Date().toLocaleDateString("es-CL", { day: "2-digit", month: "long", year: "numeric" });

      const htmlBody = `
<html>
<body style="margin: 0; padding: 0; font-family: Arial, sans-serif; background-color: #f4f7fc;">
  <table width="100%" border="0" cellspacing="0" cellpadding="0" style="background-color: #f4f7fc; padding: 20px 0;">
    <tr>
      <td align="center">
        <table width="600" border="0" cellspacing="0" cellpadding="0" style="background-color: #ffffff; border-radius: 12px; overflow: hidden; border: 1px solid #e2e8f0; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.1);">
          <!-- Header -->
          <tr>
            <td style="background-color: #004de6; padding: 24px; text-align: center;">
              <h1 style="color: #ffffff; margin: 0; font-size: 24px; font-weight: bold; letter-spacing: 0.5px;">POMPEYO CARRASCO</h1>
              <p style="color: #93c5fd; margin: 4px 0 0; font-size: 12px; text-transform: uppercase; letter-spacing: 1px;">Empresas y Flotas</p>
            </td>
          </tr>
          <!-- Body -->
          <tr>
            <td style="padding: 32px;">
              <h2 style="color: #004de6; font-size: 20px; font-weight: bold; margin: 0 0 8px;">Cotización de tu vehículo</h2>
              <p style="color: #64748b; font-size: 13px; margin: 0 0 24px;">Fecha: ${todayStr}</p>
              
              <p style="color: #1e293b; font-size: 14px; line-height: 1.7; margin: 0 0 20px;">
                Estimado/a <strong>${client?.name || quote.client}</strong>,
              </p>
              <p style="color: #1e293b; font-size: 14px; line-height: 1.7; margin: 0 0 20px;">
                Junto con saludar, le hacemos llegar la cotización formal correspondiente al folio <strong>${quote.id}</strong> para su proyecto de flota.
              </p>
              
              <!-- Resumen -->
              <div style="background-color: #f0f4ff; border: 1px solid #dbeafe; border-radius: 10px; padding: 20px; margin: 0 0 24px;">
                <table width="100%" style="font-size: 14px; color: #1e293b; border-collapse: collapse;">
                  <tr>
                    <td style="padding: 6px 0; font-weight: bold; color: #64748b;">Folio de Cotización</td>
                    <td style="padding: 6px 0; text-align: right; font-weight: bold;">${quote.id}</td>
                  </tr>
                  <tr>
                    <td style="padding: 6px 0; font-weight: bold; color: #64748b;">Vehículos Cotizados</td>
                    <td style="padding: 6px 0; text-align: right;">${quote.vehicles} unidades</td>
                  </tr>
                  <tr style="border-top: 1px solid #dbeafe;">
                    <td style="padding: 10px 0 0; font-weight: bold; color: #004de6; font-size: 16px;">Total Bruto</td>
                    <td style="padding: 10px 0 0; text-align: right; font-weight: bold; color: #004de6; font-size: 16px;">${fmt(amountVal)}</td>
                  </tr>
                </table>
              </div>
              
              <p style="color: #1e293b; font-size: 14px; line-height: 1.7; margin: 0 0 24px;">
                Adjunto a este correo encontrará el documento PDF oficial con el detalle completo de equipamiento, precios unitarios, bonificaciones y condiciones comerciales generales.
              </p>
              
              <p style="color: #1e293b; font-size: 14px; line-height: 1.7; margin: 0 0 24px;">
                Quedamos atentos a sus comentarios y consultas para avanzar con su solicitud.
              </p>
            </td>
          </tr>
          <!-- Footer -->
          <tr>
            <td style="background-color: #0f172a; padding: 24px 32px; color: #94a3b8; font-size: 12px;">
              <table width="100%" border="0" cellspacing="0" cellpadding="0">
                <tr>
                  <td>
                    <p style="margin: 0 0 4px; color: #ffffff; font-weight: bold; font-size: 13px;">${sellerName}</p>
                    <p style="margin: 0 0 2px; color: #94a3b8;">${sellerPosition}</p>
                    <p style="margin: 0 0 2px; color: #94a3b8;">Email: ${sellerEmail}</p>
                  </td>
                  <td align="right" style="vertical-align: bottom;">
                    <p style="margin: 0 0 4px; color: #ffffff; font-weight: bold; font-size: 13px;">Pompeyo Carrasco SpA</p>
                    <p style="margin: 0; color: #64748b;">Departamento de Flotas B2B</p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
      `.trim();

      // Construcción del contenido del archivo EML
      const boundary = "----=_NextPart_" + Math.random().toString(36).substring(2);
      const encodedSubject = "=?utf-8?B?" + btoa(unescape(encodeURIComponent(emailSubject))) + "?=";

      const emlLines = [
        "X-Unsent: 1",
        `To: ${toEmail}`,
        `Subject: ${encodedSubject}`,
        "MIME-Version: 1.0",
        `Content-Type: multipart/mixed; boundary="${boundary}"`,
        "",
        `--${boundary}`,
        'Content-Type: text/html; charset="utf-8"',
        "Content-Transfer-Encoding: base64",
        "",
        btoa(unescape(encodeURIComponent(htmlBody))),
        "",
        `--${boundary}`,
        `Content-Type: application/pdf; name="${pdfFilename}"`,
        `Content-Disposition: attachment; filename="${pdfFilename}"`,
        "Content-Transfer-Encoding: base64",
        "",
        pdfBase64,
        "",
        `--${boundary}--`
      ];

      const emlContent = emlLines.join("\r\n");
      const blob = new Blob([emlContent], { type: "message/rfc822" });
      const blobUrl = URL.createObjectURL(blob);

      // Crear un elemento de descarga temporal
      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = `Cotizacion_${quote.id.replace(/[^a-zA-Z0-9_-]/g, "_")}.eml`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(blobUrl);

    } catch (err) {
      console.error("Error al generar correo EML:", err);
      alert("Error al generar correo: " + (err instanceof Error ? err.message : String(err)));
    } finally {
      setSendingEmail(false);
    }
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
      className="fixed inset-0 z-50 flex flex-col justify-start items-center p-4 sm:p-6 md:p-8 bg-slate-950/85 backdrop-blur-md overflow-y-auto print:p-0 print:bg-white print:static animate-in fade-in duration-300"
    >
      {/* Barra de herramientas — oculta en impresión */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex items-center justify-between gap-3 w-full max-w-[800px] bg-dark-surface border border-dark-border px-5 py-3 rounded-2xl mb-6 shadow-xl print:hidden animate-in slide-in-from-top-4 duration-300"
      >
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-semibold text-white flex items-center gap-2 whitespace-nowrap truncate">
            <span className="w-2 h-2 rounded-full bg-corporate-blue animate-pulse shrink-0"></span>
            Vista Previa · Cotización PDF
          </h3>
          <p className="text-xs text-slate-400 mt-0.5 truncate">
            Folio: <span className="text-slate-200 font-bold">{quote.id}</span>
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handlePrint}
            className="flex items-center gap-1.5 bg-slate-800 hover:bg-corporate-blue text-slate-200 hover:text-white font-semibold py-2 px-3 rounded-lg text-xs transition-all duration-200 border border-slate-700 hover:border-corporate-blueDark cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            Imprimir
          </button>

          <button
            type="button"
            onClick={handleExportPDF}
            disabled={exportingPDF}
            className="flex items-center gap-1.5 bg-slate-800 hover:bg-corporate-orange text-slate-200 hover:text-white font-semibold py-2 px-3 rounded-lg text-xs transition-all duration-200 border border-slate-700 hover:border-corporate-orangeDark cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {exportingPDF ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
            {exportingPDF ? "Generando..." : "Exportar PDF"}
          </button>

          <button
            type="button"
            onClick={handleSendEmailEML}
            disabled={sendingEmail}
            className="flex items-center gap-1.5 bg-corporate-blue hover:bg-corporate-blueDark text-white font-bold py-2 px-3.5 rounded-lg text-xs transition-all duration-200 border border-corporate-blue hover:border-corporate-blueDark cursor-pointer shadow-lg shadow-blue-500/20 disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {sendingEmail ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Mail className="w-3.5 h-3.5" />}
            {sendingEmail ? "Generando Correo..." : "Enviar Correo"}
          </button>

          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 bg-slate-800 hover:bg-red-600 hover:text-white rounded-lg border border-slate-700 transition-all duration-200 shrink-0 cursor-pointer"
            title="Cerrar Previsualización"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* ── Documento de cotización ── */}
      <div
        onClick={(e) => e.stopPropagation()}
        ref={printAreaRef}
        id="quote-print-area"
        className="bg-white text-slate-900 border border-slate-200 rounded-xl shadow-2xl p-10 sm:p-12 w-full max-w-[800px] font-sans text-sm mx-auto block quote-container-print print:border-none print:shadow-none print:p-0 print:m-0 print:w-full print:static"
      >

        {/* ══ SECCIÓN SUPERIOR — flujo natural (sin flex-grow) ══ */}
        <div className="space-y-8 print:space-y-3">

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
                Mesa Central: 600 006 1300 | flotas@pompeyo.cl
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
                  <div className="flex justify-between">
                    <span>Estado:</span>
                    <span className="font-semibold text-corporate-blue">{quote.status}</span>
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
                  <span className="font-medium text-slate-400">Dirección:</span> {client?.address || "Av. Vitacura 4325, Las Condes"}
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
              </div>
            </div>

            {/* QR dinámico — mailto del ejecutivo conectado */}
            <div className="md:col-span-1 flex flex-col items-center justify-center border-l border-slate-100 pl-4 md:pl-2">
              <QRCodeSVG value={sellerQrUrl} size={76} />
              <div className="mt-2 text-center flex items-center justify-center gap-1.5 bg-corporate-blue text-white font-semibold py-1 px-2.5 rounded text-[9px] uppercase tracking-wider shadow">
                <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-ping"></span>
                Contacta a tu Vendedor
              </div>
            </div>
          </div>

          {/* Tabla de vehículos cotizados */}
          <div>
            <h5 className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-3 break-after-avoid">
              Detalle de Flota Cotizada
            </h5>
            <div className="border border-slate-200 rounded-xl overflow-hidden shadow-sm">
              <table className="w-full text-left text-[10px] border-collapse" style={{ tableLayout: "fixed" }}>
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-normal text-[9px]">
                    <th className="px-0.5 py-1.5 text-left" style={{ width: "5%" }}>Cant</th>
                    <th className="px-1 py-1.5 text-left" style={{ width: "22%" }}>Descripción</th>
                    <th className="px-0.5 py-1.5 text-right" style={{ width: "10%" }}>P. Lista</th>
                    <th className="px-0.5 py-1.5 text-right" style={{ width: "9%" }}>Descuento</th>
                    <th className="px-0.5 py-1.5 text-right" style={{ width: "9%" }}>Bono F&amp;I</th>
                    <th className="px-0.5 py-1.5 text-right" style={{ width: "11%" }}>Unit. Neto</th>
                    <th className="px-0.5 py-1.5 text-right" style={{ width: "11%" }}>Unit. Bruto</th>
                    <th className="px-0.5 py-1.5 text-right" style={{ width: "11%" }}>Total Neto</th>
                    <th className="px-0.5 py-1.5 text-right" style={{ width: "12%" }}>Total Bruto</th>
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
                      const description = [v.marca, v.modelo].filter(Boolean).join(" ") || v.tipoVehiculo || "—";
                      const detail      = [
                        v.anio ? `Año ${v.anio}` : null,
                        v.transmision || null,
                        v.color || null,
                      ].filter(Boolean).join(" · ");
                      return (
                        <tr key={v.id} className="break-inside-avoid">
                          <td className="px-0.5 py-1.5 text-left font-bold text-slate-800">{v.cantidad}</td>
                          <td className="px-1 py-1.5 print:py-0.5 truncate-text text-left">
                            <div className="font-semibold text-slate-800 text-[9px] truncate">{description}</div>
                            {detail && <div className="text-slate-500 mt-0.5 text-[8px] truncate" title={detail}>{detail}</div>}
                          </td>
                          <td className="px-0.5 py-1.5 text-right">{formatCurrency(listaNet)}</td>
                          <td className="px-0.5 py-1.5 text-right text-red-600">{descNet > 0 ? `-${formatCurrency(descNet)}` : "—"}</td>
                          <td className="px-0.5 py-1.5 text-right text-red-600">{bonoNet > 0 ? `-${formatCurrency(bonoNet)}` : "—"}</td>
                          <td className="px-0.5 py-1.5 text-right font-semibold text-slate-800">{formatCurrency(unitNet)}</td>
                          <td className="px-0.5 py-1.5 text-right font-semibold text-slate-800">{formatCurrency(unitBruto)}</td>
                          <td className="px-0.5 py-1.5 text-right font-semibold text-slate-900">{formatCurrency(totalNet)}</td>
                          <td className="px-0.5 py-1.5 text-right font-bold text-slate-900">{formatCurrency(totalBruto)}</td>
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
                        <td className="px-0.5 py-1 text-right text-slate-600">{formatCurrency(accNet)}</td>
                        <td className="px-0.5 py-1 text-right text-slate-600">—</td>
                        <td className="px-0.5 py-1 text-right text-slate-600">—</td>
                        <td className="px-0.5 py-1 text-right text-slate-600">{formatCurrency(accNet)}</td>
                        <td className="px-0.5 py-1 text-right text-slate-600">{formatCurrency(accBruto)}</td>
                        <td className="px-0.5 py-1 text-right text-slate-600">{formatCurrency(accTotalNet)}</td>
                        <td className="px-0.5 py-1 text-right text-slate-600">{formatCurrency(accTotalBruto)}</td>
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
        <div className="quote-bottom-section mt-6 space-y-0">

          {/* Condiciones comerciales + totales */}
          <div className="quote-grid-2 grid grid-cols-1 md:grid-cols-2 gap-8 print:gap-2 pt-4 print:pt-1 print-avoid-break">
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
                  <span>Crédito Directo Pompeyo Carrasco / Leasing Financiero.</span>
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
          <div className="pt-6 print:pt-2 border-t border-slate-100 print-avoid-break">
            <div className="grid grid-cols-2 gap-8 print:gap-4 text-center text-xs pb-8 print:pb-3">
              <div className="flex flex-col items-center">
                <div className="w-40 border-b border-slate-300 h-16 print:h-8 mb-2 print:mb-1"></div>
                <span className="font-semibold text-slate-700">{sellerName}</span>
                <span className="text-slate-400">{sellerPosition}</span>
                <span className="text-slate-400">Pompeyo Carrasco SpA</span>
              </div>
              <div className="flex flex-col items-center">
                <div className="w-40 border-b border-slate-300 h-16 print:h-8 mb-2 print:mb-1"></div>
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
    </div>
  );
}
