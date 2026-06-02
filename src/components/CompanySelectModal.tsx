"use client";

import { useState, useEffect } from "react";
import { X, Search, Building2, Plus, ArrowRight, Loader2 } from "lucide-react";

interface CompanySelectModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectCompany: (company: any) => void;
  onCreateNew: () => void;
}

export function CompanySelectModal({ isOpen, onClose, onSelectCompany, onCreateNew }: CompanySelectModalProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [companies, setCompanies] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    if (isOpen) {
      window.addEventListener("keydown", handleKeyDown);
      setLoading(true);
      fetch("/api/clients")
        .then(r => r.ok ? r.json() : [])
        .then(data => {
          setCompanies(Array.isArray(data) ? data : []);
        })
        .catch(err => console.error(err))
        .finally(() => setLoading(false));
    }
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const filteredCompanies = companies.filter(c => 
    (c.name || "").toLowerCase().includes(searchTerm.toLowerCase()) || 
    (c.rut || "").toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-300"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div 
        className="bg-dark-surface border border-dark-border rounded-2xl w-full max-w-lg shadow-2xl flex flex-col overflow-hidden animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        
        {/* Header */}
        <div className="p-6 border-b border-dark-border flex items-center justify-between bg-slate-900/50">
          <div>
            <h2 className="text-xl font-semibold text-white flex items-center gap-2">
              <Building2 className="w-5 h-5 text-corporate-blue" />
              Seleccionar Empresa
            </h2>
            <p className="text-sm text-slate-400 mt-1">
              Busca una empresa existente para generar la cotización.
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
        <div className="p-6 space-y-4 overflow-y-auto max-h-[400px]">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-5 h-5" />
            <input 
              type="text" 
              placeholder="Buscar por RUT o Razón Social..." 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-slate-900/50 border border-dark-border rounded-lg pl-10 pr-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue focus:border-transparent transition-all placeholder:text-slate-500"
            />
          </div>

          <div className="space-y-2 mt-4">
            {loading ? (
              <div className="text-center py-8 text-slate-400 flex flex-col items-center justify-center gap-2">
                <Loader2 className="w-6 h-6 animate-spin text-corporate-blue" />
                <span>Cargando empresas...</span>
              </div>
            ) : filteredCompanies.length > 0 ? (
              filteredCompanies.map(company => (
                <button
                  key={company.id}
                  onClick={() => {
                    onSelectCompany(company);
                    onClose();
                  }}
                  className="w-full flex items-center justify-between p-4 rounded-xl border border-dark-border bg-slate-900/50 hover:bg-dark-surface hover:border-corporate-blue/50 transition-all text-left group cursor-pointer"
                >
                  <div>
                    <h3 className="text-white font-medium group-hover:text-corporate-blue transition-colors">{company.name}</h3>
                    <p className="text-slate-400 text-sm mt-0.5">RUT: {company.rut || "Sin RUT"}</p>
                  </div>
                  <ArrowRight className="w-5 h-5 text-slate-500 group-hover:text-corporate-blue transition-colors opacity-0 group-hover:opacity-100 -translate-x-2 group-hover:translate-x-0" />
                </button>
              ))
            ) : (
              <div className="text-center py-8 text-slate-400">
                No se encontraron empresas con "{searchTerm}"
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="p-6 border-t border-dark-border bg-slate-900/50 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-sm text-slate-400">¿No encuentras la empresa?</p>
          <button 
            onClick={() => {
              onClose();
              onCreateNew();
            }}
            className="w-full sm:w-auto px-5 py-2.5 border border-corporate-blue text-corporate-blue hover:bg-corporate-blue/10 rounded-lg font-medium transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            <Plus className="w-5 h-5" />
            Crear Nueva Empresa
          </button>
        </div>

      </div>
    </div>
  );
}
