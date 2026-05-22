"use client";

import { useEffect } from "react";
import { X, Building2, Phone, Mail, MapPin, User, FileSpreadsheet, DollarSign, ArrowRight } from "lucide-react";
import Image from "next/image";

interface ClientBasicInfoModalProps {
  isOpen: boolean;
  onClose: () => void;
  clientName: string;
}

export function ClientBasicInfoModal({ isOpen, onClose, clientName }: ClientBasicInfoModalProps) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    if (isOpen) {
      window.addEventListener("keydown", handleKeyDown);
    }
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  // Mock details based on clientName to simulate realistic data
  const mockClientDetails = {
    name: clientName,
    rut: clientName.includes("Andes") ? "76.124.582-K" :
         clientName.includes("Pacífico") ? "78.432.190-2" :
         clientName.includes("Sur") ? "77.954.210-9" : "79.112.304-4",
    address: clientName.includes("Andes") ? "Av. Vitacura 4325, Las Condes, Santiago" :
             clientName.includes("Pacífico") ? "Av. Apoquindo 5500, Oficina 402, Las Condes" :
             clientName.includes("Sur") ? "Ruta 5 Sur KM 120, Curicó, Maule" : "Camino Internacional 8200, Viña del Mar",
    phone: clientName.includes("Andes") ? "+56 9 8877 6655" :
           clientName.includes("Pacífico") ? "+56 9 7766 5544" :
           clientName.includes("Sur") ? "+56 9 6655 4433" : "+56 9 5544 3322",
    contactName: clientName.includes("Andes") ? "Juan Pérez Silva" :
                 clientName.includes("Pacífico") ? "Marta Gómez Toledo" :
                 clientName.includes("Sur") ? "Ricardo Soto Neira" : "Andrés Larraín Prado",
    contactRole: clientName.includes("Andes") ? "Jefe de Operaciones & Logística" :
                 clientName.includes("Pacífico") ? "Gerente de Flotas & Adquisiciones" :
                 clientName.includes("Sur") ? "Subgerente de Transportes" : "Director General de Compras",
    email: clientName.includes("Andes") ? "jperez@constructorandes.cl" :
           clientName.includes("Pacífico") ? "mgomez@rentacarpacifico.cl" :
           clientName.includes("Sur") ? "rsoto@logisticasur.cl" : "alarrain@mineraexpress.cl",
    creditLimit: clientName.includes("Andes") ? "$150.000.000" :
                 clientName.includes("Pacífico") ? "$80.000.000" :
                 clientName.includes("Sur") ? "$120.000.000" : "$450.000.000",
    executive: "Maykol Ardiles"
  };

  const handleCopyText = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    alert(`¡${label} copiado al portapapeles!`);
  };

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-300"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div 
        className="bg-dark-surface border border-dark-border rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        
        {/* Header con gradiente premium */}
        <div className="bg-gradient-to-r from-corporate-blue/20 to-corporate-orange/10 px-6 py-5 border-b border-dark-border flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-corporate-blue/10 flex items-center justify-center border border-corporate-blue/30">
              <Building2 className="w-5 h-5 text-corporate-blue" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-white leading-tight">Ficha Rápida de Cliente</h3>
              <p className="text-xs text-slate-400 mt-0.5">Consulta inmediata de datos comerciales</p>
            </div>
          </div>
          
          <button
            onClick={onClose}
            className="relative p-2 text-slate-400 hover:text-white rounded-xl bg-slate-800/40 hover:bg-corporate-orange/10 border border-slate-700/50 hover:border-corporate-orange/40 transition-all duration-300 group shadow-md hover:shadow-corporate-orange/10 shrink-0 cursor-pointer"
            title="Cerrar"
          >
            <X className="w-5 h-5 transition-transform duration-300 group-hover:rotate-90 group-hover:scale-110" />
          </button>
        </div>

        {/* Cuerpo del Modal */}
        <div className="p-6 space-y-6">
          
          {/* Identificación de la Empresa */}
          <div>
            <div className="text-xs font-medium text-slate-500 uppercase tracking-wider mb-1">Razón Social</div>
            <h4 className="text-xl font-semibold text-white tracking-tight">{mockClientDetails.name}</h4>
            <div className="flex items-center gap-2 mt-1.5">
              <span className="bg-slate-800 text-slate-300 text-xs px-2.5 py-0.5 rounded-full border border-slate-700">
                RUT: {mockClientDetails.rut}
              </span>
            </div>
          </div>

          <hr className="border-dark-border" />

          {/* Información de Contacto */}
          <div className="space-y-4">
            <h5 className="text-xs font-bold text-corporate-orange uppercase tracking-wider">Contacto & Canales</h5>
            
            <div className="space-y-3">
              {/* Persona de Contacto */}
              <div 
                className="flex items-start gap-3 p-3 rounded-xl bg-dark-bg/60 border border-dark-border hover:border-slate-700 transition-colors cursor-pointer"
                onClick={() => handleCopyText(mockClientDetails.contactName, "Nombre del contacto")}
                title="Copiar Nombre"
              >
                <User className="w-5 h-5 text-slate-400 mt-0.5 shrink-0" />
                <div>
                  <div className="text-xs text-slate-500 font-medium">Contacto Principal</div>
                  <div className="text-sm font-bold text-slate-200">{mockClientDetails.contactName}</div>
                  <div className="text-xs text-slate-400">{mockClientDetails.contactRole}</div>
                </div>
              </div>

              {/* Teléfono */}
              <div 
                className="flex items-center justify-between p-3 rounded-xl bg-dark-bg/60 border border-dark-border hover:border-slate-700 transition-colors cursor-pointer group"
                onClick={() => handleCopyText(mockClientDetails.phone, "Teléfono")}
                title="Copiar Teléfono"
              >
                <div className="flex items-center gap-3">
                  <Phone className="w-5 h-5 text-slate-400 shrink-0" />
                  <div>
                    <div className="text-xs text-slate-500 font-medium">Teléfono Directo</div>
                    <div className="text-sm font-bold text-slate-200 group-hover:text-corporate-blue transition-colors">
                      {mockClientDetails.phone}
                    </div>
                  </div>
                </div>
                
                {/* Botón WhatsApp */}
                <a 
                  href={`https://wa.me/${mockClientDetails.phone.replace(/[^0-9]/g, "")}`}
                  target="_blank" 
                  rel="noreferrer"
                  onClick={(e) => e.stopPropagation()} // Prevenir copiado al presionar whatsapp
                  className="p-2 hover:bg-green-500/10 text-slate-400 hover:text-green-400 rounded-lg transition-all cursor-pointer flex items-center justify-center shrink-0"
                  title="Abrir Chat WhatsApp"
                >
                  <Image 
                    src="/whatsapp-icon.png" 
                    alt="WhatsApp" 
                    width={18} 
                    height={18} 
                    className="opacity-70 group-hover:opacity-100 transition-opacity"
                  />
                </a>
              </div>

              {/* Email */}
              <div 
                className="flex items-center justify-between p-3 rounded-xl bg-dark-bg/60 border border-dark-border hover:border-slate-700 transition-colors cursor-pointer group"
                onClick={() => handleCopyText(mockClientDetails.email, "Correo Electrónico")}
                title="Copiar Correo"
              >
                <div className="flex items-center gap-3">
                  <Mail className="w-5 h-5 text-slate-400 shrink-0" />
                  <div>
                    <div className="text-xs text-slate-500 font-medium">Email Comercial</div>
                    <div className="text-sm font-bold text-slate-200 group-hover:text-corporate-blue transition-colors">
                      {mockClientDetails.email}
                    </div>
                  </div>
                </div>
              </div>

              {/* Dirección */}
              <div 
                className="flex items-start gap-3 p-3 rounded-xl bg-dark-bg/60 border border-dark-border hover:border-slate-700 transition-colors cursor-pointer"
                onClick={() => handleCopyText(mockClientDetails.address, "Dirección")}
                title="Copiar Dirección"
              >
                <MapPin className="w-5 h-5 text-slate-400 mt-0.5 shrink-0" />
                <div>
                  <div className="text-xs text-slate-500 font-medium">Dirección Comercial</div>
                  <div className="text-sm font-medium text-slate-300 leading-normal">{mockClientDetails.address}</div>
                </div>
              </div>
            </div>
          </div>

          <hr className="border-dark-border" />

          {/* Límites Financieros */}
          <div className="grid grid-cols-2 gap-4">
            <div className="p-4 rounded-xl bg-slate-900/40 border border-dark-border">
              <div className="flex items-center gap-1.5 text-slate-500 mb-1">
                <DollarSign className="w-4 h-4 text-green-400" />
                <span className="text-xs font-medium">Línea de Crédito</span>
              </div>
              <div className="text-lg font-semibold text-white">{mockClientDetails.creditLimit}</div>
              <div className="text-[10px] text-green-400 font-bold mt-0.5">Aprobado y Vigente</div>
            </div>

            <div className="p-4 rounded-xl bg-slate-900/40 border border-dark-border">
              <div className="flex items-center gap-1.5 text-slate-500 mb-1">
                <FileSpreadsheet className="w-4 h-4 text-corporate-blue" />
                <span className="text-xs font-medium">Ejecutivo Asignado</span>
              </div>
              <div className="text-sm font-semibold text-slate-200">{mockClientDetails.executive}</div>
              <div className="text-[10px] text-slate-400 mt-0.5">División Corporativa B2B</div>
            </div>
          </div>

        </div>

        {/* Footer con acción de cierre rápida */}
        <div className="bg-dark-bg px-6 py-4 border-t border-dark-border flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2 bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs rounded-xl shadow transition duration-200 cursor-pointer"
          >
            Cerrar Consulta
          </button>
        </div>

      </div>
    </div>
  );
}
