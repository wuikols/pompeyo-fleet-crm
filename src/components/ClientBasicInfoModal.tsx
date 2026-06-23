"use client";

import { useEffect, useState } from "react";
import { X, Building2, Phone, Mail, MapPin, User, ExternalLink, Loader2 } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

interface ClientBasicInfoModalProps {
  isOpen: boolean;
  onClose: () => void;
  clientId: string;
}

export function ClientBasicInfoModal({ isOpen, onClose, clientId }: ClientBasicInfoModalProps) {
  const [client, setClient] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    if (isOpen) window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen || !clientId) return;
    setLoading(true);
    setClient(null);
    fetch(`/api/clients/${clientId}`)
      .then(r => r.ok ? r.json() : null)
      .then(data => setClient(data))
      .catch(() => setClient(null))
      .finally(() => setLoading(false));
  }, [isOpen, clientId]);

  if (!isOpen) return null;

  const primaryContact = client?.contacts?.find((c: any) => c.isPrimary) ?? client?.contacts?.[0];

  const handleCopy = (text: string, field: string) => {
    navigator.clipboard.writeText(text).then(() => {
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 1800);
    });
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
        {/* Header */}
        <div className="bg-gradient-to-r from-corporate-blue/20 to-corporate-orange/10 px-6 py-5 border-b border-dark-border flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-corporate-blue/10 flex items-center justify-center border border-corporate-blue/30">
              <Building2 className="w-5 h-5 text-corporate-blue" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-white leading-tight">Ficha Rápida de Cliente</h3>
              <p className="text-xs text-slate-400 mt-0.5">Datos de contacto</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="relative p-2 text-slate-400 hover:text-white rounded-xl bg-slate-800/40 hover:bg-corporate-orange/10 border border-slate-700/50 hover:border-corporate-orange/40 transition-all duration-300 group shadow-md cursor-pointer"
            title="Cerrar"
          >
            <X className="w-5 h-5 transition-transform duration-300 group-hover:rotate-90 group-hover:scale-110" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5">
          {loading && (
            <div className="flex items-center justify-center py-10 gap-3 text-slate-400">
              <Loader2 className="w-5 h-5 animate-spin" />
              <span className="text-sm">Cargando datos del cliente...</span>
            </div>
          )}

          {!loading && !client && (
            <p className="text-center text-slate-400 text-sm py-8">No se encontraron datos del cliente.</p>
          )}

          {!loading && client && (
            <>
              {/* Razón social + RUT */}
              <div>
                <div className="text-xs font-medium text-slate-500 uppercase tracking-wider mb-1">Razón Social</div>
                <h4 className="text-xl font-semibold text-white tracking-tight">{client.name}</h4>
                {client.rut && (
                  <span className="inline-block mt-1.5 bg-slate-800 text-slate-300 text-xs px-2.5 py-0.5 rounded-full border border-slate-700">
                    RUT: {client.rut}
                  </span>
                )}
              </div>

              <hr className="border-dark-border" />

              {/* Contacto */}
              <div className="space-y-3">
                <h5 className="text-xs font-bold text-corporate-orange uppercase tracking-wider">Contacto</h5>

                {primaryContact && (
                  <div className="flex items-start gap-3 p-3 rounded-xl bg-dark-bg/60 border border-dark-border">
                    <User className="w-5 h-5 text-slate-400 mt-0.5 shrink-0" />
                    <div>
                      <div className="text-xs text-slate-500 font-medium">Contacto Principal</div>
                      <div className="text-sm font-bold text-slate-200">{primaryContact.name}</div>
                      {primaryContact.role && (
                        <div className="text-xs text-slate-400">{primaryContact.role}</div>
                      )}
                    </div>
                  </div>
                )}

                {/* Teléfono */}
                {(primaryContact?.phone || client.phone) && (
                  <div
                    className="flex items-center justify-between p-3 rounded-xl bg-dark-bg/60 border border-dark-border hover:border-slate-600 transition-colors cursor-pointer group"
                    onClick={() => handleCopy(primaryContact?.phone ?? client.phone, "phone")}
                    title="Copiar teléfono"
                  >
                    <div className="flex items-center gap-3">
                      <Phone className="w-5 h-5 text-slate-400 shrink-0" />
                      <div>
                        <div className="text-xs text-slate-500 font-medium">Teléfono</div>
                        <div className="text-sm font-bold text-slate-200 group-hover:text-corporate-blue transition-colors">
                          {primaryContact?.phone ?? client.phone}
                        </div>
                      </div>
                    </div>
                    {copiedField === "phone" && (
                      <span className="text-xs text-green-400 font-semibold animate-in fade-in duration-150 mr-2">¡Copiado!</span>
                    )}
                    {/* WhatsApp */}
                    <a
                      href={`https://wa.me/${(primaryContact?.phone ?? client.phone ?? "").replace(/[^0-9]/g, "")}`}
                      target="_blank"
                      rel="noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="p-2 hover:bg-green-500/10 text-slate-400 hover:text-green-400 rounded-lg transition-all cursor-pointer"
                      title="Abrir WhatsApp"
                    >
                      <Image src="/whatsapp-icon.png" alt="WhatsApp" width={18} height={18} className="opacity-70 hover:opacity-100" />
                    </a>
                  </div>
                )}

                {/* Email */}
                {(primaryContact?.email || client.email) && (
                  <div
                    className="flex items-center gap-3 p-3 rounded-xl bg-dark-bg/60 border border-dark-border hover:border-slate-600 transition-colors cursor-pointer group"
                    onClick={() => handleCopy(primaryContact?.email ?? client.email, "Email")}
                    title="Copiar email"
                  >
                    <Mail className="w-5 h-5 text-slate-400 shrink-0" />
                    <div>
                      <div className="text-xs text-slate-500 font-medium">Email Comercial</div>
                      <div className="text-sm font-bold text-slate-200 group-hover:text-corporate-blue transition-colors">
                        {primaryContact?.email ?? client.email}
                      </div>
                    </div>
                  </div>
                )}

                {/* Dirección */}
                {client.address && (
                  <div className="flex items-start gap-3 p-3 rounded-xl bg-dark-bg/60 border border-dark-border">
                    <MapPin className="w-5 h-5 text-slate-400 mt-0.5 shrink-0" />
                    <div>
                      <div className="text-xs text-slate-500 font-medium">Dirección</div>
                      <div className="text-sm text-slate-300 leading-normal">{client.address}</div>
                    </div>
                  </div>
                )}

                {/* Ejecutivo asignado */}
                {(client.owner?.name || client.creator?.name) && (
                  <div className="flex items-center gap-3 p-3 rounded-xl bg-dark-bg/60 border border-dark-border">
                    <User className="w-5 h-5 text-slate-400 shrink-0" />
                    <div>
                      <div className="text-xs text-slate-500 font-medium">Ejecutivo Asignado</div>
                      <div className="text-sm font-semibold text-slate-200">{client.owner?.name ?? client.creator?.name}</div>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="bg-dark-bg px-6 py-4 border-t border-dark-border flex items-center justify-between">
          {client && (
            <Link
              href={`/clientes/${clientId}`}
              onClick={onClose}
              className="flex items-center gap-1.5 text-xs text-corporate-blue hover:underline"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Ver ficha completa
            </Link>
          )}
          <button
            onClick={onClose}
            className="ml-auto px-5 py-2 bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs rounded-xl shadow transition duration-200 cursor-pointer"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}
