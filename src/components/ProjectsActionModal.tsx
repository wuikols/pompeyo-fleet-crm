"use client";

import { X, Download, Mail, Edit, Trash2, FileText, Send, Building2, CheckCircle2 } from "lucide-react";
import { useState, useEffect } from "react";

interface ProjectsActionModalProps {
  isOpen: boolean;
  onClose: () => void;
  quoteTitle: string;
}

const mockProjects = [
  { id: "PRJ-001", name: "Renovación Flota Ejecutiva", vehicles: 3, amount: "$135.000.000", date: "15 May 2026", client: "Constructora Andes S.A." },
  { id: "PRJ-002", name: "Camionetas Operaciones Minería", vehicles: 5, amount: "$225.000.000", date: "10 May 2026", client: "Constructora Andes S.A." }
];

export function ProjectsActionModal({ isOpen, onClose, quoteTitle }: ProjectsActionModalProps) {
  const [showEmailPreview, setShowEmailPreview] = useState(false);
  const [selectedProject, setSelectedProject] = useState<any>(null);
  const [emailSent, setEmailSent] = useState(false);
  const [isGeneratingPDF, setIsGeneratingPDF] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (showEmailPreview) {
          setShowEmailPreview(false);
        } else {
          onClose();
        }
      }
    };
    if (isOpen) {
      window.addEventListener("keydown", handleKeyDown);
    }
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose, showEmailPreview]);

  if (!isOpen) return null;

  const handleSendMail = (project: any) => {
    const proceed = window.confirm(`¿Confirmar envío automático de la cotización para el proyecto ${project.id} por correo electrónico?`);
    if (!proceed) return;
    
    setSelectedProject(project);
    setShowEmailPreview(true);
    setEmailSent(false);
    
    // Automatically trigger sending simulation
    setTimeout(() => {
      confirmSendEmail();
    }, 600);
  };

  const handleDownloadPDF = (project: any) => {
    setIsGeneratingPDF(true);
    // Simulate PDF generation delay
    setTimeout(() => {
      alert(`Descarga completada: cotizacion_${project.id}.pdf`);
      setIsGeneratingPDF(false);
    }, 1500);
  };

  const confirmSendEmail = () => {
    // Simulate sending email
    setTimeout(() => {
      setEmailSent(true);
      setTimeout(() => {
        setShowEmailPreview(false);
      }, 2000);
    }, 1200);
  };

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-300"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div 
        className="bg-dark-surface border border-dark-border rounded-2xl w-full max-w-2xl shadow-2xl flex flex-col overflow-hidden animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        
        {/* Header */}
        <div className="p-6 border-b border-dark-border flex items-center justify-between bg-slate-900/50">
          <div>
            <h2 className="text-xl font-semibold text-white flex items-center gap-2">
              <FileText className="w-5 h-5 text-corporate-blue" />
              Proyectos de Cotización
            </h2>
            <p className="text-sm text-slate-400 mt-1">
              Seleccione un proyecto de <span className="font-medium text-slate-300">{quoteTitle}</span>
            </p>
          </div>
          <button 
            onClick={onClose}
            className="relative p-2 text-slate-400 hover:text-white rounded-xl bg-slate-800/40 hover:bg-corporate-orange/10 border border-slate-700/50 hover:border-corporate-orange/40 transition-all duration-300 group shadow-md hover:shadow-corporate-orange/10 shrink-0 cursor-pointer"
            title="Cerrar"
          >
            <X className="w-5 h-5 transition-transform duration-300 group-hover:rotate-90 group-hover:scale-110" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-4 overflow-y-auto max-h-[70vh]">
          {mockProjects.map(project => (
            <div key={project.id} className="bg-dark-surface border border-dark-border rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
              <div>
                <h3 className="text-white font-bold text-lg flex items-center gap-2">
                  {project.id}
                  <span className="text-sm font-normal text-slate-400">| {project.name}</span>
                </h3>
                <p className="text-sm text-slate-500 mt-1">
                  Unidades: {project.vehicles} • Creado: {project.date}
                </p>
              </div>
              
              <div className="flex items-center gap-2">
                <button 
                  onClick={() => handleDownloadPDF(project)}
                  disabled={isGeneratingPDF}
                  className="flex items-center gap-2 px-3 py-1.5 bg-corporate-blue hover:bg-corporate-blueDark text-white border border-transparent rounded-lg transition-colors text-sm font-medium disabled:opacity-50 cursor-pointer" 
                  title="Descargar PDF"
                >
                  <Download className="w-4 h-4" />
                  {isGeneratingPDF ? 'Generando...' : 'PDF'}
                </button>
                <button 
                  onClick={() => handleSendMail(project)}
                  className="flex items-center gap-2 px-3 py-1.5 bg-corporate-orange hover:bg-corporate-orange/95 text-white border border-transparent rounded-lg transition-colors text-sm font-medium cursor-pointer" 
                  title="Enviar Correo"
                >
                  <Mail className="w-4 h-4" />
                  Correo
                </button>
                <div className="w-px h-6 bg-dark-border mx-1"></div>
                <button className="p-1.5 text-slate-400 hover:text-corporate-blue hover:bg-corporate-blue/10 rounded-lg transition-colors cursor-pointer" title="Editar Proyecto">
                  <Edit className="w-4 h-4" />
                </button>
                <button className="p-1.5 text-slate-400 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors cursor-pointer" title="Eliminar Proyecto">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Email Preview Modal */}
      {showEmailPreview && selectedProject && (
        <div 
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200"
          onClick={(e) => { if (e.target === e.currentTarget) setShowEmailPreview(false); }}
        >
          <div 
            className="bg-dark-surface border border-dark-border rounded-xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col animate-in zoom-in-95"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex justify-between items-center p-4 border-b border-dark-border bg-slate-900/50">
              <h3 className="text-white font-bold flex items-center gap-2 text-sm">
                <Mail className="w-5 h-5 text-corporate-blue" />
                Vista Previa del Correo Corporativo HTML
              </h3>
              <button 
                onClick={() => setShowEmailPreview(false)} 
                className="relative p-1.5 text-slate-400 hover:text-white rounded-lg bg-slate-800/40 hover:bg-corporate-orange/10 border border-slate-700/50 hover:border-corporate-orange/40 transition-all duration-300 group cursor-pointer"
                title="Cerrar vista previa"
              >
                <X className="w-4 h-4 transition-transform duration-300 group-hover:rotate-90 group-hover:scale-110" />
              </button>
            </div>

            {/* Email HTML Template */}
            <div className="p-6 overflow-y-auto max-h-[60vh] bg-dark-bg/60">
              <div className="max-w-md mx-auto my-2 bg-slate-900 border border-dark-border rounded-lg shadow-sm overflow-hidden font-sans">
                {/* Email Header */}
                <div className="bg-corporate-blue p-6 text-center">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/actualizar-color-azul-a-blanco.png"
                    alt="Pompeyo Carrasco"
                    style={{ height: "40px", margin: "0 auto", display: "block" }}
                  />
                </div>

                {/* Email Body */}
                <div className="p-6 text-slate-300">
                  <p className="text-lg font-semibold text-white mb-4 text-left">Estimado Cliente,</p>
                  <p className="mb-4 text-sm leading-relaxed text-left">
                    Adjuntamos a este correo la cotización formal correspondiente al proyecto <strong>{selectedProject.name}</strong> ({selectedProject.id}).
                  </p>
                  
                  <div className="bg-corporate-blue/10 border-l-4 border-corporate-blue p-4 mb-5 rounded-r-md text-left">
                    <h4 className="text-white font-bold text-sm mb-2">Resumen del Proyecto:</h4>
                    <ul className="text-sm space-y-1 text-slate-300">
                      <li><strong>Flota:</strong> {selectedProject.vehicles} unidades</li>
                      <li><strong>Monto Total:</strong> {selectedProject.amount}</li>
                      <li><strong>Fecha de Emisión:</strong> {selectedProject.date}</li>
                    </ul>
                  </div>

                  <p className="mb-5 text-sm leading-relaxed text-left">
                    Si tiene alguna duda técnica o comercial sobre esta propuesta, puede responder directamente a este correo o contactar a su ejecutivo asignado.
                  </p>

                  <div className="text-center mb-6">
                    <div className="inline-block px-6 py-3 bg-[#ff5c00] text-white text-sm font-bold rounded-md no-underline">
                      📄 Ver Cotización Adjunta
                    </div>
                  </div>

                  {/* Attachment section */}
                  <div className="border-t border-dark-border pt-4 mt-6">
                    <p className="text-xs text-slate-500 font-bold mb-2 uppercase tracking-wider text-left">Archivos Adjuntos (1)</p>
                    <div className="inline-flex items-center gap-3 bg-slate-800/50 border border-dark-border rounded-lg p-3 w-full box-border text-left">
                      <span className="text-lg">📎</span>
                      <div className="text-left">
                        <p className="text-white text-xs font-bold m-0 leading-normal">
                          cotizacion_{selectedProject.name.toLowerCase().replace(/[^a-z0-9]+/g, "_") || "flota"}.pdf
                        </p>
                        <p className="text-slate-500 text-[10px] m-0 leading-normal">142 KB • Documento PDF Adjunto</p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Email Footer */}
                <div className="bg-slate-900/30 border-t border-dark-border p-4 text-center">
                  <p className="text-xs text-slate-500 mb-1">Este correo fue generado automáticamente por Pompeyo B2B CRM.</p>
                  <p className="text-xs text-slate-600">© 2026 Automotora Pompeyo Carrasco. Todos los derechos reservados.</p>
                </div>
              </div>
            </div>

            {/* Modal Actions */}
            <div className="p-4 border-t border-dark-border bg-slate-900/40 flex justify-end gap-3">
              <button 
                onClick={() => setShowEmailPreview(false)}
                className="px-4 py-2 text-sm font-medium text-slate-400 hover:text-white bg-dark-surface border border-dark-border rounded-lg shadow-sm cursor-pointer"
              >
                Cancelar
              </button>
              <button 
                onClick={confirmSendEmail}
                disabled={emailSent}
                className={`px-4 py-2 text-sm font-bold text-white rounded-lg shadow-sm flex items-center gap-2 transition-colors cursor-pointer ${
                  emailSent ? 'bg-green-600' : 'bg-corporate-blue hover:bg-corporate-blueDark'
                }`}
              >
                {emailSent ? (
                  <><CheckCircle2 className="w-4 h-4" /> Enviado Exitosamente</>
                ) : (
                  <><Send className="w-4 h-4" /> Enviar Correo con PDF</>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
