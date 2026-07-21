/**
 * PrintableQuote.tsx
 *
 * Uses ReactDOM.createPortal to render the printable content DIRECTLY on <body>
 * inside a div#print-portal. This is the ONLY way to ensure the CSS rule
 * `body > *:not(#print-portal) { display: none }` works — because the portal
 * is a true direct child of <body>, not nested inside ThemeProvider/Main/etc.
 * 
 * Consolidates the premium A4 design identical to QuotePDFPreviewModal.tsx.
 */

"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { QRCodeSVG } from "qrcode.react";

interface PrintableQuoteProps {
  project: any;
  vehicles: any[];
  accessories: any[];
  conditions: any;
  client: any;
  seller: any;
  triggerPrint?: boolean;
  onPrinted?: () => void;
}

export default function PrintableQuote({
  project,
  vehicles = [],
  accessories = [],
  conditions,
  client,
  seller,
  triggerPrint = false,
  onPrinted,
}: PrintableQuoteProps) {
  const [portalContainer, setPortalContainer] = useState<HTMLElement | null>(null);

  // Initialize or fetch the print-portal element on body
  useEffect(() => {
    let el = document.getElementById("print-portal");
    if (!el) {
      el = document.createElement("div");
      el.id = "print-portal";
      el.style.display = "none"; // hidden in normal web view
      document.body.appendChild(el);
    }
    setPortalContainer(el);
  }, []);

  // Print execution lifecycle hook
  useEffect(() => {
    if (triggerPrint && portalContainer) {
      // Force display to block so print context catches it
      const originalDisplay = portalContainer.style.display;
      portalContainer.style.display = "block";

      // Give 300ms for React render and browser layout calculations to finalize
      const timer = setTimeout(() => {
        window.print();
        // Hide portal again
        portalContainer.style.display = originalDisplay;
        // Notify parent that printing is completed
        if (onPrinted) {
          onPrinted();
        }
      }, 300);

      return () => clearTimeout(timer);
    }
  }, [triggerPrint, portalContainer, onPrinted]);

  if (!portalContainer) return null;

  // Formatting utilities
  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat("es-CL", {
      style: "currency",
      currency: "CLP",
      minimumFractionDigits: 0
    }).format(val);
  };

  const cleanPhone = (phone: string) => {
    if (!phone) return "";
    return phone.replace(/\D/g, "");
  };

  const whatsappUrl = seller?.phone
    ? `https://wa.me/${cleanPhone(seller.phone)}`
    : "https://wa.me/56988776655";

  // Calculations for dynamic totals
  const totalVehiclesBruto = vehicles.reduce((a, v) => a + (v.totalLineaBruto || 0), 0);
  const totalAccessoriesBruto = accessories.reduce((a, acc) => a + (acc.totalBruto || 0), 0);
  
  const totalAmount = totalVehiclesBruto + totalAccessoriesBruto;
  const netAmount = Math.round(totalAmount / 1.19);
  const vatAmount = totalAmount - netAmount;

  const quoteDate = project?.date || new Date().toLocaleDateString("es-CL", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric"
  }).replace(/\//g, "-");

  const quoteValidity = conditions?.fechaValidez || "31-05-2026";
  const quoteStatus = project?.statusLabel || project?.status || "Vigente";

  const content = (
    <div className="w-full bg-white dark:bg-white text-slate-900 font-sans p-10 print:p-0 print:block print:min-h-0 min-h-[1130px] flex flex-col justify-between quote-container-print" style={{ fontSize: "12px", lineHeight: "1.5" }}>
      <div className="space-y-6 print:space-y-2">
        
        {/* Encabezado Corporativo */}
        <div className="flex justify-between items-start pb-4 print:pb-2 border-b-2 border-slate-100">
          <div>
            <div className="relative mb-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/flotas-logo-1.png"
                alt="Pompeyo Carrasco Flotas Logo"
                className="h-12 w-auto object-contain"
              />
            </div>
            <p className="text-[10px] text-slate-500 leading-relaxed max-w-[320px]">
              <strong>Pompeyo Carrasco SpA</strong><br />
              RUT: 81.318.700-0<br />
              Casa Matriz: Avenida Irarrázaval 965, Ñuñoa, Santiago<br />
              Sucursal Flotas: Avda Salvador 2288, Ñuñoa<br />
              Mesa Central: 600 006 1300 | flotaspro@pompeyo.cl
            </p>
          </div>

          <div className="text-right">
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 print:p-2 inline-block text-left min-w-[200px]">
              <h4 className="text-[9px] font-medium text-slate-400 uppercase tracking-wider mb-0.5">Cotización Corporativa</h4>
              <div className="text-base font-semibold text-slate-800 tracking-tight mb-1.5">FOLIO: {project?.id || "N/A"}</div>
              <div className="space-y-0.5 text-[10px] text-slate-600">
                <div className="flex justify-between">
                  <span>Fecha Emisión:</span>
                  <span className="font-bold text-slate-800">{quoteDate}</span>
                </div>
                <div className="flex justify-between">
                  <span>Fecha Validez:</span>
                  <span className="font-bold text-slate-800">{quoteValidity}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Información del Cliente, Ejecutivo y Código QR de WhatsApp */}
        <div className="grid grid-cols-3 gap-4 print:gap-2 bg-slate-50/50 rounded-xl p-4 print:p-2 border border-slate-100 items-center">
          <div className="border-r border-slate-100 pr-2">
            <h5 className="text-[9px] font-medium text-slate-400 uppercase tracking-wider mb-1">Datos del Cliente</h5>
            <div className="space-y-0.5">
              <div className="font-semibold text-xs text-slate-800 leading-tight truncate">{client?.name}</div>
              <div className="text-[10px] text-slate-600">
                <span className="font-medium text-slate-400">RUT:</span> {client?.rut || "N/A"}
              </div>
              <div className="text-[10px] text-slate-600 truncate">
                <span className="font-medium text-slate-400">Dirección:</span> {client?.address || "N/A"}
              </div>
              <div className="text-[10px] text-slate-600 truncate">
                <span className="font-medium text-slate-400">Comuna:</span> {client?.comuna || "N/A"}
              </div>
              <div className="text-[10px] text-slate-600 truncate">
                <span className="font-medium text-slate-400">Región:</span> {client?.region || "N/A"}
              </div>
            </div>
          </div>

          <div className="pr-2">
            <h5 className="text-[9px] font-medium text-slate-400 uppercase tracking-wider mb-1">Contacto Comercial</h5>
            <div className="space-y-0.5 text-[10px] text-slate-600">
              <div>
                <span className="font-medium text-slate-400">Ejecutivo:</span> {seller?.name || "Maikol Administrador"}
              </div>
              <div className="truncate">
                <span className="font-medium text-slate-400">Email:</span> {seller?.email || "flotaspro@pompeyo.cl"}
              </div>
              <div>
                <span className="font-medium text-slate-400">Celular:</span> {seller?.phone || "+56 9 8877 6655"}
              </div>
            </div>
          </div>

          <div className="flex flex-col items-center justify-center border-l border-slate-100 pl-2">
            <QRCodeSVG value={whatsappUrl} size={64} />
            <div className="mt-1 text-center bg-blue-600 text-white font-bold py-0.5 px-2 rounded text-[8px] uppercase tracking-wider shadow">
              Contacta a tu Vendedor
            </div>
          </div>
        </div>

        {/* Vehículos Cotizados */}
        {vehicles.length > 0 && (
          <div>
            <h5 className="text-[9px] font-medium text-slate-400 uppercase tracking-wider mb-2">Detalle de Flota Cotizada</h5>
            <div className="border border-slate-200 rounded-xl overflow-hidden shadow-sm" style={{ overflow: "hidden" }}>
              <table className="w-full text-left text-[10px] border-collapse" style={{ tableLayout: "fixed" }}>
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-normal text-[9px]">
                    <th className="px-0.5 py-1.5 text-left" style={{ width: "5%" }}>Cant</th>
                    <th className="px-1 py-1.5 text-left" style={{ width: "22%" }}>Descripción</th>
                    <th className="px-0.5 py-1.5 text-right" style={{ width: "10%" }}>P. Lista</th>
                    <th className="px-0.5 py-1.5 text-right" style={{ width: "9%" }}>Dscto.</th>
                    <th className="px-0.5 py-1.5 text-right" style={{ width: "9%" }}>Bono F&amp;I</th>
                    <th className="px-0.5 py-1.5 text-right" style={{ width: "11%" }}>Unit. Neto</th>
                    <th className="px-0.5 py-1.5 text-right" style={{ width: "11%" }}>Unit. Bruto</th>
                    <th className="px-0.5 py-1.5 text-right" style={{ width: "11%" }}>Total Neto</th>
                    <th className="px-0.5 py-1.5 text-right" style={{ width: "12%" }}>Total Bruto</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {vehicles.map((v, idx) => {
                    // precioLista ya es neto (precioSinIva del Excel) — NO dividir por 1.19
                    const listaNet   = v.precioLista || 0;
                    const descNet    = v.descuentoTotal$ || 0;
                    const bonoNet    = v.bonoFinanciamiento || 0;
                    const unitNet    = v.valorUniNeto || Math.max(0, listaNet - descNet - bonoNet);
                    const unitBruto  = Math.round(unitNet * 1.19);
                    const lineNet    = v.totalLineaNeto || unitNet * (v.cantidad || 1);
                    const lineBruto  = v.totalLineaBruto || Math.round(lineNet * 1.19);

                    return (
                      <tr key={v.id || idx}>
                        <td className="px-0.5 py-1.5 text-left font-bold text-slate-800">{v.cantidad}</td>
                        <td className="px-1 py-1.5 print:py-0.5 truncate-text text-left">
                          <div className="font-semibold text-slate-800 text-[9px] truncate">{v.marca} {v.modelo}</div>
                          {v.anio && <div className="text-slate-500 mt-0.5 text-[8px]">Año {v.anio}</div>}
                        </td>
                        <td className="px-0.5 py-1.5 text-right">{formatCurrency(listaNet)}</td>
                        <td className="px-0.5 py-1.5 text-right text-red-600">{descNet > 0 ? `-${formatCurrency(descNet)}` : "—"}</td>
                        <td className="px-0.5 py-1.5 text-right text-red-600">{bonoNet > 0 ? `-${formatCurrency(bonoNet)}` : "—"}</td>
                        <td className="px-0.5 py-1.5 text-right font-semibold text-slate-800">{formatCurrency(unitNet)}</td>
                        <td className="px-0.5 py-1.5 text-right font-semibold text-slate-800">{formatCurrency(unitBruto)}</td>
                        <td className="px-0.5 py-1.5 text-right font-semibold text-slate-900">{formatCurrency(lineNet)}</td>
                        <td className="px-0.5 py-1.5 text-right font-bold text-slate-900">{formatCurrency(lineBruto)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Accesorios y Servicios */}
        {accessories.length > 0 && (
          <div>
            <h5 className="text-[9px] font-medium text-slate-400 uppercase tracking-wider mb-2">Accesorios, Mantenciones y Documentos</h5>
            <div className="border border-slate-200 rounded-xl overflow-hidden shadow-sm">
              <table className="w-full text-left text-[10px] border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-medium uppercase tracking-wider">
                    <th className="px-3 py-2">Descripción</th>
                    <th className="px-3 py-2 text-center">Cant</th>
                    <th className="px-3 py-2 text-right">Precio Unit. Neto</th>
                    <th className="px-3 py-2 text-right">Total Neto</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {accessories.map((a, idx) => {
                    const priceNet = a.precioUniNeto || Math.round((a.precioUnitarioBruto || 0) / 1.19);
                    const totalNet = priceNet * (a.cantidad || 1);

                    return (
                      <tr key={a.id || idx}>
                        <td className="px-3 py-2.5 font-semibold text-slate-800">{a.descripcion}</td>
                        <td className="px-3 py-2.5 text-center text-slate-800">{a.cantidad}</td>
                        <td className="px-3 py-2.5 text-right">{formatCurrency(priceNet)}</td>
                        <td className="px-3 py-2.5 text-right font-semibold text-slate-900">{formatCurrency(totalNet)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Condiciones Comerciales y Cuadro de Totales */}
        <div className="grid grid-cols-2 gap-4 print:gap-2 pt-2 print-avoid-break">
          <div className="space-y-3">
            <h5 className="text-[9px] font-medium text-slate-400 uppercase tracking-wider">Condiciones Generales</h5>
            <div className="space-y-1.5 text-[10px] text-slate-600">
              <div className="flex gap-2">
                <span className="font-bold text-slate-700 min-w-[100px]">Plazo de Entrega:</span>
                <span>{conditions?.plazoEntrega || "Inmediata a la confirmación de orden de compra."}</span>
              </div>
              <div className="flex gap-2">
                <span className="font-bold text-slate-700 min-w-[100px]">Lugar de Entrega:</span>
                <span>{conditions?.lugarEntrega || "Avda Salvador 2288, Ñuñoa (Flotas Pompeyo)."}</span>
              </div>
              <div className="flex gap-2">
                <span className="font-bold text-slate-700 min-w-[100px]">Garantía Oficial:</span>
                <span>{conditions?.garantia || "3 años o 100.000 kilómetros (lo que ocurra primero)."}</span>
              </div>
              <div className="flex gap-2">
                <span className="font-bold text-slate-700 min-w-[100px]">Forma de Pago:</span>
                <span>{conditions?.formaPago || "Por definir"}</span>
              </div>
              {conditions?.comentario && (
                <div className="text-[9px] text-slate-400 italic pt-1 border-t border-slate-100">
                  * {conditions.comentario}
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-col justify-end items-end">
            <div className="w-full max-w-[240px] bg-slate-50 border border-slate-200 rounded-xl p-3 print:p-2 space-y-1.5 print:space-y-1">
              <div className="flex justify-between text-[10px] text-slate-500">
                <span>Subtotal Neto:</span>
                <span className="font-semibold text-slate-800">{formatCurrency(netAmount)}</span>
              </div>
              <div className="flex justify-between text-[10px] text-slate-500">
                <span>IVA (19%):</span>
                <span className="font-semibold text-slate-800">{formatCurrency(vatAmount)}</span>
              </div>
              <div className="border-t border-slate-200 my-0.5 pt-1 flex flex-col gap-1 text-slate-900">
                <div className="flex justify-between">
                  <span className="font-bold text-[10px] text-slate-700">TOTAL NETO:</span>
                  <span className="font-bold text-[10px] text-slate-800">{formatCurrency(netAmount)}</span>
                </div>
                <div className="flex justify-between border-t border-slate-200/60 pt-1">
                  <span className="font-bold text-xs text-blue-700">TOTAL BRUTO:</span>
                  <span className="font-bold text-sm text-blue-600">{formatCurrency(totalAmount)}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

      </div>

      {/* Firmas & Footer A4 */}
      <div className="pt-6 print:pt-3 border-t border-slate-100 mt-6 print:mt-3 shrink-0 print-avoid-break">
        <div className="grid grid-cols-2 gap-4 text-center text-[10px] pb-4">
          <div className="flex flex-col items-center">
            <div className="w-32 border-b border-slate-300 h-10 mb-1"></div>
            <span className="font-bold text-slate-700">{seller?.name || "Maikol Administrador"}</span>
            <span className="text-slate-400 text-[9px]">{seller?.role || "Jefe de Flotas B2B"}</span>
            <span className="text-slate-400 text-[9px]">Pompeyo Carrasco SpA</span>
          </div>
          <div className="flex flex-col items-center">
            <div className="w-32 border-b border-slate-300 h-10 mb-1"></div>
            <span className="font-bold text-slate-700">Aceptación de Cliente</span>
            <span className="text-slate-400 text-[9px]">Firma y RUT del Representante</span>
            <span className="text-slate-400 text-[9px] truncate max-w-[150px]">{client?.name}</span>
          </div>
        </div>

        <div className="text-center text-[9px] text-slate-400 border-t border-slate-100 pt-2 leading-normal">
          Este documento constituye una propuesta técnica y comercial formal emitida por Pompeyo Carrasco SpA. Para concretar su orden de compra, por favor remita este documento firmado digitalmente o en físico junto a su orden de compra respectiva.
        </div>
      </div>
    </div>
  );

  const tramitesVehicles = vehicles.filter((v) => v.calcConfig?.tramites?.total > 0);
  const tramitesContent = tramitesVehicles.length > 0 ? (
    <div className="w-full bg-white dark:bg-white text-slate-900 font-sans p-10 print:p-0 print:block print:break-before-page quote-container-print" style={{ fontSize: "12px", lineHeight: "1.5" }}>
      <div className="flex justify-between items-start pb-4 print:pb-2 border-b-2 border-slate-100 mb-6">
        <div>
          <div className="relative mb-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/flotas-logo-1.png" alt="Pompeyo Carrasco Flotas Logo" className="h-12 w-auto object-contain" />
          </div>
        </div>
        <div className="text-right">
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 print:p-2 inline-block text-left min-w-[200px]">
            <h4 className="text-[9px] font-medium text-slate-400 uppercase tracking-wider mb-0.5">Anexo de Cotización</h4>
            <div className="text-base font-semibold text-slate-800 tracking-tight">Detalle de Trámites</div>
          </div>
        </div>
      </div>
      
      <h3 className="text-base font-bold text-slate-800 mb-4">Resumen de Trámites e Impuestos por Vehículo</h3>
      
      <div className="space-y-4">
        {tramitesVehicles.map((v, i) => {
          const t = v.calcConfig.tramites;
          return (
            <div key={i} className="bg-slate-50 border border-slate-200 rounded-xl p-4">
              <h4 className="text-sm font-bold text-slate-800 mb-3">
                {v.cantidad}x {v.marca} {v.modelo} {v.version || ""}
              </h4>
              <div className="grid grid-cols-2 gap-6 text-xs text-slate-600">
                <div>
                  <h5 className="font-bold text-slate-700 border-b border-slate-200 pb-1 mb-2">Impuestos (TMDP)</h5>
                  <div className="flex justify-between mb-1">
                    <span>Permiso de Circulación</span>
                    <span>{formatCurrency(t.permisoFinal)}</span>
                  </div>
                  <div className="flex justify-between mb-1">
                    <span>Impuesto Verde</span>
                    <span>{formatCurrency(t.impVerdeFinal)}</span>
                  </div>
                </div>
                <div>
                  <h5 className="font-bold text-slate-700 border-b border-slate-200 pb-1 mb-2">Trámites Operacionales</h5>
                  <div className="flex justify-between mb-1">
                    <span>Contrato TAG</span>
                    <span>{formatCurrency(t.contratoTag)}</span>
                  </div>
                  <div className="flex justify-between mb-1">
                    <span>Inscripción RNVM</span>
                    <span>{formatCurrency(t.inscripcion)}</span>
                  </div>
                  <div className="flex justify-between mb-1">
                    <span>Seguro Obligatorio (SOAP)</span>
                    <span>{formatCurrency(t.soap)}</span>
                  </div>
                  <div className="flex justify-between mb-1">
                    <span>Gestión Administrativa</span>
                    <span>{formatCurrency(t.tramites)}</span>
                  </div>
                </div>
              </div>
              <div className="flex justify-between items-center border-t border-slate-200 mt-4 pt-3">
                <span className="font-bold text-slate-700">Total Trámites por Unidad:</span>
                <span className="font-bold text-sm text-blue-600">{formatCurrency(t.total)}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  ) : null;

  return createPortal(
    <>
      {content}
      {tramitesContent}
    </>,
    portalContainer
  );
}
