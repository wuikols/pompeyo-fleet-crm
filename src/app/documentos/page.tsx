"use client";

import React, { useState } from "react";
import {
  FileText,
  UploadCloud,
  CheckCircle,
  AlertCircle,
  Clock,
  Download,
  Trash2,
  Search,
  Sparkles,
  Building2,
  FileCheck,
  ArrowRight,
  ShieldAlert,
  Info,
  FileSpreadsheet
} from "lucide-react";

interface B2BDocument {
  id: string;
  name: string;
  category: string;
  description: string;
  required: boolean;
  status: "approved" | "pending" | "empty";
  fileName?: string;
  fileSize?: string;
  uploadedAt?: string;
  comment?: string;
}

export default function DocumentosPage() {
  const [selectedClient, setSelectedClient] = useState("Transportes Andina SpA");
  const [searchTerm, setSearchTerm] = useState("");
  const [dragActive, setDragActive] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{ [key: string]: number }>({});

  const [documents, setDocuments] = useState<B2BDocument[]>([
    {
      id: "doc-1",
      name: "Carpeta Tributaria Electrónica (F29/F30)",
      category: "Financiero",
      description: "Carpeta tributaria completa para solicitar créditos (últimos 24 meses) autorizada ante el SII.",
      required: true,
      status: "approved",
      fileName: "Carpeta_Tributaria_TransAndina_2026.pdf",
      fileSize: "4.2 MB",
      uploadedAt: "2026-05-10 14:32",
      comment: "Documentación financiera aprobada para evaluación de crédito comercial."
    },
    {
      id: "doc-2",
      name: "Estatutos de la Sociedad y Constitución",
      category: "Legal",
      description: "Escritura pública de constitución de sociedad y publicación en el Diario Oficial.",
      required: true,
      status: "approved",
      fileName: "Escritura_Constitucion_Sencilla.pdf",
      fileSize: "8.7 MB",
      uploadedAt: "2026-05-08 09:15"
    },
    {
      id: "doc-3",
      name: "Vigencia de la Sociedad y Personería",
      category: "Legal",
      description: "Certificado de vigencia de sociedad y personería jurídica del Conservador de Comercio (máx. 60 días).",
      required: true,
      status: "pending",
      fileName: "Certificado_Vigencia_Andina_RBR.pdf",
      fileSize: "1.8 MB",
      uploadedAt: "2026-05-16 17:45",
      comment: "Recibido de Notaría. En proceso de validación por equipo de riesgos de Pompeyo."
    },
    {
      id: "doc-4",
      name: "Cédula de Identidad de Representantes Legales",
      category: "Legal",
      description: "Copia a color por ambos lados de la cédula del representante legal con firma digital.",
      required: true,
      status: "approved",
      fileName: "CI_Representante_Legal_Andina.pdf",
      fileSize: "1.1 MB",
      uploadedAt: "2026-05-09 11:20"
    },
    {
      id: "doc-5",
      name: "E-RUT / Cédula RUT Electrónica de la Empresa",
      category: "Legal",
      description: "Documento oficial en PDF emitido por el Servicio de Impuestos Internos.",
      required: true,
      status: "approved",
      fileName: "E-RUT_76120345K.pdf",
      fileSize: "540 KB",
      uploadedAt: "2026-05-08 09:17"
    },
    {
      id: "doc-6",
      name: "Acreditación de Domicilio Comercial",
      category: "Otros",
      description: "Contrato de arriendo notarial de la oficina o última patente municipal pagada.",
      required: false,
      status: "empty"
    },
    {
      id: "doc-7",
      name: "Último Balance General Auditado (2025)",
      category: "Financiero",
      description: "Estado financiero de pérdidas y ganancias firmado por contador colegiado.",
      required: false,
      status: "empty"
    }
  ]);

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const simulateUpload = (docId: string, name: string) => {
    setUploadProgress(prev => ({ ...prev, [docId]: 10 }));

    const interval = setInterval(() => {
      setUploadProgress(prev => {
        const curr = prev[docId];
        if (curr >= 100) {
          clearInterval(interval);

          setDocuments(docs => docs.map(d => {
            if (d.id === docId) {
              return {
                ...d,
                status: "pending",
                fileName: name,
                fileSize: "3.4 MB",
                uploadedAt: new Date().toISOString().replace("T", " ").substring(0, 16),
                comment: "Documento cargado por ejecutivo. Pendiente de revisión por fiscalía."
              };
            }
            return d;
          }));

          return prev;
        }
        return { ...prev, [docId]: curr + 30 };
      });
    }, 150);
  };

  const handleDrop = (e: React.DragEvent, docId: string) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      simulateUpload(docId, file.name);
    }
  };

  const handleManualFileChange = (e: React.ChangeEvent<HTMLInputElement>, docId: string) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      simulateUpload(docId, file.name);
    }
  };

  const handleDeleteDoc = (docId: string) => {
    if (confirm("¿Estás seguro de eliminar este archivo cargado? Deberá validarse nuevamente.")) {
      setDocuments(docs => docs.map(d => {
        if (d.id === docId) {
          return {
            ...d,
            status: "empty",
            fileName: undefined,
            fileSize: undefined,
            uploadedAt: undefined,
            comment: undefined
          };
        }
        return d;
      }));
    }
  };

  const handleExportCSV = () => {
    const headers = ["ID", "Documento", "Categoría", "Descripción", "Requerido", "Estado", "Archivo Cargado", "Tamaño", "Fecha de Carga", "Comentario / Observación"];
    const rows = documents.map(doc => [
      doc.id,
      doc.name,
      doc.category,
      doc.description,
      doc.required ? "Sí" : "No",
      doc.status === "approved" ? "Aprobado" : doc.status === "pending" ? "Pendiente" : "Vacío",
      doc.fileName || "",
      doc.fileSize || "",
      doc.uploadedAt || "",
      doc.comment || ""
    ]);

    let csvContent = "﻿";
    csvContent += headers.join(";") + "\n";
    rows.forEach(rowArray => {
      const row = rowArray.map((val: any) => `"${String(val).replace(/"/g, '""')}"`).join(";");
      csvContent += row + "\n";
    });

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `Expediente_Documental_${selectedClient.replace(/\s+/g, "_")}.csv`);
    link.style.visibility = "hidden";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleExportPDF = () => {
    const printWindow = window.open("", "_blank");
    if (!printWindow) return;

    const docRows = documents.map(doc => `
      <tr>
        <td style="padding: 8px; border-bottom: 1px solid #e2e8f0; font-weight: bold;">${doc.name}</td>
        <td style="padding: 8px; border-bottom: 1px solid #e2e8f0;">${doc.category}</td>
        <td style="padding: 8px; border-bottom: 1px solid #e2e8f0;">${doc.required ? 'Obligatorio' : 'Opcional'}</td>
        <td style="padding: 8px; border-bottom: 1px solid #e2e8f0;">${
          doc.status === 'approved' ? '<span style="color: #22c55e; font-weight: bold;">Aprobado</span>' :
          doc.status === 'pending' ? '<span style="color: #eab308; font-weight: bold;">Pendiente</span>' :
          '<span style="color: #94a3b8;">No cargado</span>'
        }</td>
        <td style="padding: 8px; border-bottom: 1px solid #e2e8f0; font-family: monospace; font-size: 11px;">${doc.fileName || '-'}</td>
        <td style="padding: 8px; border-bottom: 1px solid #e2e8f0; font-size: 11px;">${doc.uploadedAt || '-'}</td>
      </tr>
    `).join("");

    printWindow.document.write(`
      <html>
        <head>
          <title>Expediente Documental - ${selectedClient}</title>
          <style>
            body { font-family: sans-serif; padding: 20px; color: #0f172a; }
            h1 { font-size: 20px; font-weight: bold; margin-bottom: 5px; color: #004de6; }
            p { font-size: 12px; color: #64748b; margin-top: 0; margin-bottom: 20px; }
            table { width: 100%; border-collapse: collapse; font-size: 12px; text-align: left; }
            th { padding: 8px; background-color: #f1f5f9; font-weight: bold; color: #475569; }
          </style>
        </head>
        <body>
          <h1>Pompeyo Carrasco Flotas B2B</h1>
          <p>Expediente de Clientes: <strong>${selectedClient}</strong><br>Generado el ${new Date().toLocaleDateString("es-CL")} · Pompeyo CRM</p>
          <table>
            <thead>
              <tr>
                <th>Documento</th>
                <th>Categoría</th>
                <th>Requerido</th>
                <th>Estado</th>
                <th>Archivo</th>
                <th>Fecha de Carga</th>
              </tr>
            </thead>
            <tbody>
              ${docRows}
            </tbody>
          </table>
          <script>
            window.onload = function() {
              window.print();
              setTimeout(function() { window.close(); }, 500);
            };
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  const totalRequired = documents.filter(d => d.required).length;
  const approvedRequired = documents.filter(d => d.required && d.status === "approved").length;
  const pendingRequired = documents.filter(d => d.required && d.status === "pending").length;
  const missingRequired = totalRequired - (approvedRequired + pendingRequired);
  const completionPercentage = Math.round((approvedRequired / totalRequired) * 100);

  const filteredDocs = documents.filter(d =>
    d.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    d.category.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-700">

      {/* Header Info Panel */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold text-white tracking-tight flex items-center gap-3">
            <FileText className="text-corporate-blue w-8 h-8" />
            Expedientes de Clientes
          </h1>
          <p className="text-slate-400 mt-1">Gestión documental corporativa B2B, estatutos jurídicos y carpetas tributarias para acreditación comercial flotas.</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleExportCSV}
            className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white rounded-lg font-semibold transition-all duration-200 border border-dark-border flex items-center gap-2 text-sm cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-500" />
            Excel
          </button>
          <button
            type="button"
            onClick={handleExportPDF}
            className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white rounded-lg font-semibold transition-all duration-200 border border-dark-border flex items-center gap-2 text-sm cursor-pointer"
          >
            <Download className="w-4 h-4 text-corporate-blueLight" />
            PDF
          </button>

          {/* Active Corporate Client Switcher */}
          <div className="flex items-center gap-3 bg-dark-surface border border-dark-border rounded-2xl p-2 px-4 shadow-glass backdrop-blur-md transition-colors duration-200">
            <Building2 className="w-5 h-5 text-slate-400 shrink-0" />
            <div className="text-left">
              <span className="text-[10px] text-slate-500 uppercase tracking-wider font-bold block">Cliente Empresa Seleccionado</span>
              <select
                value={selectedClient}
                onChange={(e) => setSelectedClient(e.target.value)}
                title="Seleccionar empresa cliente"
                aria-label="Seleccionar empresa cliente"
                className="bg-transparent text-sm font-semibold text-white focus:outline-none cursor-pointer"
              >
                <option className="bg-slate-900 text-white" value="Transportes Andina SpA">Transportes Andina SpA (76.120.345-K)</option>
                <option className="bg-slate-900 text-white" value="Constructora San José SpA">Constructora San José SpA (88.940.200-5)</option>
                <option className="bg-slate-900 text-white" value="Agrícola Los Maitenes Ltda">Agrícola Los Maitenes Ltda (77.530.110-3)</option>
                <option className="bg-slate-900 text-white" value="Pompeyo Carrasco SpA">Pompeyo Carrasco SpA (81.318.700-0)</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Completion Dashboard Widgets */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">

        {/* Progress Tracker Ring Widget */}
        <div className="bg-glass-gradient backdrop-blur-xl border border-dark-border rounded-2xl p-6 shadow-glass flex flex-col justify-between min-h-[160px]">
          <div>
            <h3 className="text-slate-400 text-xs font-semibold uppercase tracking-wider">Acreditación B2B</h3>
            <p className="text-sm font-semibold text-slate-200 mt-0.5">{selectedClient}</p>
          </div>
          <div className="flex items-center justify-between mt-4">
            <div>
              <p className="text-3xl font-semibold text-slate-100">{completionPercentage}%</p>
              <span className="text-[10px] text-slate-400 block mt-1">Carpetas Obligatorias Aprobadas</span>
            </div>

            <div className="relative w-16 h-16 flex items-center justify-center">
              <svg className="w-full h-full transform -rotate-90">
                <circle cx="32" cy="32" r="26" stroke="#1e293b" strokeWidth="6" fill="transparent" />
                <circle cx="32" cy="32" r="26" stroke="#004de6" strokeWidth="6" fill="transparent"
                        strokeDasharray={163.3} strokeDashoffset={163.3 - (163.3 * completionPercentage) / 100} />
              </svg>
              <span className="absolute text-[10px] font-semibold text-white">{approvedRequired}/{totalRequired}</span>
            </div>
          </div>
        </div>

        {/* Total Documents Count Widget */}
        <div className="bg-glass-gradient backdrop-blur-xl border border-dark-border rounded-2xl p-6 shadow-glass flex flex-col justify-between min-h-[160px]">
          <div>
            <h3 className="text-slate-400 text-xs font-semibold uppercase tracking-wider">Documentos Recibidos</h3>
            <p className="text-3xl font-semibold text-slate-100 mt-2">
              {documents.filter(d => d.status !== "empty").length} <span className="text-sm font-medium text-slate-400">cargados</span>
            </p>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-slate-500 mt-2 border-t border-dark-border pt-3 transition-colors duration-200">
            <Info className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span>Última modificación hace 3 horas.</span>
          </div>
        </div>

        {/* Pending Validation List Widget */}
        <div className="bg-glass-gradient backdrop-blur-xl border border-dark-border rounded-2xl p-6 shadow-glass flex flex-col justify-between min-h-[160px]">
          <div>
            <h3 className="text-slate-400 text-xs font-semibold uppercase tracking-wider">Pendientes de Firma / Aprobación</h3>
            <p className="text-3xl font-semibold text-amber-500 mt-2 tabular-nums">
              {pendingRequired} <span className="text-sm font-medium text-slate-400">archivos</span>
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs text-amber-500 bg-amber-500/10 rounded-lg p-2 mt-2 border border-amber-500/20">
            <Clock className="w-4 h-4 shrink-0" />
            <span>Riesgos procesará en menos de 24 horas.</span>
          </div>
        </div>

        {/* Missing Folder Actions Widget */}
        <div className="bg-glass-gradient backdrop-blur-xl border border-dark-border rounded-2xl p-6 shadow-glass flex flex-col justify-between min-h-[160px]">
          <div>
            <h3 className="text-slate-400 text-xs font-semibold uppercase tracking-wider">Faltantes Críticos</h3>
            <p className="text-3xl font-semibold text-red-500 mt-2">
              {missingRequired} <span className="text-sm font-medium text-slate-400">obligatorios</span>
            </p>
          </div>
          <div className={`flex items-center gap-2 text-xs rounded-lg p-2 mt-2 border ${missingRequired > 0 ? "text-red-400 bg-red-500/10 border-red-500/20" : "text-emerald-400 bg-emerald-500/10 border-emerald-500/20"}`}>
            {missingRequired > 0 ? <AlertCircle className="w-4 h-4 shrink-0" /> : <CheckCircle className="w-4 h-4 shrink-0" />}
            <span>{missingRequired > 0 ? "Faltan documentos obligatorios" : "Carpeta comercial al día"}</span>
          </div>
        </div>

      </div>

      {/* Main Panel layout */}
      <div className="bg-glass-gradient backdrop-blur-2xl border border-dark-border rounded-3xl p-6 shadow-glass space-y-6">

        {/* Search & Actions Bar */}
        <div className="flex flex-col sm:flex-row justify-between items-center gap-4 border-b border-dark-border pb-5 transition-colors duration-200">
          <div className="relative w-full sm:max-w-md">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-slate-500" />
            <input
              type="text"
              placeholder="Buscar documento por nombre, tipo..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-dark-surface/50 border border-dark-border rounded-xl text-sm text-slate-200 placeholder-slate-500 focus:outline-none focus:border-slate-700 transition-colors duration-200"
            />
          </div>

          <div className="flex gap-2 w-full sm:w-auto">
            <div className="text-xs text-slate-500 flex items-center gap-2">
              <span className="font-semibold text-slate-300">Formato Permitido:</span>
              <span className="bg-slate-800 border border-dark-border px-2 py-0.5 rounded text-[10px] text-slate-400 transition-colors duration-200">PDF, JPG, PNG (máx. 15MB)</span>
            </div>
          </div>
        </div>

        {/* Dynamic Documents List Cards */}
        <div className="space-y-4">
          {filteredDocs.map((doc) => {
            const isUploading = uploadProgress[doc.id] !== undefined && uploadProgress[doc.id] < 100;

            return (
              <div
                key={doc.id}
                onDragEnter={handleDrag}
                onDragLeave={handleDrag}
                onDragOver={handleDrag}
                onDrop={(e) => handleDrop(e, doc.id)}
                className={`bg-dark-surface/50 border rounded-2xl p-5 transition-all duration-200 flex flex-col lg:flex-row lg:items-center justify-between gap-6 relative overflow-hidden group ${
                  dragActive ? "border-blue-500 bg-blue-500/5" : "border-dark-border hover:border-slate-700"
                }`}
              >

                {/* File Left Side Details */}
                <div className="flex items-start gap-4 flex-1">
                  <div className={`p-3 border rounded-xl shrink-0 mt-0.5 ${
                    doc.status === "approved" ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" :
                    doc.status === "pending" ? "bg-amber-500/10 text-amber-400 border-amber-500/20" :
                    "bg-slate-800 text-slate-500 border-slate-700"
                  }`}>
                    <FileText className="w-6 h-6" />
                  </div>

                  <div className="space-y-1 max-w-xl">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <h4 className="text-sm font-semibold text-slate-100">{doc.name}</h4>

                      {/* Required Badge */}
                      {doc.required && (
                        <span className="bg-red-500/10 border border-red-500/20 text-red-400 font-semibold px-2 py-0.5 rounded text-[9px] uppercase tracking-wider">
                          Obligatorio
                        </span>
                      )}

                      {/* Document Type Badge */}
                      <span className="bg-slate-800 border border-dark-border text-slate-400 px-2 py-0.5 rounded text-[10px] font-semibold transition-colors duration-200">
                        {doc.category}
                      </span>
                    </div>

                    <p className="text-xs text-slate-400 leading-relaxed pr-4">{doc.description}</p>

                    {/* Uploaded File Details (If Present) */}
                    {doc.status !== "empty" && doc.fileName && (
                      <div className="flex items-center gap-4 text-[11px] text-slate-500 pt-1.5 flex-wrap">
                        <span className="font-semibold text-slate-300 bg-slate-800 px-2 py-0.5 border border-dark-border rounded flex items-center gap-1 transition-colors duration-200">
                          <FileCheck className="w-3.5 h-3.5 text-emerald-400" /> {doc.fileName}
                        </span>
                        <span>Tamaño: <strong className="text-slate-400">{doc.fileSize}</strong></span>
                        <span>Carga: <strong className="text-slate-400">{doc.uploadedAt}</strong></span>
                      </div>
                    )}

                    {/* Validation Comment Box */}
                    {doc.comment && (
                      <div className="bg-dark-bg/50 border border-dark-border rounded-xl p-3 mt-2 text-xs text-slate-400 leading-normal flex gap-2 items-start max-w-lg transition-colors duration-200">
                        <Info className="w-3.5 h-3.5 text-blue-400 shrink-0 mt-0.5" />
                        <div>
                          <strong className="text-slate-300 block mb-0.5">Comentario del Evaluador Financiero:</strong>
                          {doc.comment}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* File Right Side Action Zone */}
                <div className="flex items-center gap-3 self-end lg:self-auto shrink-0 z-10">

                  {/* Status Indicator */}
                  <div className="mr-2">
                    {doc.status === "approved" && (
                      <div className="flex items-center gap-1.5 text-xs text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-3 py-1 rounded-xl font-semibold">
                        <CheckCircle className="w-4 h-4 shrink-0" />
                        <span>Aprobado</span>
                      </div>
                    )}
                    {doc.status === "pending" && (
                      <div className="flex items-center gap-1.5 text-xs text-amber-500 bg-amber-500/10 border border-amber-500/20 px-3 py-1 rounded-xl font-semibold">
                        <Clock className="w-4 h-4 shrink-0 animate-pulse" />
                        <span>Validando</span>
                      </div>
                    )}
                    {doc.status === "empty" && !isUploading && (
                      <div className="flex items-center gap-1.5 text-xs text-slate-500 bg-slate-800 border border-dark-border px-3 py-1 rounded-xl font-semibold transition-colors duration-200">
                        <AlertCircle className="w-4 h-4 shrink-0" />
                        <span>Sin Cargar</span>
                      </div>
                    )}
                  </div>

                  {/* Upload Loader Bar */}
                  {isUploading && (
                    <div className="w-44 bg-dark-surface border border-dark-border rounded-xl p-2 text-center text-xs transition-colors duration-200">
                      <div className="text-[10px] font-bold text-slate-300 mb-1">Cargando ({uploadProgress[doc.id]}%)</div>
                      <div className="w-full bg-dark-bg rounded-full h-1.5 overflow-hidden">
                        <div className="bg-corporate-blue h-full transition-all duration-150" style={{ width: `${uploadProgress[doc.id]}%` }}></div>
                      </div>
                    </div>
                  )}

                  {/* Upload Trigger Buttons */}
                  {doc.status === "empty" && !isUploading && (
                    <div className="relative">
                      <input
                        type="file"
                        id={`file-input-${doc.id}`}
                        onChange={(e) => handleManualFileChange(e, doc.id)}
                        className="hidden"
                        accept=".pdf,.jpg,.jpeg,.png"
                      />
                      <label
                        htmlFor={`file-input-${doc.id}`}
                        className="flex items-center gap-1.5 px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white font-semibold rounded-xl text-xs transition-all duration-200 cursor-pointer border border-dark-border"
                      >
                        <UploadCloud className="w-3.5 h-3.5 text-slate-400" />
                        Subir Archivo
                      </label>
                    </div>
                  )}

                  {/* Actions when Document exists */}
                  {doc.status !== "empty" && !isUploading && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => alert(`Simulando descarga de: ${doc.fileName}`)}
                        className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg border border-dark-border hover:text-white transition-all cursor-pointer"
                        title="Descargar Archivo Cargado"
                      >
                        <Download className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDeleteDoc(doc.id)}
                        className="p-2 bg-slate-800 hover:bg-red-950 text-slate-400 rounded-lg border border-dark-border hover:border-red-900 hover:text-red-400 transition-all cursor-pointer"
                        title="Eliminar Documento"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}

                </div>

                {/* Progress bar line for background uploading */}
                {isUploading && (
                  <div className="absolute bottom-0 left-0 right-0 h-1 bg-corporate-blue/30">
                    <div className="h-full bg-corporate-blue transition-all duration-150" style={{ width: `${uploadProgress[doc.id]}%` }}></div>
                  </div>
                )}

              </div>
            );
          })}
        </div>

        {/* Security / System Guidelines Alert */}
        <div className="bg-dark-surface/50 border border-dark-border rounded-2xl p-4 flex gap-3.5 items-start mt-6 transition-colors duration-200">
          <ShieldAlert className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
          <div className="text-xs text-slate-400 leading-relaxed">
            <span className="font-semibold text-slate-200 block mb-0.5">Políticas de Validación Jurídica Pompeyo Carrasco SpA</span>
            Todo expediente y carpeta cargada es encriptada y resguardada con autenticación SSL multinivel. Los ejecutivos B2B tienen prohibido descargar, compartir o divulgar documentos constitutivos a través de herramientas de mensajería públicas (como WhatsApp o correos personales) que no cumplan con el protocolo corporativo de seguridad de información comercial.
          </div>
        </div>

      </div>

    </div>
  );
}
