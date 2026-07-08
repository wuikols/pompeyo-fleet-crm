"use client";

import React, { useState } from "react";
import {
  BarChart3,
  TrendingUp,
  Download,
  Calendar,
  FileSpreadsheet,
  FileText,
  CheckCircle2,
  Database,
  Users,
  Truck,
  ArrowUpRight,
  ShieldCheck,
  FileCheck,
  Info
} from "lucide-react";

// Mock datasets populated with B2B Chilean Corporate Fleet data
const clientsData = [
  { RUT: "76.120.345-K", "Razon Social": "Transportes Andina SpA", Giro: "Transporte de Carga", Segmento: "Gran Empresa", Region: "Metropolitana", Telefono: "+56987654321", Email: "contacto@transandina.cl", Estado: "Activo" },
  { RUT: "88.940.200-5", "Razon Social": "Constructora San José SpA", Giro: "Construcción y Obras Civiles", Segmento: "Mediana Empresa", Region: "Valparaíso", Telefono: "+56976543210", Email: "adquisiciones@sanjose.cl", Estado: "Activo" },
  { RUT: "77.530.110-3", "Razon Social": "Agrícola Los Maitenes Ltda", Giro: "Agrícola y Exportación", Segmento: "Mediana Empresa", Region: "O'Higgins", Telefono: "+56965432109", Email: "flota@maitenes.cl", Estado: "Activo" },
  { RUT: "96.480.900-2", "Razon Social": "Minera Del Pacífico SpA", Giro: "Extracción y Servicios Mineros", Segmento: "Gran Empresa", Region: "Antofagasta", Telefono: "+56954321098", Email: "abastecimiento@mineradelpacifico.cl", Estado: "Activo" },
  { RUT: "79.880.600-4", "Razon Social": "Servicios Logísticos del Sur SpA", Giro: "Logística y Distribución", Segmento: "Gran Empresa", Region: "Biobío", Telefono: "+56943210987", Email: "operaciones@logisticsur.cl", Estado: "En Revisión" },
  { RUT: "81.318.700-0", "Razon Social": "Pompeyo Carrasco SpA", Giro: "Automotriz y Flotas", Segmento: "Corporativo", Region: "Metropolitana", Telefono: "600 006 1300", Email: "flotaspro@pompeyo.cl", Estado: "Activo" }
];

const quotesData = [
  { Folio: "PCT-4001", Cliente: "Transportes Andina SpA", Vehiculos: 5, Modelo: "Maxus T90 EV Eléctrica", "Neto CLP": 139500000, "Total CLP": 166005000, "Venta Ejecutivo": "Maikol Administrador", "Validez": "2026-06-15", Estado: "Compra real" },
  { Folio: "PCT-4002", Cliente: "Constructora San José SpA", Vehiculos: 3, Modelo: "Toyota Hilux B2B Cargo", "Neto CLP": 68700000, "Total CLP": 81753000, "Venta Ejecutivo": "Maikol Administrador", "Validez": "2026-06-20", Estado: "Vigente" },
  { Folio: "PCT-4003", Cliente: "Agrícola Los Maitenes Ltda", Vehiculos: 8, Modelo: "Hyundai H100 Cargo 2.5D", "Neto CLP": 151200000, "Total CLP": 179928000, "Venta Ejecutivo": "Maikol Administrador", "Validez": "2026-05-30", Estado: "Vigente" },
  { Folio: "PCT-4004", Cliente: "Minera Del Pacífico SpA", Vehiculos: 12, Modelo: "Peugeot Partner Maxi Cargo", "Neto CLP": 226800000, "Total CLP": 269892000, "Venta Ejecutivo": "Maikol Administrador", "Validez": "2026-06-10", Estado: "Compra real" },
  { Folio: "PCT-4005", Cliente: "Servicios Logísticos del Sur SpA", Giro: "Maxus V90 Larga", Vehiculos: 2, "Neto CLP": 55800000, "Total CLP": 66402000, "Venta Ejecutivo": "Maikol Administrador", "Validez": "2026-06-25", Estado: "Vigente" }
];

const pipelineData = [
  { Oportunidad: "Lote Maxus T90 - Transportes Andina", Cliente: "Transportes Andina SpA", Etapa: "Cotizaciones Generadas", Valor: 166005000, Probabilidad: "90%", Ejecutivo: "Maikol Administrador", UltimoContacto: "2026-05-15" },
  { Oportunidad: "Hilux Fleet - Constructora San José", Cliente: "Constructora San José SpA", Etapa: "Cotización Enviada", Valor: 81753000, Probabilidad: "60%", Ejecutivo: "Maikol Administrador", UltimoContacto: "2026-05-16" },
  { Oportunidad: "Renovación H100 - Los Maitenes", Cliente: "Agrícola Los Maitenes Ltda", Etapa: "Reunión Agendada", Valor: 179928000, Probabilidad: "40%", Ejecutivo: "Maikol Administrador", UltimoContacto: "2026-05-12" },
  { Oportunidad: "Partner Fleet Minera - Del Pacífico", Cliente: "Minera Del Pacífico SpA", Etapa: "Cierre Ganado", Valor: 269892000, Probabilidad: "100%", Ejecutivo: "Maikol Administrador", UltimoContacto: "2026-05-14" },
  { Oportunidad: "Logisticsur V90 Fleet", Cliente: "Servicios Logísticos del Sur SpA", Etapa: "Contacto Inicial", Valor: 66402000, Probabilidad: "20%", Ejecutivo: "Maikol Administrador", UltimoContacto: "2026-05-17" }
];

const inventoryData = [
  { SKU: "MAX-T90-EV", Marca: "Maxus", Modelo: "T90 EV Eléctrica 4x2", Categoria: "Camioneta Pick-Up", PrecioNeto: 27900000, Stock: 14, Color: "Gris Grafito", Motor: "Eléctrico 130 kW" },
  { SKU: "TOY-HLX-B2B", Marca: "Toyota", Modelo: "Hilux B2B Edition DX", Categoria: "Camioneta Pick-Up", PrecioNeto: 22900000, Stock: 8, Color: "Blanco Mineral", Motor: "2.4L Turbodiésel" },
  { SKU: "HYU-H100-CRG", Marca: "Hyundai", Modelo: "H100 Cargo Cabina Simple", Categoria: "Vehículo Comercial", PrecioNeto: 18900000, Stock: 21, Color: "Blanco", Motor: "2.5L Diésel CRDi" },
  { SKU: "PEU-PTN-MX", Marca: "Peugeot", Modelo: "Partner Maxi BlueHDi", Categoria: "Furgón de Carga", PrecioNeto: 18900000, Stock: 19, Color: "Gris Platinum", Motor: "1.6L Turbodiésel" },
  { SKU: "MAX-V90-LRG", Marca: "Maxus", Modelo: "V90 Larga Techo Alto", Categoria: "Furgón de Carga", PrecioNeto: 27900000, Stock: 6, Color: "Blanco", Motor: "2.0L Turbodiésel" }
];

const documentsData = [
  { ID: "doc-1", Documento: "Carpeta Tributaria Electrónica (F29/F30)", Categoría: "Financiero", Requerido: "Sí", Estado: "Aprobado", Archivo: "Carpeta_Tributaria_TransAndina_2026.pdf", Fecha: "2026-05-10 14:32" },
  { ID: "doc-2", Documento: "Estatutos de la Sociedad y Constitución", Categoría: "Legal", Requerido: "Sí", Estado: "Aprobado", Archivo: "Escritura_Constitucion_Sencilla.pdf", Fecha: "2026-05-08 09:15" },
  { ID: "doc-3", Documento: "Vigencia de la Sociedad y Personería", Categoría: "Legal", Requerido: "Sí", Estado: "Pendiente", Archivo: "Certificado_Vigencia_Andina_RBR.pdf", Fecha: "2026-05-16 17:45" },
  { ID: "doc-4", Documento: "Cédula de Identidad de Representantes Legales", Categoría: "Legal", Requerido: "Sí", Estado: "Aprobado", Archivo: "CI_Representante_Legal_Andina.pdf", Fecha: "2026-05-09 11:20" },
  { ID: "doc-5", Documento: "E-RUT / Cédula RUT Electrónica de la Empresa", Categoría: "Legal", Requerido: "Sí", Estado: "Aprobado", Archivo: "E-RUT_76120345K.pdf", Fecha: "2026-05-08 09:17" }
];

export default function ReportesPage() {
  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat("es-CL", {
      style: "currency",
      currency: "CLP",
      minimumFractionDigits: 0
    }).format(value);
  };

  const handleExportCSV = (data: any[], filename: string, headers: string[]) => {
    try {
      const bom = "﻿";
      const headerRow = headers.join(";");
      const contentRows = data.map(row =>
        Object.keys(row).map(key => {
          const val = row[key];
          const strVal = typeof val === "number" ? String(val) : String(val ?? "").replace(/"/g, '""').replace(/;/g, ",");
          return `"${strVal}"`;
        }).join(";")
      );

      const csvContent = bom + [headerRow, ...contentRows].join("\r\n");
      const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.setAttribute("href", url);
      link.setAttribute("download", `${filename}_${new Date().toISOString().slice(0, 10)}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      alert(`✅ Archivo Excel (.csv) para "${filename}" descargado exitosamente. Formato optimizado para Microsoft Excel.`);
    } catch (error) {
      console.error("Error exporting to CSV:", error);
    }
  };

  const handleExportPDF = (title: string, headers: string[], rows: any[][]) => {
    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      alert("❌ Por favor permite las ventanas emergentes (pop-ups) en tu navegador para generar el PDF.");
      return;
    }

    const headersHTML = headers.map(h => `
      <th style="background-color: #004de6; color: white; padding: 10px 12px; text-align: left; font-size: 10px; font-weight: 600; border-bottom: 2px solid #003bb3; font-family: sans-serif; text-transform: uppercase; letter-spacing: 0.05em;">${h}</th>
    `).join("");

    const rowsHTML = rows.map((row, idx) => `
      <tr style="background-color: ${idx % 2 === 0 ? '#f8fafc' : '#ffffff'}; border-bottom: 1px solid #e2e8f0;">
        ${row.map(cell => `
          <td style="padding: 9px 12px; font-size: 10px; color: #334155; font-family: sans-serif; max-width: 250px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${cell}</td>
        `).join("")}
      </tr>
    `).join("");

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Reporte Flotas B2B - ${title}</title>
          <style>
            @media print {
              @page { size: letter landscape; margin: 10mm; }
              body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
            }
            body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; margin: 0; padding: 25px; color: #0f172a; background-color: #ffffff; }
            .header-container { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 3px solid #004de6; padding-bottom: 15px; margin-bottom: 20px; }
            .brand-logo { height: 42px; width: auto; }
            .report-title-box { text-align: right; }
            .report-title { font-size: 16px; font-weight: 600; color: #004de6; margin: 0; text-transform: uppercase; letter-spacing: 0.02em; }
            .report-subtitle { font-size: 10px; color: #64748b; margin-top: 4px; }
            .company-info { font-size: 9px; color: #475569; line-height: 1.4; text-align: left; }
            table { width: 100%; border-collapse: collapse; margin-top: 15px; box-shadow: 0 1px 3px rgba(0,0,0,0.02); }
            tr:hover { background-color: #f1f5f9 !important; }
            .footer-info { margin-top: 35px; font-size: 9px; text-align: center; color: #94a3b8; border-top: 1px solid #e2e8f0; padding-top: 15px; line-height: 1.4; }
          </style>
        </head>
        <body>
          <div class="header-container">
            <div>
              <img src="/flotas-logo-1.png" class="brand-logo" onerror="this.src='https://pompeyo.cl/wp-content/uploads/2021/04/Logo-Pompeyo-Carrasco.png'" alt="Pompeyo B2B Flotas" />
              <div class="company-info" style="margin-top: 8px;">
                <strong>Pompeyo Carrasco SpA</strong><br/>
                RUT: 81.318.700-0<br/>
                Casa Matriz: Avenida Irarrázaval 965, Ñuñoa, Santiago<br/>
                Mesa Central: 600 006 1300 | flotaspro@pompeyo.cl
              </div>
            </div>
            <div class="report-title-box">
              <h1 class="report-title">${title}</h1>
              <div class="report-subtitle">
                Fecha Generación: ${new Date().toLocaleDateString('es-CL')} | ${new Date().toLocaleTimeString('es-CL')}<br/>
                Generado por: Maikol Administrador (Jefe de Flotas B2B)<br/>
                Ámbito: Base de Datos Principal CRM
              </div>
            </div>
          </div>
          <table>
            <thead>
              <tr>${headersHTML}</tr>
            </thead>
            <tbody>
              ${rowsHTML}
            </tbody>
          </table>
          <div class="footer-info">
            Este reporte contiene información comercial interna altamente confidencial propiedad de Pompeyo Carrasco SpA.<br/>
            Cualquier reproducción o distribución externa no autorizada está estrictamente regulada bajo términos del Acuerdo de Confidencialidad de Ejecutivos.
          </div>
          <script>
            window.onload = function() {
              setTimeout(function() {
                window.print();
              }, 400);
            }
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-700">

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold text-white tracking-tight flex items-center gap-3">
            <BarChart3 className="text-corporate-blue w-8 h-8" />
            Reportes e Informes Comerciales
          </h1>
          <p className="text-slate-400 mt-1">Exportación de datos de CRM, stock y control de cotizaciones en tiempo real.</p>
        </div>
        <div className="flex items-center gap-2 bg-dark-surface/40 border border-dark-border rounded-xl p-1.5 backdrop-blur-md transition-colors duration-200">
          <span className="flex h-2.5 w-2.5 rounded-full bg-emerald-500 animate-pulse ml-2"></span>
          <span className="text-xs font-semibold text-slate-300 pr-2">Base de Datos Sincronizada</span>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-glass-gradient backdrop-blur-xl border border-dark-border rounded-2xl p-6 shadow-glass hover:border-slate-700/50 transition-all duration-300 group">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-slate-400 text-sm font-medium">Ingresos Flotas Q2 2026</h3>
            <TrendingUp className="w-5 h-5 text-emerald-400 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform duration-250" />
          </div>
          <p className="text-3xl font-semibold text-slate-100">$1.245M CLP</p>
          <div className="mt-4 flex items-center gap-2 text-sm">
            <span className="text-emerald-400 font-bold bg-emerald-500/10 px-2 py-0.5 rounded-md flex items-center gap-0.5">
              +14.5% <ArrowUpRight className="w-3.5 h-3.5" />
            </span>
            <span className="text-slate-500">vs trimestre anterior</span>
          </div>
        </div>

        <div className="bg-glass-gradient backdrop-blur-xl border border-dark-border rounded-2xl p-6 shadow-glass hover:border-slate-700/50 transition-all duration-300 group">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-slate-400 text-sm font-medium">Tasa de Conversión B2B</h3>
            <BarChart3 className="w-5 h-5 text-corporate-blue group-hover:scale-110 transition-transform duration-250" />
          </div>
          <p className="text-3xl font-semibold text-slate-100">28.4%</p>
          <div className="mt-4 flex items-center gap-2 text-sm">
            <span className="text-emerald-400 font-bold bg-emerald-500/10 px-2 py-0.5 rounded-md">
              +2.1%
            </span>
            <span className="text-slate-500">vs meta mensual</span>
          </div>
        </div>

        <div className="bg-glass-gradient backdrop-blur-xl border border-dark-border rounded-2xl p-6 shadow-glass hover:border-slate-700/50 transition-all duration-300 group">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-slate-400 text-sm font-medium">Ciclo Promedio de Venta</h3>
            <Calendar className="w-5 h-5 text-orange-400 group-hover:rotate-6 transition-transform duration-250" />
          </div>
          <p className="text-3xl font-semibold text-slate-100">42 Días</p>
          <div className="mt-4 flex items-center gap-2 text-sm">
            <span className="text-emerald-400 font-bold bg-emerald-500/10 px-2 py-0.5 rounded-md">
              -3 días
            </span>
            <span className="text-slate-500">gracias a automatizaciones</span>
          </div>
        </div>
      </div>

      {/* Centralized Export Manager Panel */}
      <div className="bg-glass-gradient backdrop-blur-2xl border border-dark-border rounded-3xl p-6 md:p-8 shadow-glass space-y-6">
        <div>
          <h2 className="text-xl font-semibold text-white tracking-tight flex items-center gap-2.5">
            <Database className="w-5 h-5 text-corporate-blue" />
            Centro de Exportación de Datos Corporativos B2B
          </h2>
          <p className="text-slate-400 text-sm mt-1">Exporta registros completos del sistema en formatos compatibles e imprimibles.</p>
        </div>

        <div className="grid grid-cols-1 gap-4">

          {/* Item 1: Clientes */}
          <div className="bg-dark-surface/50 border border-dark-border rounded-2xl p-5 hover:border-slate-700 transition-all duration-200 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex items-start gap-4">
              <div className="p-3 bg-blue-500/10 text-blue-400 border border-blue-500/20 rounded-xl">
                <Users className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-slate-100 flex items-center gap-2">
                  Base de Clientes B2B
                  <span className="text-[10px] px-2 py-0.5 bg-blue-500/20 text-blue-300 border border-blue-400/20 rounded-full font-semibold">
                    {clientsData.length} registros
                  </span>
                </h3>
                <p className="text-xs text-slate-400 mt-1 max-w-xl">
                  Listado con RUT, Razón Social, Giro, Segmento de mercado, Región, Email y Teléfono de contacto. Ideal para campañas de marketing o migraciones.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 self-end md:self-auto">
              <button
                type="button"
                onClick={() => handleExportCSV(
                  clientsData,
                  "Clientes_B2B_Pompeyo",
                  ["RUT", "Razón Social", "Giro", "Segmento", "Región", "Teléfono", "Email", "Estado"]
                )}
                className="flex items-center gap-1.5 px-4 py-2 bg-slate-800 hover:bg-slate-700 hover:text-white text-slate-200 font-semibold rounded-xl text-xs transition-all duration-200 cursor-pointer border border-dark-border"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
                Descargar Excel
              </button>

              <button
                type="button"
                onClick={() => handleExportPDF(
                  "Listado Oficial Clientes B2B",
                  ["RUT", "Razón Social", "Giro", "Segmento", "Región", "Contacto Email", "Estado"],
                  clientsData.map(c => [c.RUT, c["Razon Social"], c.Giro, c.Segmento, c.Region, c.Email, c.Estado])
                )}
                className="flex items-center gap-1.5 px-4 py-2 bg-corporate-blue hover:bg-corporate-blueDark text-white font-semibold rounded-xl text-xs transition-all duration-200 cursor-pointer shadow-md shadow-blue-500/10"
              >
                <FileText className="w-3.5 h-3.5" />
                Imprimir PDF
              </button>
            </div>
          </div>

          {/* Item 2: Cotizaciones */}
          <div className="bg-dark-surface/50 border border-dark-border rounded-2xl p-5 hover:border-slate-700 transition-all duration-200 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex items-start gap-4">
              <div className="p-3 bg-violet-500/10 text-violet-400 border border-violet-500/20 rounded-xl">
                <FileCheck className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-slate-100 flex items-center gap-2">
                  Registro de Cotizaciones Emitidas
                  <span className="text-[10px] px-2 py-0.5 bg-violet-500/20 text-violet-300 border border-violet-400/20 rounded-full font-semibold">
                    {quotesData.length} folios
                  </span>
                </h3>
                <p className="text-xs text-slate-400 mt-1 max-w-xl">
                  Detalle financiero de propuestas: Cliente, número de vehículos en flota, modelo cotizado, montos netos y totales en CLP, vigencias y estados.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 self-end md:self-auto">
              <button
                type="button"
                onClick={() => handleExportCSV(
                  quotesData,
                  "Cotizaciones_Flotas_Pompeyo",
                  ["Folio", "Cliente", "Vehículos", "Modelo Cotizado", "Neto CLP", "Total CLP", "Ejecutivo", "Fecha Validez", "Estado"]
                )}
                className="flex items-center gap-1.5 px-4 py-2 bg-slate-800 hover:bg-slate-700 hover:text-white text-slate-200 font-semibold rounded-xl text-xs transition-all duration-200 cursor-pointer border border-dark-border"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
                Descargar Excel
              </button>

              <button
                type="button"
                onClick={() => handleExportPDF(
                  "Registro Histórico de Cotizaciones",
                  ["Folio", "Cliente B2B", "Uds", "Monto Neto CLP", "Monto Total CLP", "Ejecutivo", "Vence", "Estado"],
                  quotesData.map(q => [q.Folio, q.Cliente, String(q.Vehiculos), formatCurrency(q["Neto CLP"]), formatCurrency(q["Total CLP"]), q["Venta Ejecutivo"], q.Validez, q.Estado])
                )}
                className="flex items-center gap-1.5 px-4 py-2 bg-corporate-blue hover:bg-corporate-blueDark text-white font-semibold rounded-xl text-xs transition-all duration-200 cursor-pointer shadow-md shadow-blue-500/10"
              >
                <FileText className="w-3.5 h-3.5" />
                Imprimir PDF
              </button>
            </div>
          </div>

          {/* Item 3: Pipeline Comercial */}
          <div className="bg-dark-surface/50 border border-dark-border rounded-2xl p-5 hover:border-slate-700 transition-all duration-200 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex items-start gap-4">
              <div className="p-3 bg-amber-500/10 text-amber-400 border border-amber-500/20 rounded-xl">
                <TrendingUp className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-slate-100 flex items-center gap-2">
                  Pipeline y Oportunidades Comerciales
                  <span className="text-[10px] px-2 py-0.5 bg-amber-500/20 text-amber-300 border border-amber-400/20 rounded-full font-semibold">
                    {pipelineData.length} oportunidades
                  </span>
                </h3>
                <p className="text-xs text-slate-400 mt-1 max-w-xl">
                  Monitoreo de negocios en embudo: Nombre de oportunidad, cliente, etapa del pipeline, probabilidad de éxito, montos comprometidos e hitos.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 self-end md:self-auto">
              <button
                type="button"
                onClick={() => handleExportCSV(
                  pipelineData,
                  "Pipeline_Negocios_Pompeyo",
                  ["Oportunidad", "Cliente B2B", "Etapa", "Valor Comprometido", "Probabilidad", "Ejecutivo", "Último Contacto"]
                )}
                className="flex items-center gap-1.5 px-4 py-2 bg-slate-800 hover:bg-slate-700 hover:text-white text-slate-200 font-semibold rounded-xl text-xs transition-all duration-200 cursor-pointer border border-dark-border"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
                Descargar Excel
              </button>

              <button
                type="button"
                onClick={() => handleExportPDF(
                  "Estado del Pipeline de Ventas B2B",
                  ["Oportunidad Comercial", "Cliente", "Etapa Embudo", "Monto CLP", "Probabilidad", "Asignado A", "Ult. Contacto"],
                  pipelineData.map(p => [p.Oportunidad, p.Cliente, p.Etapa, formatCurrency(p.Valor), p.Probabilidad, p.Ejecutivo, p.UltimoContacto])
                )}
                className="flex items-center gap-1.5 px-4 py-2 bg-corporate-blue hover:bg-corporate-blueDark text-white font-semibold rounded-xl text-xs transition-all duration-200 cursor-pointer shadow-md shadow-blue-500/10"
              >
                <FileText className="w-3.5 h-3.5" />
                Imprimir PDF
              </button>
            </div>
          </div>

          {/* Item 4: Stock / Inventario */}
          <div className="bg-dark-surface/50 border border-dark-border rounded-2xl p-5 hover:border-slate-700 transition-all duration-200 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex items-start gap-4">
              <div className="p-3 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded-xl">
                <Truck className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-slate-100 flex items-center gap-2">
                  Catálogo de Inventario y Stock de Flotas
                  <span className="text-[10px] px-2 py-0.5 bg-emerald-500/20 text-emerald-300 border border-emerald-400/20 rounded-full font-semibold">
                    {inventoryData.length} modelos
                  </span>
                </h3>
                <p className="text-xs text-slate-400 mt-1 max-w-xl">
                  Base de datos de stock actual de vehículos comerciales: SKU, Marca, Modelo, Categoría, Precio Neto de lista, cantidad en stock y motorización.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 self-end md:self-auto">
              <button
                type="button"
                onClick={() => handleExportCSV(
                  inventoryData,
                  "Stock_Inventario_Flotas",
                  ["SKU", "Marca", "Modelo", "Categoría", "Precio Neto CLP", "Unidades Stock", "Color", "Motor"]
                )}
                className="flex items-center gap-1.5 px-4 py-2 bg-slate-800 hover:bg-slate-700 hover:text-white text-slate-200 font-semibold rounded-xl text-xs transition-all duration-200 cursor-pointer border border-dark-border"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
                Descargar Excel
              </button>

              <button
                type="button"
                onClick={() => handleExportPDF(
                  "Inventario de Vehículos y Stock B2B",
                  ["SKU Code", "Marca", "Modelo del Vehículo", "Categoría", "Precio Lista Neto", "Stock", "Motorización"],
                  inventoryData.map(i => [i.SKU, i.Marca, i.Modelo, i.Categoria, formatCurrency(i.PrecioNeto), String(i.Stock), i.Motor])
                )}
                className="flex items-center gap-1.5 px-4 py-2 bg-corporate-blue hover:bg-corporate-blueDark text-white font-semibold rounded-xl text-xs transition-all duration-200 cursor-pointer shadow-md shadow-blue-500/10"
              >
                <FileText className="w-3.5 h-3.5" />
                Imprimir PDF
              </button>
            </div>
          </div>

          {/* Item 5: Expedientes Documentales */}
          <div className="bg-dark-surface/50 border border-dark-border rounded-2xl p-5 hover:border-slate-700 transition-all duration-200 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex items-start gap-4">
              <div className="p-3 bg-red-500/10 text-red-400 border border-red-500/20 rounded-xl">
                <FileText className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-slate-100 flex items-center gap-2">
                  Expediente Documental B2B (Transportes Andina SpA)
                  <span className="text-[10px] px-2 py-0.5 bg-red-500/20 text-red-300 border border-red-400/20 rounded-full font-semibold">
                    {documentsData.length} documentos
                  </span>
                </h3>
                <p className="text-xs text-slate-400 mt-1 max-w-xl">
                  Estado de acreditación y carpetas tributarias: Escrituras, personería jurídica, e-RUT y balances de los clientes activos.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 self-end md:self-auto">
              <button
                type="button"
                onClick={() => handleExportCSV(
                  documentsData,
                  "Expediente_Documental_Transportes_Andina",
                  ["ID", "Documento", "Categoría", "Requerido", "Estado", "Archivo Cargado", "Fecha Carga"]
                )}
                className="flex items-center gap-1.5 px-4 py-2 bg-slate-800 hover:bg-slate-700 hover:text-white text-slate-200 font-semibold rounded-xl text-xs transition-all duration-200 cursor-pointer border border-dark-border"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
                Descargar Excel
              </button>

              <button
                type="button"
                onClick={() => handleExportPDF(
                  "Acreditación Documental B2B - Transportes Andina",
                  ["ID", "Documento Requerido", "Categoría", "Obligatorio", "Estado Acreditación", "Archivo Adjunto", "Fecha Registro"],
                  documentsData.map(d => [d.ID, d.Documento, d.Categoría, d.Requerido, d.Estado, d.Archivo, d.Fecha])
                )}
                className="flex items-center gap-1.5 px-4 py-2 bg-corporate-blue hover:bg-corporate-blueDark text-white font-semibold rounded-xl text-xs transition-all duration-200 cursor-pointer shadow-md shadow-blue-500/10"
              >
                <FileText className="w-3.5 h-3.5" />
                Imprimir PDF
              </button>
            </div>
          </div>

        </div>

        {/* Security / System Guidelines Alert */}
        <div className="bg-dark-surface/50 border border-dark-border rounded-2xl p-4 flex gap-3.5 items-start mt-6 transition-colors duration-200">
          <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
          <div className="text-xs text-slate-400 leading-relaxed">
            <span className="font-semibold text-slate-200 block mb-0.5">Control de Auditoría y Acceso de Datos B2B</span>
            Toda acción de exportación de datos (Excel o generación de PDF) es registrada y firmada con la dirección IP del ejecutivo y la marca de tiempo correspondiente en la bitácora de auditoría de Pompeyo Carrasco SpA. Por favor maneje el material descargado con estricto apego al Reglamento General de Tratamiento de Datos del Cliente.
          </div>
        </div>

      </div>

      {/* Projections */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-glass-gradient backdrop-blur-xl border border-dark-border rounded-2xl p-6 shadow-glass min-h-[350px] flex flex-col hover:border-slate-800/80 transition-all duration-300">
          <h2 className="text-lg font-semibold text-white mb-6">Proyección de Ventas (Forecast)</h2>
          <div className="flex-1 bg-dark-surface/30 border border-dark-border rounded-xl flex flex-col items-center justify-center p-6 text-center">
            <BarChart3 className="w-10 h-10 text-corporate-blue/80 mb-3" />
            <span className="text-slate-300 font-bold text-sm">Pronóstico de Adjudicación de Licitaciones B2B</span>
            <span className="text-slate-500 text-xs mt-1 max-w-sm">Q2 en camino a superar la meta con un pipeline calificado superior a $680.000.000 CLP.</span>
          </div>
        </div>

        <div className="bg-glass-gradient backdrop-blur-xl border border-dark-border rounded-2xl p-6 shadow-glass min-h-[350px] flex flex-col hover:border-slate-800/80 transition-all duration-300">
          <h2 className="text-lg font-semibold text-white mb-6">Ventas por Marca / Modelo</h2>
          <div className="flex-1 bg-dark-surface/30 border border-dark-border rounded-xl flex flex-col items-center justify-center p-6 text-center">
            <Truck className="w-10 h-10 text-corporate-blue/80 mb-3" />
            <span className="text-slate-300 font-bold text-sm">Distribución de Entregas por Unidades</span>
            <span className="text-slate-500 text-xs mt-1 max-w-sm">Liderado por camionetas Pick-Up (Maxus T90 EV y Toyota Hilux) representando el 64% de la flota cotizada activa.</span>
          </div>
        </div>
      </div>

    </div>
  );
}
