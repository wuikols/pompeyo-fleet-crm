"use client";

import React, { useState, useEffect } from "react";
import { Plus, Edit2, Trash2, FileText, CheckCircle2, Clock, XCircle, AlertCircle, FileDown, RefreshCcw, Loader2 } from "lucide-react";
import { createPortal } from "react-dom";
import { useAuth } from "@/context/AuthContext";
import { FnIPDFDocument } from "./FnIPDF";

const formatCurrency = (val: number | string) => {
  if (val === 0 || !val) return "$ 0";
  const num = typeof val === "string" ? parseInt(val.replace(/\D/g, ""), 10) : val;
  if (isNaN(num)) return "$ 0";
  return "$ " + new Intl.NumberFormat("es-CL").format(num);
};

const parseCurrency = (val: string) => {
  const num = parseInt(val.replace(/\D/g, ""), 10);
  return isNaN(num) ? 0 : num;
};

export default function FnITab({ clientId }: { clientId: string }) {
  const { user } = useAuth();
  const [simulations, setSimulations] = useState<any[]>([]);
  const [vehicles, setVehicles] = useState<any[]>([]);
  const [client, setClient] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [exportingPdfId, setExportingPdfId] = useState<string | null>(null);

  const initialForm = {
    projectId: "",
    quoteVehicleId: "",
    financiera: "Santander Consumer",
    tipoCredito: "Convencional",
    estadoAprobacion: "En Evaluación",
    esCompraPara: false,
    compraParaRut: "",
    compraParaNombre: "",
    montoSolicitado: 0,
    adicionales: 0,
    montoAprobado: 0,
    montoAFinanciar: 0,
    montoCredito: 0,
    pie: 0,
    piePorcentaje: 0,
    tasaInteres: 0,
    cae: 0,
    plazo: 36,
    valorCuota: 0,
    fechaPrimerPago: "",
    incluyeSeguro: false,
    segurosAsociados: "",
    ejecutivoFi: "",
    observaciones: "",
  };
  const [formData, setFormData] = useState<any>(initialForm);

  const fetchSimulations = async () => {
    try {
      const res = await fetch(`/api/clients/${clientId}/fni`);
      if (res.ok) {
        const data = await res.json();
        setSimulations(data);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const fetchVehicles = async () => {
    try {
      const res = await fetch(`/api/clients/${clientId}/fni/vehicles`);
      if (res.ok) {
        const data = await res.json();
        setVehicles(data);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const fetchClient = async () => {
    try {
      const res = await fetch(`/api/clients/${clientId}`);
      if (res.ok) {
        const data = await res.json();
        setClient(data);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const loadData = async () => {
    setLoading(true);
    await Promise.all([fetchSimulations(), fetchVehicles(), fetchClient()]);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, [clientId]);

  const handleRutBlur = async (e: React.FocusEvent<HTMLInputElement>) => {
    const val = e.target.value.trim();
    if (!val) return;
    try {
      const res = await fetch(`/api/clients?rut=${encodeURIComponent(val)}`);
      if (res.ok) {
        const data = await res.json();
        if (data && data.length > 0 && data[0].name) {
          setFormData((prev: any) => ({ ...prev, compraParaNombre: data[0].name }));
        }
      }
    } catch (e) {
      console.error(e);
    }
  };

  // Genera el PDF con @react-pdf/renderer — mismo diseño corporativo que QuotePDF
  const generatePDF = async (sim: any) => {
    setExportingPdfId(sim.id);
    try {
      const { pdf } = await import("@react-pdf/renderer");

      // Logo como data URL (fetch desde public/, igual que QuotePDFPreviewModal)
      let logoDataUrl: string | undefined;
      try {
        const res = await fetch("/flotas-logo-1.png");
        const blob = await res.blob();
        logoDataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result as string);
          reader.onerror = reject;
          reader.readAsDataURL(blob);
        });
      } catch { /* sin logo fallback */ }

      const doc = (
        <FnIPDFDocument
          sim={sim}
          client={client}
          sellerName={user?.name}
          sellerPosition={user?.position}
          sellerEmail={user?.email}
          sellerPhone={user?.phone}
          logoDataUrl={logoDataUrl}
        />
      );

      // Timeout de 30s: react-pdf puede colgar en ciertos entornos
      const blob = await Promise.race([
        pdf(doc).toBlob(),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error("Tiempo de espera agotado al generar PDF.")), 30_000)
        ),
      ]);

      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const nombreArchivo = `Cotizacion_Credito_${[sim.quoteVehicle?.marca, sim.quoteVehicle?.modelo].filter(Boolean).join("_")}`
        .replace(/[^a-zA-Z0-9_-]/g, "_");
      a.download = `${nombreArchivo}.pdf`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    } catch (err) {
      console.error("Error generando PDF F&I:", err);
      alert("Error al generar PDF: " + (err instanceof Error ? err.message : String(err)));
    } finally {
      setExportingPdfId(null);
    }
  };

  const handlePiePctChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const pctNum = parseFloat(e.target.value) || 0;
    const monto = formData.montoSolicitado || 0;
    const adicionales = formData.adicionales || 0;
    const totalBase = monto + adicionales;
    const amt = Math.round(totalBase * (pctNum / 100));
    setFormData({ ...formData, piePorcentaje: e.target.value, pie: amt, montoAFinanciar: totalBase - amt });
  };

  const handlePieAmtChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const amt = parseCurrency(e.target.value);
    const monto = formData.montoSolicitado || 0;
    const adicionales = formData.adicionales || 0;
    const totalBase = monto + adicionales;
    const pct = totalBase > 0 ? Number(((amt / totalBase) * 100).toFixed(2)) : 0;
    setFormData({ ...formData, pie: amt, piePorcentaje: pct, montoAFinanciar: totalBase - amt });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const url = editingId ? `/api/fni/${editingId}` : `/api/fni`;
      const method = editingId ? "PATCH" : "POST";
      
      const payload = { ...formData };
      delete payload.projectId;
      delete payload.piePorcentaje;
      
      if (!payload.esCompraPara) {
        payload.compraParaRut = null;
        payload.compraParaNombre = null;
      }
      delete payload.esCompraPara;
      
      // Convert number fields explicitly
      const numberFields = ["montoSolicitado", "adicionales", "montoAprobado", "montoAFinanciar", "montoCredito", "pie", "tasaInteres", "cae", "plazo", "valorCuota"];
      numberFields.forEach(field => {
        payload[field] = Number(payload[field]) || 0;
      });

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        setIsModalOpen(false);
        setEditingId(null);
        setFormData(initialForm);
        fetchSimulations();
      } else {
        const errData = await res.json().catch(() => ({}));
        alert(`Error al guardar: ${errData.error || res.statusText}`);
      }
    } catch (error) {
      console.error("Error saving simulation:", error);
      alert("Error saving simulation");
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("¿Eliminar esta cotización de crédito?")) return;
    try {
      const res = await fetch(`/api/fni/${id}`, { method: "DELETE" });
      if (res.ok) fetchSimulations();
    } catch (e) {
      console.error(e);
    }
  };

  const handleEdit = (sim: any) => {
    setEditingId(sim.id);
    setFormData({
      projectId: sim.quoteVehicle?.quote?.projectId || "",
      quoteVehicleId: sim.quoteVehicleId,
      financiera: sim.financiera,
      tipoCredito: sim.tipoCredito,
      estadoAprobacion: sim.estadoAprobacion,
      esCompraPara: !!sim.compraParaRut,
      compraParaRut: sim.compraParaRut || "",
      compraParaNombre: sim.compraParaNombre || "",
      montoSolicitado: sim.montoSolicitado,
      adicionales: sim.adicionales || 0,
      montoAprobado: sim.montoAprobado,
      montoAFinanciar: sim.montoAFinanciar,
      montoCredito: sim.montoCredito,
      pie: sim.pie,
      piePorcentaje: (sim.montoSolicitado + (sim.adicionales || 0)) > 0 ? Number(((sim.pie / (sim.montoSolicitado + (sim.adicionales || 0))) * 100).toFixed(2)) : 0,
      tasaInteres: sim.tasaInteres,
      cae: sim.cae,
      plazo: sim.plazo,
      valorCuota: sim.valorCuota,
      fechaPrimerPago: sim.fechaPrimerPago ? sim.fechaPrimerPago.slice(0, 10) : "",
      incluyeSeguro: sim.incluyeSeguro,
      segurosAsociados: sim.segurosAsociados || "",
      ejecutivoFi: sim.ejecutivoFi || "",
      observaciones: sim.observaciones || "",
    });
    setIsModalOpen(true);
  };

  const fmt = (val: number) => new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP" }).format(val);

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "Aprobado":
      case "Aprobación Instantánea":
      case "Cursado":
        return <span className="px-2 py-1 bg-green-500/10 text-green-400 border border-green-500/20 rounded text-[10px] uppercase font-bold tracking-wider">{status}</span>;
      case "Rechazado":
      case "Caducado":
        return <span className="px-2 py-1 bg-red-500/10 text-red-400 border border-red-500/20 rounded text-[10px] uppercase font-bold tracking-wider">{status}</span>;
      default:
        return <span className="px-2 py-1 bg-yellow-500/10 text-yellow-400 border border-yellow-500/20 rounded text-[10px] uppercase font-bold tracking-wider">{status}</span>;
    }
  };

  if (loading) {
    return <div className="text-center py-10 text-slate-500">Cargando datos de F&I...</div>;
  }

  return (
    <div className="animate-in fade-in duration-200">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-bold text-slate-300 uppercase tracking-wider">Seguimiento F&I</h3>
        <button
          onClick={() => {
            setEditingId(null);
            setFormData(initialForm);
            setIsModalOpen(true);
          }}
          className="text-xs font-bold text-white bg-corporate-blue hover:bg-corporate-blueDark px-4 py-2 rounded-lg transition-colors flex items-center gap-1.5"
        >
          <Plus className="w-3.5 h-3.5" /> Nueva Cotización de Crédito
        </button>
      </div>

      {simulations.length === 0 ? (
        <div className="py-12 text-center border border-dashed border-dark-border rounded-xl">
          <FileText className="w-8 h-8 text-slate-600 mx-auto mb-2" />
          <p className="text-sm text-slate-500">No hay cotizaciones de crédito registradas para este cliente.</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-dark-border text-left">
                <th className="pb-3 px-2 text-xs font-bold text-slate-400 uppercase text-left">Vehículo / Proyecto</th>
                <th className="pb-3 px-2 text-xs font-bold text-slate-400 uppercase text-left">Financiera</th>
                <th className="pb-3 px-2 text-xs font-bold text-slate-400 uppercase text-left">Estado Solicitud</th>
                <th className="pb-3 px-2 text-xs font-bold text-slate-400 uppercase text-left">Pie</th>
                <th className="pb-3 px-2 text-xs font-bold text-slate-400 uppercase text-left">M. Financiado</th>
                <th className="pb-3 px-2 text-xs font-bold text-slate-400 uppercase text-left">Cuota</th>
                <th className="pb-3 px-2 text-xs font-bold text-slate-400 uppercase text-left">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {simulations.map((sim) => (
                <tr key={sim.id} className="border-b border-dark-border/30 hover:bg-dark-surface/40 transition-colors">
                  <td className="py-3 px-2 text-left">
                    <p className="text-white font-semibold">{sim.quoteVehicle?.marca} {sim.quoteVehicle?.modelo}</p>
                    <p className="text-[10px] text-slate-400">{sim.quoteVehicle?.quote?.project?.name} ({sim.quoteVehicle?.quote?.folio})</p>
                  </td>
                  <td className="py-3 px-2 text-slate-200 font-medium text-left">{sim.financiera}</td>
                  <td className="py-3 px-2 text-left">{getStatusBadge(sim.estadoAprobacion)}</td>
                  <td className="py-3 px-2 text-slate-300 text-left">{fmt(sim.pie)}</td>
                  <td className="py-3 px-2 text-white font-medium text-left">{fmt(sim.montoAFinanciar)}</td>
                  <td className="py-3 px-2 text-corporate-blue font-bold text-left">{fmt(sim.valorCuota)} <span className="text-[10px] font-normal text-slate-400">x{sim.plazo}</span></td>
                  <td className="py-3 px-2">
                    <div className="flex gap-1">
                      <button onClick={() => generatePDF(sim)} disabled={exportingPdfId === sim.id} className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-700 rounded-lg transition-colors disabled:opacity-50" title="Descargar PDF">
                        {exportingPdfId === sim.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileDown className="w-4 h-4" />}
                      </button>
                      <button onClick={() => handleEdit(sim)} className="p-1.5 text-slate-400 hover:text-corporate-blueLight hover:bg-corporate-blue/10 rounded-lg transition-colors" title="Editar">
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button onClick={() => handleDelete(sim.id)} className="p-1.5 text-slate-400 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors" title="Eliminar">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {isModalOpen && typeof document !== "undefined" && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-dark-surface border border-dark-border rounded-2xl w-full max-w-[90vw] xl:max-w-7xl flex flex-col shadow-2xl max-h-[95vh]">
            <div className="flex items-center justify-between p-5 border-b border-dark-border">
              <h2 className="text-lg font-bold flex items-center gap-2" style={{ color: 'var(--heading-text)' }}>
                <FileText className="w-5 h-5 text-corporate-blueLight" />
                {editingId ? "Editar Cotización de Crédito" : "Nueva Cotización de Crédito"}
              </h2>
              <button onClick={() => setIsModalOpen(false)} className="p-1 rounded-md transition-colors hover:bg-slate-500/10" style={{ color: 'var(--muted-text)' }}>
                <XCircle className="w-5 h-5" />
              </button>
            </div>
            
            <form onSubmit={handleSubmit} className="p-5 overflow-y-auto custom-scrollbar flex-1">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                
                {/* ---------------- COLUMNA IZQUIERDA ---------------- */}
                <div className="flex flex-col gap-4">
                  
                  <div>
                    <label className="text-xs font-bold uppercase tracking-wider block mb-1" style={{ color: 'var(--muted-text)' }}>Proyecto Asociado *</label>
                    <select
                      required
                      value={formData.projectId || ""}
                      onChange={(e) => {
                        setFormData({ ...formData, projectId: e.target.value, quoteVehicleId: "" });
                      }}
                      className="w-full bg-dark-bg border border-dark-border rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-corporate-blue outline-none"
                      style={{ color: 'var(--input-text)' }}
                    >
                      <option value="">-- Seleccionar Proyecto --</option>
                      {Array.from(new Map(vehicles.map(v => [v.quote?.project?.id, v.quote?.project])).values()).filter(Boolean).map((p: any) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  
                  <div>
                    <label className="text-xs font-bold uppercase tracking-wider block mb-1" style={{ color: 'var(--muted-text)' }}>Vehículo Asociado *</label>
                    <select
                      required
                      value={formData.quoteVehicleId}
                      onChange={(e) => {
                        const vId = e.target.value;
                        const selectedV = vehicles.find(v => v.id === vId);
                        const bruto = selectedV ? Math.round((selectedV.precioUnitarioNet || 0) * 1.19) : 0;
                        const adicionales = formData.adicionales || 0;
                        const totalBase = bruto + adicionales;
                        const currentPct = Number(formData.piePorcentaje) || 0;
                        const newPie = Math.round(totalBase * (currentPct / 100));
                        setFormData({ ...formData, quoteVehicleId: vId, montoSolicitado: bruto, pie: newPie, montoAFinanciar: totalBase - newPie });
                      }}
                      className="w-full bg-dark-bg border border-dark-border rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-corporate-blue outline-none disabled:opacity-50"
                      style={{ color: 'var(--input-text)' }}
                      disabled={!formData.projectId}
                    >
                      <option value="">-- Seleccionar Vehículo --</option>
                      {vehicles.filter(v => v.quote?.project?.id === formData.projectId).map(v => (
                        <option key={v.id} value={v.id}>
                          {v.marca} {v.modelo} [Folio: {v.quote?.folio}]
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-bold uppercase tracking-wider block mb-1" style={{ color: 'var(--muted-text)' }}>Institución Financiera</label>
                    <select value={formData.financiera} onChange={(e) => setFormData({ ...formData, financiera: e.target.value })} className="w-full bg-dark-bg border border-dark-border rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-corporate-blue outline-none" style={{ color: 'var(--input-text)' }}>
                      <option>Santander Consumer</option>
                      <option>Forum</option>
                      <option>Tanner</option>
                      <option>Nuevo Capital</option>
                      <option>Global</option>
                      <option>Banco Falabella</option>
                      <option>Autofin</option>
                      <option>Mundo Crédito</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-bold uppercase tracking-wider block mb-1" style={{ color: 'var(--muted-text)' }}>Tipo de Crédito</label>
                    <select value={formData.tipoCredito} onChange={(e) => setFormData({ ...formData, tipoCredito: e.target.value })} className="w-full bg-dark-bg border border-dark-border rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-corporate-blue outline-none" style={{ color: 'var(--input-text)' }}>
                      <option>Convencional</option>
                      <option>Inteligente</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-bold uppercase tracking-wider block mb-1" style={{ color: 'var(--muted-text)' }}>Estado de Solicitud</label>
                    <select value={formData.estadoAprobacion} onChange={(e) => setFormData({ ...formData, estadoAprobacion: e.target.value })} className="w-full bg-dark-bg border border-dark-border rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-corporate-blue outline-none" style={{ color: 'var(--input-text)' }}>
                      <option>En Evaluación</option>
                      <option>Aprobado</option>
                      <option>Aprobación Instantánea</option>
                      <option>Rechazado</option>
                      <option>Cursado</option>
                      <option>Caducado</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-bold uppercase tracking-wider block mb-1" style={{ color: 'var(--muted-text)' }}>Ejecutivo F&I</label>
                    <input type="text" value={formData.ejecutivoFi} onChange={(e) => setFormData({ ...formData, ejecutivoFi: e.target.value })} className="w-full bg-dark-bg border border-dark-border rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-corporate-blue outline-none" style={{ color: 'var(--input-text)' }} placeholder="Nombre ejecutivo" />
                  </div>

                  <div className="border border-dark-border rounded-lg p-3 bg-dark-bg/50">
                    <label className="flex items-center gap-2 text-sm font-bold cursor-pointer" style={{ color: 'var(--input-text)' }}>
                      <input type="checkbox" checked={formData.esCompraPara} onChange={(e) => setFormData({ ...formData, esCompraPara: e.target.checked })} className="rounded border-dark-border bg-dark-bg text-corporate-blue focus:ring-corporate-blue" />
                      Compra Para (Tercero)
                    </label>
                    {formData.esCompraPara && (
                      <div className="grid grid-cols-1 gap-3 mt-3">
                        <div>
                          <label className="text-[10px] font-bold uppercase block mb-1" style={{ color: 'var(--muted-text)' }}>RUT</label>
                          <input type="text" value={formData.compraParaRut} onChange={(e) => setFormData({ ...formData, compraParaRut: e.target.value })} onBlur={handleRutBlur} className="w-full bg-dark-bg border border-dark-border rounded px-2 py-1.5 text-xs focus:ring-1 focus:ring-corporate-blue outline-none" style={{ color: 'var(--input-text)' }} placeholder="Ej: 76.123.456-7" />
                        </div>
                        <div>
                          <label className="text-[10px] font-bold uppercase block mb-1" style={{ color: 'var(--muted-text)' }}>Nombre / Razón Social</label>
                          <input type="text" value={formData.compraParaNombre} onChange={(e) => setFormData({ ...formData, compraParaNombre: e.target.value })} className="w-full bg-dark-bg border border-dark-border rounded px-2 py-1.5 text-xs focus:ring-1 focus:ring-corporate-blue outline-none" style={{ color: 'var(--input-text)' }} placeholder="Nombre" />
                        </div>
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="text-xs font-bold uppercase tracking-wider block mb-1" style={{ color: 'var(--muted-text)' }}>Valor Vehículo</label>
                    <input type="text" value={formatCurrency(formData.montoSolicitado)} onChange={(e) => {
                      const newVal = parseCurrency(e.target.value);
                      const adicionales = formData.adicionales || 0;
                      const totalBase = newVal + adicionales;
                      const currentPct = Number(formData.piePorcentaje) || 0;
                      const newPie = Math.round(totalBase * (currentPct / 100));
                      setFormData({ ...formData, montoSolicitado: newVal, pie: newPie, montoAFinanciar: totalBase - newPie });
                    }} className="w-full bg-dark-bg border border-dark-border rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-corporate-blue outline-none" style={{ color: 'var(--input-text)' }} />
                  </div>

                  <div>
                    <label className="text-xs font-bold uppercase tracking-wider block mb-1" style={{ color: 'var(--muted-text)' }}>Adicionales</label>
                    <input type="text" value={formatCurrency(formData.adicionales)} onChange={(e) => {
                      const newAdic = parseCurrency(e.target.value);
                      const monto = formData.montoSolicitado || 0;
                      const totalBase = monto + newAdic;
                      const currentPct = Number(formData.piePorcentaje) || 0;
                      const newPie = Math.round(totalBase * (currentPct / 100));
                      setFormData({ ...formData, adicionales: newAdic, pie: newPie, montoAFinanciar: totalBase - newPie });
                    }} className="w-full bg-dark-bg border border-dark-border rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-corporate-blue outline-none" style={{ color: 'var(--input-text)' }} />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-xs font-bold uppercase tracking-wider block mb-1" style={{ color: 'var(--muted-text)' }}>Pie (%)</label>
                      <input type="number" step="0.01" value={formData.piePorcentaje} onChange={handlePiePctChange} className="w-full bg-dark-bg border border-dark-border rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-corporate-blue outline-none" style={{ color: 'var(--input-text)' }} />
                    </div>
                    <div>
                      <label className="text-xs font-bold uppercase tracking-wider block mb-1" style={{ color: 'var(--muted-text)' }}>Pie ($)</label>
                      <input type="text" value={formatCurrency(formData.pie)} onChange={handlePieAmtChange} className="w-full bg-dark-bg border border-dark-border rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-corporate-blue outline-none" style={{ color: 'var(--input-text)' }} />
                    </div>
                  </div>

                </div>

                {/* ---------------- COLUMNA DERECHA ---------------- */}
                <div className="flex flex-col gap-4">

                  <div>
                    <label className="text-xs font-bold uppercase tracking-wider block mb-1" style={{ color: 'var(--muted-text)' }}>Monto a Financiar</label>
                    <input type="text" value={formatCurrency(formData.montoAFinanciar)} onChange={(e) => setFormData({ ...formData, montoAFinanciar: parseCurrency(e.target.value) })} className="w-full bg-dark-bg border border-dark-border rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-corporate-blue outline-none" style={{ color: 'var(--input-text)' }} />
                  </div>

                  <div>
                    <label className="text-xs font-bold uppercase tracking-wider block mb-1" style={{ color: 'var(--muted-text)' }}>Monto Aprobado</label>
                    <input type="text" value={formatCurrency(formData.montoAprobado)} onChange={(e) => setFormData({ ...formData, montoAprobado: parseCurrency(e.target.value) })} className="w-full bg-dark-bg border border-dark-border rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-corporate-blue outline-none" style={{ color: 'var(--input-text)' }} />
                  </div>

                  <div>
                    <label className="text-xs font-bold uppercase tracking-wider block mb-1" style={{ color: 'var(--muted-text)' }}>Monto de Crédito (Total)</label>
                    <input type="text" value={formatCurrency(formData.montoCredito)} onChange={(e) => setFormData({ ...formData, montoCredito: parseCurrency(e.target.value) })} className="w-full bg-dark-bg border border-dark-border rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-corporate-blue outline-none" style={{ color: 'var(--input-text)' }} />
                  </div>

                  <div>
                    <label className="text-xs font-bold uppercase tracking-wider block mb-1" style={{ color: 'var(--muted-text)' }}>Tasa de Interés (%)</label>
                    <input type="number" step="0.01" value={formData.tasaInteres} onChange={(e) => setFormData({ ...formData, tasaInteres: e.target.value })} className="w-full bg-dark-bg border border-dark-border rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-corporate-blue outline-none" style={{ color: 'var(--input-text)' }} />
                  </div>

                  <div>
                    <label className="text-xs font-bold uppercase tracking-wider block mb-1" style={{ color: 'var(--muted-text)' }}>% CAE</label>
                    <input type="number" step="0.01" value={formData.cae} onChange={(e) => setFormData({ ...formData, cae: e.target.value })} className="w-full bg-dark-bg border border-dark-border rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-corporate-blue outline-none" style={{ color: 'var(--input-text)' }} />
                  </div>

                  <div>
                    <label className="text-xs font-bold uppercase tracking-wider block mb-1" style={{ color: 'var(--muted-text)' }}>Plazo (meses)</label>
                    <input type="number" value={formData.plazo} onChange={(e) => setFormData({ ...formData, plazo: e.target.value })} className="w-full bg-dark-bg border border-dark-border rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-corporate-blue outline-none" style={{ color: 'var(--input-text)' }} />
                  </div>

                  <div>
                    <label className="text-xs font-bold uppercase tracking-wider block mb-1" style={{ color: 'var(--muted-text)' }}>Valor Cuota</label>
                    <input type="text" value={formatCurrency(formData.valorCuota)} onChange={(e) => setFormData({ ...formData, valorCuota: parseCurrency(e.target.value) })} className="w-full bg-dark-bg border border-dark-border rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-corporate-blue outline-none" style={{ color: 'var(--input-text)' }} />
                  </div>

                  <div>
                    <label className="text-xs font-bold uppercase tracking-wider block mb-1" style={{ color: 'var(--muted-text)' }}>Fecha Primer Pago</label>
                    <input type="date" value={formData.fechaPrimerPago} onChange={(e) => setFormData({ ...formData, fechaPrimerPago: e.target.value })} className="w-full bg-dark-bg border border-dark-border rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-corporate-blue outline-none" style={{ color: 'var(--input-text)' }} />
                  </div>

                  <div>
                    <label className="flex items-center gap-2 text-sm font-medium cursor-pointer mb-1" style={{ color: 'var(--input-text)' }}>
                      <input type="checkbox" checked={formData.incluyeSeguro} onChange={(e) => setFormData({ ...formData, incluyeSeguro: e.target.checked })} className="rounded border-dark-border bg-dark-bg text-corporate-blue focus:ring-corporate-blue" />
                      Incluye Seguros
                    </label>
                    {formData.incluyeSeguro && (
                      <input type="text" value={formData.segurosAsociados} onChange={(e) => setFormData({ ...formData, segurosAsociados: e.target.value })} className="w-full bg-dark-bg border border-dark-border rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-corporate-blue outline-none" style={{ color: 'var(--input-text)' }} placeholder="Detalle de seguros (Desgravamen, Cesantía, Vehículo, etc.)" />
                    )}
                  </div>

                  <div>
                    <label className="text-xs font-bold uppercase tracking-wider block mb-1" style={{ color: 'var(--muted-text)' }}>Observaciones</label>
                    <textarea rows={3} value={formData.observaciones} onChange={(e) => setFormData({ ...formData, observaciones: e.target.value })} className="w-full bg-dark-bg border border-dark-border rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-corporate-blue outline-none resize-none" style={{ color: 'var(--input-text)' }} placeholder="Condiciones especiales, motivos de rechazo, etc." />
                  </div>

                </div>

              </div>
              
              <div className="mt-6 flex justify-end gap-3 pt-4 border-t border-dark-border">
                <button type="button" onClick={() => setIsModalOpen(false)} className="px-4 py-2 text-sm font-medium transition-colors hover:bg-slate-500/10 rounded-lg" style={{ color: 'var(--muted-text)' }}>Cancelar</button>
                <button type="submit" className="px-4 py-2 bg-corporate-blue hover:bg-corporate-blueDark text-white rounded-lg text-sm font-bold transition-colors">Guardar Cotización</button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
