"use client";

import { useEffect, useState } from "react";
import { X, Building2, Phone, Mail, MapPin, User, FileText, Loader2, ArrowRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import QuoteProjectEditor from "./QuoteProjectEditor";

const formatMoney = (val: number) => {
  return new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP" }).format(val);
};

interface ClientQuickViewModalProps {
  isOpen: boolean;
  onClose: () => void;
  clientId: string;
  softOverlay?: boolean;
}

export default function ClientQuickViewModal({ isOpen, onClose, clientId, softOverlay = false }: ClientQuickViewModalProps) {
  const [activeTab, setActiveTab] = useState<"info" | "proyectos">("info");
  const [client, setClient] = useState<any>(null);
  const [projects, setProjects] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedProject, setSelectedProject] = useState<any>(null);

  useEffect(() => {
    if (!isOpen || !clientId) return;
    setLoading(true);
    setClient(null);
    setProjects([]);
    setActiveTab("info");

    Promise.all([
      fetch(`/api/clients/${clientId}`).then((r) => (r.ok ? r.json() : null)),
      fetch(`/api/quote-projects?clientId=${clientId}`).then((r) => (r.ok ? r.json() : [])),
    ])
      .then(([clientData, projectsData]) => {
        setClient(clientData);
        setProjects(Array.isArray(projectsData) ? projectsData : []);
      })
      .finally(() => setLoading(false));
  }, [isOpen, clientId]);

  if (!isOpen) return null;

  const primaryContact = client?.contacts?.find((c: any) => c.isPrimary) ?? client?.contacts?.[0];

  return (
    <>
      <div
        className="fixed inset-y-0 right-0 z-[110] flex justify-end pointer-events-none"
      >
        <div
          className="w-full max-w-2xl bg-dark-bg h-full flex flex-col border-l border-dark-border shadow-[-20px_0_60px_-15px_rgba(0,0,0,0.5)] pointer-events-auto"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="bg-dark-surface border-b border-dark-border px-6 py-4 flex flex-col gap-4 shrink-0">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-corporate-blue/10 flex items-center justify-center border border-corporate-blue/30 shrink-0">
                  <Building2 className="w-5 h-5 text-corporate-blue" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-lg font-bold text-white leading-tight truncate">
                    {client?.name || "Cargando cliente..."}
                  </h3>
                  {client?.rut && <p className="text-xs text-slate-400 mt-0.5">RUT: {client.rut}</p>}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {clientId && (
                  <Link
                    href={`/clientes/${clientId}`}
                    onClick={onClose}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-corporate-blue bg-corporate-blue/10 hover:bg-corporate-blue/20 border border-corporate-blue/20 rounded-lg transition-colors"
                  >
                    Ficha
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                )}
                <button
                  onClick={onClose}
                  className="p-1.5 text-slate-400 hover:text-white rounded-lg transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Tabs */}
            <div className="flex items-center gap-2">
              <button
                onClick={() => setActiveTab("info")}
                className={`px-4 py-2 text-xs font-bold rounded-lg transition-all ${
                  activeTab === "info"
                    ? "bg-corporate-blue text-white shadow-md"
                    : "bg-slate-800 text-slate-400 hover:text-white"
                }`}
              >
                Ficha Cliente
              </button>
              <button
                onClick={() => setActiveTab("proyectos")}
                className={`px-4 py-2 text-xs font-bold rounded-lg transition-all flex items-center gap-2 ${
                  activeTab === "proyectos"
                    ? "bg-corporate-blue text-white shadow-md"
                    : "bg-slate-800 text-slate-400 hover:text-white"
                }`}
              >
                Proyectos y Cotizaciones
                <span className="bg-black/20 px-1.5 py-0.5 rounded-full text-[10px]">{projects.length}</span>
              </button>
            </div>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto p-6">
            {loading ? (
              <div className="space-y-6">
                <div>
                  <div className="h-4 w-24 bg-slate-800 rounded animate-pulse mb-3"></div>
                  <div className="flex items-start gap-3 p-4 rounded-xl bg-slate-900/50 border border-dark-border animate-pulse">
                    <div className="w-10 h-10 rounded-full bg-slate-800 shrink-0"></div>
                    <div className="flex-1 space-y-2">
                      <div className="h-5 w-40 bg-slate-800 rounded"></div>
                      <div className="h-4 w-32 bg-slate-800 rounded"></div>
                    </div>
                  </div>
                </div>
                <div>
                  <div className="h-4 w-24 bg-slate-800 rounded animate-pulse mb-3"></div>
                  <div className="p-4 rounded-xl bg-slate-900/50 border border-dark-border animate-pulse space-y-4">
                    <div className="flex gap-3">
                      <div className="w-5 h-5 rounded bg-slate-800"></div>
                      <div className="h-5 w-48 bg-slate-800 rounded"></div>
                    </div>
                    <div className="flex gap-3">
                      <div className="w-5 h-5 rounded bg-slate-800"></div>
                      <div className="h-5 w-32 bg-slate-800 rounded"></div>
                    </div>
                  </div>
                </div>
              </div>
            ) : activeTab === "info" ? (
              /* TAB INFO */
              <div className="space-y-4">
                <h4 className="text-xs font-bold text-corporate-orange uppercase tracking-wider mb-2">Contacto</h4>
                {primaryContact && (
                  <div className="flex items-start gap-3 p-4 rounded-xl bg-slate-900/50 border border-dark-border">
                    <User className="w-5 h-5 text-slate-400 mt-0.5" />
                    <div>
                      <div className="text-xs text-slate-500 font-medium">Contacto Principal</div>
                      <div className="text-sm font-bold text-white">{primaryContact.name}</div>
                      {primaryContact.role && <div className="text-xs text-slate-400">{primaryContact.role}</div>}
                    </div>
                  </div>
                )}
                {(primaryContact?.phone || client?.phone) && (
                  <div className="flex items-center justify-between p-4 rounded-xl bg-slate-900/50 border border-dark-border">
                    <div className="flex items-center gap-3">
                      <Phone className="w-5 h-5 text-slate-400" />
                      <div>
                        <div className="text-xs text-slate-500 font-medium">Teléfono</div>
                        <div className="text-sm font-bold text-white">{primaryContact?.phone ?? client.phone}</div>
                      </div>
                    </div>
                    <a
                      href={`https://wa.me/${(primaryContact?.phone ?? client.phone ?? "").replace(/[^0-9]/g, "")}`}
                      target="_blank"
                      rel="noreferrer"
                      className="p-2 hover:bg-green-500/10 rounded-lg transition-colors"
                    >
                      <Image src="/whatsapp-icon.png" alt="WhatsApp" width={20} height={20} className="opacity-80 hover:opacity-100" />
                    </a>
                  </div>
                )}
                {(primaryContact?.email || client?.email) && (
                  <div className="flex items-center gap-3 p-4 rounded-xl bg-slate-900/50 border border-dark-border">
                    <Mail className="w-5 h-5 text-slate-400" />
                    <div>
                      <div className="text-xs text-slate-500 font-medium">Email Comercial</div>
                      <div className="text-sm font-bold text-white">{primaryContact?.email ?? client.email}</div>
                    </div>
                  </div>
                )}
                {client?.address && (
                  <div className="flex items-start gap-3 p-4 rounded-xl bg-slate-900/50 border border-dark-border">
                    <MapPin className="w-5 h-5 text-slate-400 mt-0.5" />
                    <div>
                      <div className="text-xs text-slate-500 font-medium">Dirección</div>
                      <div className="text-sm text-slate-300">{client.address}</div>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              /* TAB PROYECTOS */
              <div className="space-y-3">
                {projects.length === 0 ? (
                  <div className="text-center py-10 text-slate-500">
                    <FileText className="w-10 h-10 mx-auto mb-3 opacity-20" />
                    <p className="text-sm font-medium">Este cliente no tiene proyectos aún.</p>
                  </div>
                ) : (
                  projects.map((proj) => {
                    const quotes = Array.isArray(proj.quotes) ? proj.quotes : [];
                    const preliminar = quotes.find((q: any) => q.kind === "PRELIMINAR");
                    const final = quotes.find((q: any) => q.kind === "FINAL");
                    const live = final || preliminar;
                    
                    return (
                      <div 
                        key={proj.id}
                        onClick={() => setSelectedProject(proj)}
                        className="p-4 rounded-xl bg-slate-900/50 border border-dark-border hover:border-corporate-blue/50 cursor-pointer transition-colors group flex items-center justify-between"
                      >
                        <div>
                          <h4 className="text-sm font-bold text-white group-hover:text-corporate-blue transition-colors">
                            {proj.name}
                          </h4>
                          <div className="flex items-center gap-2 mt-1 text-xs text-slate-400">
                            <span>{proj.date}</span>
                            <span>•</span>
                            <span className="font-semibold">{live?.vehicleCount || 0} vehículos</span>
                            <span>•</span>
                            <span className="text-slate-300">{formatMoney(live?.amount || 0)}</span>
                          </div>
                        </div>
                        <ArrowRight className="w-5 h-5 text-slate-600 group-hover:text-corporate-blue transition-colors group-hover:translate-x-1" />
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {selectedProject && (
        <QuoteProjectEditor
          isOpen={true}
          onClose={() => setSelectedProject(null)}
          client={client}
          initialData={selectedProject}
          onSave={() => {
            // reload projects implicitly or just let it close
          }}
        />
      )}
    </>
  );
}
