"use client";

import { use, useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";

const fmt = (v: number) =>
  new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP" }).format(v);

const DEFAULT_CONDITIONS = {
  formaPago: "Contado",
  plazoEntrega: "30 días hábiles",
  garantia: "Garantía de fábrica",
  validez: "15 días",
  fechaValidez: "",
  notas: "",
};

export default function PublicQuotePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch(`/api/quotes/public/${id}`)
      .then(r => r.json())
      .then(d => {
        if (d.error) setError(d.error);
        else setData(d);
      })
      .catch(() => setError("No se pudo cargar la cotización."));
  }, [id]);

  // Auto-print removed — user clicks the button to download/print

  if (error) {
    return (
      <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "Arial, sans-serif", background: "#f4f7fc" }}>
        <div style={{ background: "#fff", borderRadius: 12, padding: "48px 40px", textAlign: "center", boxShadow: "0 4px 24px rgba(0,0,0,0.08)" }}>
          <p style={{ color: "#ef4444", fontWeight: "bold", fontSize: 18, margin: "0 0 8px" }}>Cotización no encontrada</p>
          <p style={{ color: "#64748b", fontSize: 14 }}>{error}</p>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "Arial, sans-serif", background: "#f4f7fc" }}>
        <p style={{ color: "#64748b" }}>Cargando cotización...</p>
      </div>
    );
  }

  const quotes = Array.isArray(data.quotes) ? data.quotes : [];
  const preliminar = quotes.find((q: any) => q.kind === "PRELIMINAR");
  const final = quotes.find((q: any) => q.kind === "FINAL");
  const active = final ?? preliminar;
  const client = data.client || {};
  const seller = client.creator || {};

  let vehicles: any[] = [];
  let conditions: any = DEFAULT_CONDITIONS;
  try {
    vehicles = active?.vehicles ? JSON.parse(active.vehicles) : [];
  } catch {}
  try {
    const cj = active?.conditionsJson ? JSON.parse(active.conditionsJson) : {};
    conditions = { ...DEFAULT_CONDITIONS, ...(cj.conditions || cj) };
  } catch {}

  const folio = active?.folio || preliminar?.folio || "COT-BORRADOR";
  const totalBruto = vehicles.reduce((s: number, v: any) => s + (v.precioFinal ?? v.precioLista ?? 0) * (v.cantidad ?? 1), 0);
  const today = new Date().toLocaleDateString("es-CL", { day: "2-digit", month: "long", year: "numeric" });

  // QR apunta a WhatsApp del vendedor con mensaje pre-cargado
  const sellerPhone = (seller.phone || "").replace(/\D/g, "");
  const waMessage = encodeURIComponent(`Hola ${seller.name || "ejecutivo"}, tengo dudas con la cotización N° ${folio}`);
  const qrUrl = sellerPhone ? `https://wa.me/${sellerPhone}?text=${waMessage}` : "";

  return (
    <>
      {/* Screen: print button */}
      <div className="print-hidden" style={{ background: "#004de6", padding: "12px 24px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <img src="/actualizar-color-azul-a-blanco.png" alt="Pompeyo" style={{ height: 36 }} />
        <button
          onClick={() => window.print()}
          style={{ background: "#ff5c00", color: "#fff", border: "none", borderRadius: 8, padding: "10px 24px", fontWeight: "bold", fontSize: 14, cursor: "pointer" }}
        >
          ⬇ Descargar / Imprimir PDF
        </button>
      </div>

      {/* Printable quote — A4 */}
      <div id="quote-print" style={{ fontFamily: "Arial, Helvetica, sans-serif", maxWidth: 800, margin: "0 auto", background: "#fff", padding: "0 0 40px" }}>

        {/* Header */}
        <div className="px-5 py-6 sm:px-10 sm:py-7" style={{ background: "#004de6", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <img src="/actualizar-color-azul-a-blanco.png" alt="Pompeyo Carrasco Empresas y Flotas" style={{ height: 40 }} className="sm:h-12" />
          <div style={{ textAlign: "right", color: "rgba(255,255,255,0.85)", fontSize: 13 }}>
            <p style={{ margin: "0 0 2px", color: "#fff", fontWeight: "bold", fontSize: 15 }}>COTIZACIÓN</p>
            <p style={{ margin: "0 0 2px" }}>{folio}</p>
            <p style={{ margin: 0 }}>{today}</p>
          </div>
        </div>

        <div className="px-5 py-6 sm:px-10 sm:py-8">
          {/* Client + Project */}
          <div className="flex flex-col sm:flex-row gap-4 sm:gap-6 mb-7">
            <div className="flex-1" style={{ background: "#f8fafc", borderRadius: 10, padding: "16px 20px", border: "1px solid #e2e8f0" }}>
              <p style={{ margin: "0 0 6px", fontSize: 11, fontWeight: "bold", color: "#94a3b8", textTransform: "uppercase", letterSpacing: "0.05em" }}>Cliente</p>
              <p style={{ margin: "0 0 4px", fontWeight: "bold", fontSize: 16, color: "#0f172a" }}>{client.name}</p>
              {client.rut && <p style={{ margin: "0 0 2px", fontSize: 13, color: "#64748b" }}>RUT: {client.rut}</p>}
              {client.region && <p style={{ margin: 0, fontSize: 13, color: "#64748b" }}>{client.comuna}, {client.region}</p>}
            </div>
            <div className="flex-1" style={{ background: "#f0f4ff", borderRadius: 10, padding: "16px 20px", border: "1px solid #dbeafe" }}>
              <p style={{ margin: "0 0 6px", fontSize: 11, fontWeight: "bold", color: "#94a3b8", textTransform: "uppercase", letterSpacing: "0.05em" }}>Proyecto</p>
              <p style={{ margin: "0 0 4px", fontWeight: "bold", fontSize: 16, color: "#004de6" }}>{data.name}</p>
              <p style={{ margin: "0 0 2px", fontSize: 13, color: "#64748b" }}>Folio: {folio}</p>
              <p style={{ margin: 0, fontSize: 13, color: "#64748b" }}>Fecha: {today}</p>
            </div>
          </div>

          {/* Vehicles table */}
          <p style={{ margin: "0 0 10px", fontSize: 11, fontWeight: "bold", color: "#94a3b8", textTransform: "uppercase", letterSpacing: "0.05em" }}>Detalle de Vehículos</p>
          <div className="overflow-x-auto mb-7 print:overflow-visible">
          <table style={{ width: "100%", minWidth: 640, borderCollapse: "collapse", fontSize: 13 }}>
            <thead>
              <tr style={{ background: "#0f172a", color: "#fff" }}>
                {["#", "Marca", "Modelo / Versión", "Año", "Color", "Cant.", "P. Lista", "Desc.", "P. Final"].map(h => (
                  <th key={h} style={{ padding: "10px 8px", textAlign: ["P. Lista", "Desc.", "P. Final", "Cant."].includes(h) ? "right" : "left", fontWeight: "bold", fontSize: 11, letterSpacing: "0.03em" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {vehicles.map((v: any, i: number) => (
                <tr key={i} style={{ background: i % 2 === 0 ? "#f8fafc" : "#fff", borderBottom: "1px solid #e2e8f0" }}>
                  <td style={{ padding: "9px 8px", color: "#64748b" }}>{i + 1}</td>
                  <td style={{ padding: "9px 8px", fontWeight: "bold", color: "#0f172a" }}>{v.marca}</td>
                  <td style={{ padding: "9px 8px" }}>
                    <span style={{ color: "#0f172a" }}>{v.modelo}</span>
                    <br /><span style={{ fontSize: 11, color: "#94a3b8" }}>{v.version}</span>
                  </td>
                  <td style={{ padding: "9px 8px", color: "#64748b" }}>{v.anio}</td>
                  <td style={{ padding: "9px 8px", color: "#64748b" }}>{v.color || "—"}</td>
                  <td style={{ padding: "9px 8px", textAlign: "right", fontWeight: "bold" }}>{v.cantidad}</td>
                  <td style={{ padding: "9px 8px", textAlign: "right", color: "#64748b" }}>{fmt(v.precioLista ?? 0)}</td>
                  <td style={{ padding: "9px 8px", textAlign: "right", color: "#ef4444" }}>-{fmt(v.descuento ?? 0)}</td>
                  <td style={{ padding: "9px 8px", textAlign: "right", fontWeight: "bold", color: "#004de6" }}>{fmt((v.precioFinal ?? v.precioLista ?? 0) * (v.cantidad ?? 1))}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr style={{ background: "#004de6", color: "#fff" }}>
                <td colSpan={8} style={{ padding: "12px 8px", fontWeight: "bold", fontSize: 14 }}>TOTAL COTIZACIÓN</td>
                <td style={{ padding: "12px 8px", textAlign: "right", fontWeight: "bold", fontSize: 16 }}>{fmt(totalBruto)}</td>
              </tr>
            </tfoot>
          </table>
          </div>

          {/* Conditions */}
          <div style={{ background: "#f8fafc", borderRadius: 10, padding: "16px 20px", border: "1px solid #e2e8f0", marginBottom: 28 }}>
            <p style={{ margin: "0 0 10px", fontSize: 11, fontWeight: "bold", color: "#94a3b8", textTransform: "uppercase", letterSpacing: "0.05em" }}>Condiciones Comerciales</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5" style={{ fontSize: 13 }}>
              {[
                ["Forma de pago", conditions.formaPago],
                ["Plazo de entrega", conditions.plazoEntrega],
                ["Garantía", conditions.garantia],
                ["Validez oferta", conditions.fechaValidez || conditions.validez],
              ].map(([label, val]) => val ? (
                <div key={label} style={{ display: "flex", gap: 8 }}>
                  <span style={{ color: "#64748b", minWidth: 120 }}>{label}:</span>
                  <span style={{ color: "#0f172a", fontWeight: "500" }}>{val}</span>
                </div>
              ) : null)}
            </div>
            {conditions.notas && (
              <p style={{ margin: "10px 0 0", fontSize: 12, color: "#64748b", fontStyle: "italic" }}>{conditions.notas}</p>
            )}
          </div>

          {/* QR + seller */}
          <div className="flex flex-col sm:flex-row sm:justify-between sm:items-end gap-5">
            <div className="flex-1" style={{ background: "#0f172a", borderRadius: 10, padding: "20px 24px", color: "#94a3b8", fontSize: 12 }}>
              <p style={{ margin: "0 0 4px", color: "#fff", fontWeight: "bold", fontSize: 14 }}>{seller.name || "Ejecutivo Comercial"}</p>
              {seller.position && <p style={{ margin: "0 0 3px" }}>{seller.position}</p>}
              {seller.branchAddress && <p style={{ margin: "0 0 3px" }}>📍 {seller.branchAddress}</p>}
              {seller.phone && <p style={{ margin: "0 0 3px" }}>📱 {seller.phone}</p>}
              {seller.email && <p style={{ margin: 0 }}>✉️ {seller.email}</p>}
            </div>
            {qrUrl && (
              <div style={{ textAlign: "center", flexShrink: 0 }}>
                <QRCodeSVG value={qrUrl} size={90} style={{ display: "block", margin: "0 auto 6px" }} />
                <p style={{ fontSize: 10, color: "#94a3b8", margin: 0 }}>Escanea para contactar al ejecutivo</p>
              </div>
            )}
          </div>
        </div>
      </div>

      <style>{`
        html, body {
          background: #fff !important;
          color: #0f172a !important;
        }
        @media print {
          html, body { margin: 0; background: #fff !important; }
          .print-hidden { display: none !important; }
          #quote-print { max-width: 100%; padding: 0; }
        }
      `}</style>
    </>
  );
}
