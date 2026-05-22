"use client";

import { X, TrendingUp, Building2, User, Phone, FileText } from "lucide-react";
import { useState, useEffect } from "react";

interface NewOpportunityModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave?: (data: { empresa: string; contacto: string; telefono: string; tipoGestion: string; notas: string }) => void;
}

const TIPOS_GESTION = [
  { value: "Llamada", label: "📞 Llamada" },
  { value: "Reunión", label: "🤝 Reunión" },
  { value: "Visita", label: "🚗 Visita en Terreno" },
  { value: "Cotización", label: "📄 Solicitud de Cotización" },
  { value: "Otro", label: "💬 Otro" },
];

export default function NewOpportunityModal({ isOpen, onClose, onSave }: NewOpportunityModalProps) {
  const [empresa, setEmpresa] = useState("");
  const [contacto, setContacto] = useState("");
  const [telefono, setTelefono] = useState("");
  const [tipoGestion, setTipoGestion] = useState("Llamada");
  const [notas, setNotas] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    if (isOpen) {
      window.addEventListener("keydown", handleKeyDown);
      setEmpresa(""); setContacto(""); setTelefono(""); setTipoGestion("Llamada"); setNotas(""); setErrors({});
    }
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const newErrors: Record<string, string> = {};
    if (!empresa.trim()) newErrors.empresa = "Ingresa el nombre o RUT de la empresa";
    if (!contacto.trim()) newErrors.contacto = "Ingresa el nombre del contacto";
    if (Object.keys(newErrors).length > 0) { setErrors(newErrors); return; }
    onSave?.({ empresa: empresa.trim(), contacto: contacto.trim(), telefono: telefono.trim(), tipoGestion, notas: notas.trim() });
    onClose();
  };

  const inputCls = (field: string) =>
    `w-full rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:border-transparent transition-all placeholder:text-slate-500 ${
      errors[field] ? "border-red-500 focus:ring-red-500" : "focus:ring-corporate-blue"
    }`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200"
        onClick={onClose}
      />
      <div
        className="relative w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200"
        style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}
      >
        {/* Header */}
        <div
          className="px-6 py-4 flex items-center justify-between"
          style={{ borderBottom: '1px solid var(--card-border)' }}
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-corporate-orange/20 flex items-center justify-center border border-corporate-orange/30">
              <TrendingUp className="w-5 h-5 text-corporate-orange" />
            </div>
            <div>
              <h2 className="text-lg font-semibold" style={{ color: 'var(--heading-text)' }}>Nueva Oportunidad</h2>
              <p className="text-xs" style={{ color: 'var(--muted-text)' }}>Registra un nuevo lead o gestión comercial</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl transition-all duration-300 group cursor-pointer"
            style={{ color: 'var(--muted-text)', background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}
            onMouseEnter={(e) => {
              e.currentTarget.style.color = 'var(--heading-text)';
              e.currentTarget.style.background = 'var(--table-row-hover)';
              e.currentTarget.style.borderColor = 'rgba(255,92,0,0.4)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.color = 'var(--muted-text)';
              e.currentTarget.style.background = 'var(--card-bg)';
              e.currentTarget.style.borderColor = 'var(--card-border)';
            }}
            title="Cerrar"
          >
            <X className="w-5 h-5 transition-transform duration-300 group-hover:rotate-90 group-hover:scale-110" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} noValidate className="p-6 space-y-5">
          {/* Empresa */}
          <div className="space-y-1.5">
            <label className="text-sm font-semibold flex items-center gap-2" style={{ color: 'var(--heading-text)' }}>
              <Building2 className="w-4 h-4 text-corporate-blue" />
              Empresa / RUT *
            </label>
            <input
              type="text"
              placeholder="Ej: Constructora Andes S.A. o 76.123.456-7"
              value={empresa}
              onChange={(e) => { setEmpresa(e.target.value); if (errors.empresa) setErrors(prev => { const n = {...prev}; delete n.empresa; return n; }); }}
              className={inputCls("empresa")}
              style={{ background: 'var(--input-bg)', border: `1px solid ${errors.empresa ? '#ef4444' : 'var(--input-border)'}`, color: 'var(--input-text)' }}
            />
            {errors.empresa && <p className="text-xs text-red-400">{errors.empresa}</p>}
          </div>

          {/* Contacto + Teléfono */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-sm font-semibold flex items-center gap-2" style={{ color: 'var(--heading-text)' }}>
                <User className="w-4 h-4 text-corporate-blue" />
                Contacto *
              </label>
              <input
                type="text"
                placeholder="Nombre del contacto"
                value={contacto}
                onChange={(e) => { setContacto(e.target.value); if (errors.contacto) setErrors(prev => { const n = {...prev}; delete n.contacto; return n; }); }}
                className={inputCls("contacto")}
                style={{ background: 'var(--input-bg)', border: `1px solid ${errors.contacto ? '#ef4444' : 'var(--input-border)'}`, color: 'var(--input-text)' }}
              />
              {errors.contacto && <p className="text-xs text-red-400">{errors.contacto}</p>}
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-semibold flex items-center gap-2" style={{ color: 'var(--heading-text)' }}>
                <Phone className="w-4 h-4 text-corporate-blue" />
                Teléfono
              </label>
              <input
                type="tel"
                placeholder="+56 9 1234 5678"
                value={telefono}
                onChange={(e) => setTelefono(e.target.value)}
                className={inputCls("telefono")}
                style={{ background: 'var(--input-bg)', border: '1px solid var(--input-border)', color: 'var(--input-text)' }}
              />
            </div>
          </div>

          {/* Tipo de gestión */}
          <div className="space-y-2">
            <label className="text-sm font-semibold" style={{ color: 'var(--heading-text)' }}>Tipo de Gestión</label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {TIPOS_GESTION.map((tipo) => (
                <button
                  key={tipo.value}
                  type="button"
                  onClick={() => setTipoGestion(tipo.value)}
                  className="px-3 py-2 rounded-lg text-xs font-semibold transition-all text-left"
                  style={
                    tipoGestion === tipo.value
                      ? { background: 'rgba(0,77,230,0.15)', color: '#60a5fa', border: '1px solid rgba(0,77,230,0.4)' }
                      : { background: 'var(--table-header-bg)', color: 'var(--muted-text)', border: '1px solid var(--card-border)' }
                  }
                >
                  {tipo.label}
                </button>
              ))}
            </div>
          </div>

          {/* Notas */}
          <div className="space-y-1.5">
            <label className="text-sm font-semibold flex items-center gap-2" style={{ color: 'var(--heading-text)' }}>
              <FileText className="w-4 h-4 text-corporate-blue" />
              Notas / Descripción
            </label>
            <textarea
              placeholder="¿Qué necesita el cliente? ¿Cuántos vehículos? ¿Algún detalle relevante?"
              value={notas}
              onChange={(e) => setNotas(e.target.value)}
              rows={3}
              className="w-full rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all placeholder:text-slate-500 resize-none"
              style={{ background: 'var(--input-bg)', border: '1px solid var(--input-border)', color: 'var(--input-text)' }}
            />
          </div>

          {/* Actions */}
          <div className="flex justify-end gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-lg text-sm font-medium transition-colors"
              style={{ color: 'var(--muted-text)', background: 'var(--table-header-bg)', border: '1px solid var(--card-border)' }}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 bg-corporate-orange hover:bg-corporate-orangeDark text-white rounded-lg text-sm font-bold shadow-[0_0_15px_rgba(255,92,0,0.3)] transition-all flex items-center gap-2"
            >
              <TrendingUp className="w-4 h-4" />
              Registrar Oportunidad
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
