"use client";

import { X, Building2, User, Phone, Mail, MapPin, Briefcase, Plus, Trash2, Car, AlertCircle, Globe, Search, ExternalLink } from "lucide-react";
import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { chileData } from "@/lib/chile-data";
import { formatRut, validateRut, formatPhone, validateEmail, validatePhone } from "@/lib/utils/formatters";
import SiiActivitySelector from "./SiiActivitySelector";

interface NewClientModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialData?: any; // To populate form in edit mode
  onSave?: (client: any) => void;
  currentUserId?: string;       // Usuario logueado — para cargar SUS carteras al crear
  currentUserRole?: string;     // "Administrador" | "Jefatura" | "Vendedor"
}

export default function NewClientModal({ isOpen, onClose, initialData, onSave, currentUserId, currentUserRole }: NewClientModalProps) {
  const router = useRouter();
  const [isSaving, setIsSaving] = useState(false);
  const initialRenewal = initialData?.fleetRenewalMonths ?? null;
  const initialRenewalValue = initialRenewal
    ? (initialRenewal % 12 === 0 ? String(initialRenewal / 12) : String(initialRenewal))
    : "";
  const initialRenewalUnit: "meses" | "años" = initialRenewal && initialRenewal % 12 === 0 ? "años" : "meses";

  const sortedContacts = initialData?.contacts
    ? [...initialData.contacts].sort((a, b) => (b.isPrimary ? 1 : 0) - (a.isPrimary ? 1 : 0))
    : [];

  const [formData, setFormData] = useState({
    rut: initialData?.rut || "",
    name: initialData?.name || "",
    industry: initialData?.industry || "",
    size: initialData?.size || "",
    fleetSize: initialData?.fleetSize || "",
    region: initialData?.region || "",
    provincia: initialData?.provincia || "",
    comuna: initialData?.comuna || "",
    address: initialData?.address || "",
    secondaryAddress: initialData?.secondaryAddress || "",
    website: initialData?.website || "",
    renewalValue: initialRenewalValue,
    renewalUnit: initialRenewalUnit,
    primaryContact: {
      id: sortedContacts[0]?.id || "",
      name: sortedContacts[0]?.name || "",
      email: sortedContacts[0]?.email || "",
      phone: sortedContacts[0]?.phone ? formatPhone(sortedContacts[0].phone) : "",
      role: sortedContacts[0]?.role || ""
    },
    additionalContacts: (sortedContacts.slice(1) || []).map(c => ({
      id: c.id || "",
      name: c.name || "",
      email: c.email || "",
      phone: c.phone ? formatPhone(c.phone) : "",
      role: c.role || ""
    })) as { id?: string; name: string; email: string; phone: string; role: string }[],
    legalRepresentatives: (initialData?.legalRepresentatives || []).map((lr: any) => ({ name: lr.name || "", rut: lr.rut || "" })) as { name: string; rut: string }[]
  });

  const [vehicleCount, setVehicleCount] = useState<number | "">(
    initialData?.vehicles !== undefined ? initialData.vehicles : (initialData?.vehiclesCount || "")
  );
  const [errors, setErrors] = useState<Record<string, string>>({});

  // ── Búsqueda automática por RUT ──
  const [rutSearchResult, setRutSearchResult] = useState<{ id: string; name: string; status: string } | null | "loading">(null);
  const rutDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isEditMode = !!initialData;

  // ── Ejecutivo Responsable y Convenios ──
  const [users, setUsers] = useState<any[]>([]);
  const [agreements, setAgreements] = useState<any[]>([]);
  const [selectedOwnerId, setSelectedOwnerId] = useState<string>("");
  const [selectedAgreementIds, setSelectedAgreementIds] = useState<string[]>([]);
  const [hasAgreement, setHasAgreement] = useState(false);
  const [showConvenioConfirm, setShowConvenioConfirm] = useState(false);
  const [loadingConfig, setLoadingConfig] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setLoadingConfig(true);
    
    // Cargar convenios y usuarios en paralelo
    Promise.all([
      fetch("/api/agreements").then((r) => (r.ok ? r.json() : [])),
      fetch("/api/users").then((r) => (r.ok ? r.json() : [])),
    ])
      .then(([aggsData, usersData]) => {
        setAgreements(Array.isArray(aggsData) ? aggsData : []);
        setUsers(Array.isArray(usersData) ? usersData : []);
        
        // Inicializar Ejecutivo Responsable
        if (isEditMode) {
          setSelectedOwnerId(initialData?.ownerId || initialData?.creatorId || "");
          const initialAgreementIds = initialData?.agreements
            ? initialData.agreements.map((a: any) => a.agreementId)
            : [];
          setSelectedAgreementIds(initialAgreementIds);
          setHasAgreement(initialAgreementIds.length > 0);
        } else {
          // Si estamos creando un cliente nuevo:
          // Si es un vendedor, se auto-asigna a sí mismo
          setSelectedOwnerId(currentUserId || "");
          setSelectedAgreementIds([]);
          setHasAgreement(false);
        }
      })
      .catch((err) => console.error("Error al cargar config de cliente:", err))
      .finally(() => setLoadingConfig(false));
  }, [isOpen, isEditMode, initialData, currentUserId]);

  // Auto-calculate fleetSize + size based on vehicleCount
  // Rangos: Tramo 1: 1-5, Tramo 2: 6-99, Grandes Cuentas: 100+
  useEffect(() => {
    if (typeof vehicleCount === 'number' && vehicleCount > 0) {
      if (vehicleCount >= 100) setFormData(prev => ({ ...prev, fleetSize: "Grandes Cuentas", size: "Gran Empresa" }));
      else if (vehicleCount >= 6) setFormData(prev => ({ ...prev, fleetSize: "Tramo 2", size: "Mediana" }));
      else setFormData(prev => ({ ...prev, fleetSize: "Tramo 1", size: "Pequeña" }));
    } else {
      setFormData(prev => ({ ...prev, fleetSize: "", size: "" }));
    }
  }, [vehicleCount]);

  // Búsqueda por RUT con debounce (solo en modo creación)
  useEffect(() => {
    if (isEditMode) return;
    if (rutDebounceRef.current) clearTimeout(rutDebounceRef.current);
    const rut = formData.rut;
    if (!rut || !validateRut(rut)) {
      setRutSearchResult(null);
      return;
    }
    setRutSearchResult("loading");
    rutDebounceRef.current = setTimeout(async () => {
      try {
        const res = await fetch(`/api/clients?rut=${encodeURIComponent(rut)}`);
        const data = await res.json();
        setRutSearchResult(Array.isArray(data) && data.length > 0 ? data[0] : null);
      } catch {
        setRutSearchResult(null);
      }
    }, 500);
    return () => { if (rutDebounceRef.current) clearTimeout(rutDebounceRef.current); };
  }, [formData.rut, isEditMode]);

  // Escape key listener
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

  // Reset form when modal opens/closes
  useEffect(() => {
    if (!isOpen) {
      setErrors({});
      setRutSearchResult(null);
    } else if (initialData) {
      // ── Modo edición: cargar datos del cliente existente ─────────────────
      const reload = initialData.fleetRenewalMonths ?? null;
      const reloadValue = reload ? (reload % 12 === 0 ? String(reload / 12) : String(reload)) : "";
      const reloadUnit: "meses" | "años" = reload && reload % 12 === 0 ? "años" : "meses";
      const sorted = initialData.contacts
        ? [...initialData.contacts].sort((a, b) => (b.isPrimary ? 1 : 0) - (a.isPrimary ? 1 : 0))
        : [];
      setFormData({
        rut: initialData.rut || "",
        name: initialData.name || "",
        industry: initialData.industry || "",
        size: initialData.size || "",
        fleetSize: initialData.fleetSize || "",
        region: initialData.region || "",
        provincia: initialData.provincia || "",
        comuna: initialData.comuna || "",
        address: initialData.address || "",
        secondaryAddress: initialData.secondaryAddress || "",
        website: initialData.website || "",
        renewalValue: reloadValue,
        renewalUnit: reloadUnit,
        primaryContact: {
          id: sorted[0]?.id || "",
          name: sorted[0]?.name || "",
          email: sorted[0]?.email || "",
          phone: sorted[0]?.phone ? formatPhone(sorted[0].phone) : "",
          role: sorted[0]?.role || ""
        },
        additionalContacts: (sorted.slice(1) || []).map(c => ({
          id: c.id || "",
          name: c.name || "",
          email: c.email || "",
          phone: c.phone ? formatPhone(c.phone) : "",
          role: c.role || ""
        })) as { id?: string; name: string; email: string; phone: string; role: string }[],
        legalRepresentatives: (initialData.legalRepresentatives || []).map((lr: any) => ({ name: lr.name || "", rut: lr.rut || "" })) as { name: string; rut: string }[]
      });
      setVehicleCount(initialData.vehicles !== undefined ? initialData.vehicles : (initialData.vehiclesCount || ""));
      setSelectedOwnerId(initialData.ownerId || initialData.creatorId || "");
      const initialAgreementIds = initialData.agreements
        ? initialData.agreements.map((a: any) => a.agreementId)
        : [];
      setSelectedAgreementIds(initialAgreementIds);
      setHasAgreement(initialAgreementIds.length > 0);
    } else {
      // ── Modo nuevo: limpiar todo al abrir el modal ────────────────────────
      setFormData({
        rut: "",
        name: "",
        industry: "",
        size: "",
        fleetSize: "",
        region: "",
        provincia: "",
        comuna: "",
        address: "",
        secondaryAddress: "",
        website: "",
        renewalValue: "",
        renewalUnit: "meses",
        primaryContact: { id: "", name: "", email: "", phone: "", role: "" },
        additionalContacts: [],
        legalRepresentatives: [],
      });
      setVehicleCount("");
      setSelectedOwnerId(currentUserId || "");
      setSelectedAgreementIds([]);
      setHasAgreement(false);
      setErrors({});
    }
  }, [isOpen, initialData]);

  const availableProvincias = chileData.find(r => r.region === formData.region)?.provincias || [];
  const availableComunas = availableProvincias.find(p => p.provincia === formData.provincia)?.comunas || [];

  if (!isOpen) return null;

  const validateField = (field: string, value: string) => {
    const newErrors = { ...errors };

    if (field === "rut") {
      if (!validateRut(value)) newErrors.rut = "RUT inválido. Formato: 12.345.678-9";
      else delete newErrors.rut;
    }
    
    if (field === "primaryContact.name") {
      if (!value || !value.trim()) newErrors["primaryContact.name"] = "El nombre del contacto es obligatorio";
      else delete newErrors["primaryContact.name"];
    }

    if (field === "primaryContact.role") {
      if (!value) newErrors["primaryContact.role"] = "El cargo del contacto es obligatorio";
      else delete newErrors["primaryContact.role"];
    }

    if (field === "primaryContact.email") {
      if (!value) newErrors["primaryContact.email"] = "El correo electrónico es obligatorio";
      else if (!validateEmail(value)) newErrors["primaryContact.email"] = "Correo electrónico inválido";
      else delete newErrors["primaryContact.email"];
    }

    if (field === "primaryContact.phone") {
      if (value && !validatePhone(value)) newErrors["primaryContact.phone"] = "Formato de teléfono inválido (ej: +56 9 1234 5678, +56 2 2123 4567 o +56 32 234 5678)";
      else delete newErrors["primaryContact.phone"];
    }

    // Check additional contacts
    if (field.startsWith("additionalContacts")) {
      const match = field.match(/additionalContacts\.(\d+)\.(name|role|email|phone)/);
      if (match) {
        const index = parseInt(match[1]);
        const type = match[2];
        if (type === "name") {
          if (!value || !value.trim()) newErrors[`additionalContacts.${index}.name`] = "El nombre del contacto es obligatorio";
          else delete newErrors[`additionalContacts.${index}.name`];
        }
        if (type === "role") {
          if (!value) newErrors[`additionalContacts.${index}.role`] = "El cargo del contacto es obligatorio";
          else delete newErrors[`additionalContacts.${index}.role`];
        }
        if (type === "email") {
          if (!value) newErrors[`additionalContacts.${index}.email`] = "El correo electrónico es obligatorio";
          else if (!validateEmail(value)) newErrors[`additionalContacts.${index}.email`] = "Correo electrónico inválido";
          else delete newErrors[`additionalContacts.${index}.email`];
        }
        if (type === "phone") {
          if (value && !validatePhone(value)) newErrors[`additionalContacts.${index}.phone`] = "Formato de teléfono inválido (ej: +56 9 1234 5678, +56 2 2123 4567 o +56 32 234 5678)";
          else delete newErrors[`additionalContacts.${index}.phone`];
        }
      }
    }

    setErrors(newErrors);
  };

  const addLegalRepresentative = () => {
    setFormData(prev => ({
      ...prev,
      legalRepresentatives: [...prev.legalRepresentatives, { name: "", rut: "" }]
    }));
  };

  const removeLegalRepresentative = (index: number) => {
    setFormData(prev => ({
      ...prev,
      legalRepresentatives: prev.legalRepresentatives.filter((_, i) => i !== index)
    }));
  };

  const updateLegalRepresentative = (index: number, field: "name" | "rut", value: string) => {
    setFormData(prev => {
      const updated = [...prev.legalRepresentatives];
      updated[index] = { ...updated[index], [field]: value };
      return { ...prev, legalRepresentatives: updated };
    });
  };

  const validateForm = () => {
    const newErrors: Record<string, string> = {};

    if (!validateRut(formData.rut)) newErrors.rut = "RUT inválido. Formato: 12.345.678-9";

    // Contacto principal obligatorio
    if (!formData.primaryContact.name || !formData.primaryContact.name.trim()) {
      newErrors["primaryContact.name"] = "El nombre del contacto es obligatorio";
    }
    if (!formData.primaryContact.role) {
      newErrors["primaryContact.role"] = "El cargo del contacto es obligatorio";
    }
    if (!formData.primaryContact.email) {
      newErrors["primaryContact.email"] = "El correo electrónico es obligatorio";
    } else if (!validateEmail(formData.primaryContact.email)) {
      newErrors["primaryContact.email"] = "Correo electrónico inválido";
    }

    if (formData.primaryContact.phone && !validatePhone(formData.primaryContact.phone)) {
      newErrors["primaryContact.phone"] = "Formato de teléfono inválido (ej: +56 9 1234 5678, +56 2 2123 4567 o +56 32 234 5678)";
    }



    // Contactos adicionales: obligatorios si se añadieron al formulario
    formData.additionalContacts.forEach((contact, index) => {
      if (!contact.name || !contact.name.trim()) {
        newErrors[`additionalContacts.${index}.name`] = "El nombre del contacto es obligatorio";
      }
      if (!contact.role) {
        newErrors[`additionalContacts.${index}.role`] = "El cargo del contacto es obligatorio";
      }
      if (!contact.email) {
        newErrors[`additionalContacts.${index}.email`] = "El correo electrónico es obligatorio";
      } else if (!validateEmail(contact.email)) {
        newErrors[`additionalContacts.${index}.email`] = "Correo electrónico inválido";
      }
      if (contact.phone && !validatePhone(contact.phone)) {
        newErrors[`additionalContacts.${index}.phone`] = "Formato de teléfono inválido (ej: +56 9 1234 5678, +56 2 2123 4567 o +56 32 234 5678)";
      }
    });

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // Construye el payload y dispara onSave (creación/edición real).
  const submitClient = async () => {
    setIsSaving(true);
    try {
      const renewalNum = formData.renewalValue ? Number(formData.renewalValue) : null;
      const fleetRenewalMonths = renewalNum
        ? (formData.renewalUnit === "años" ? renewalNum * 12 : renewalNum)
        : null;
      const clientData = {
        ...formData,
        vehicleCount,
        fleetRenewalMonths,
        ownerId: selectedOwnerId || null,
        agreementIds: hasAgreement ? selectedAgreementIds : [],
      };
      if (onSave) {
        await onSave(clientData);
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;
    // Al crear un cliente sin convenio marcado, pedir confirmación (modal).
    if (!isEditMode && !hasAgreement) {
      setShowConvenioConfirm(true);
      return;
    }
    await submitClient();
  };

  const addContact = () => {
    if (formData.additionalContacts.length < 2) {
      setFormData({
        ...formData,
        additionalContacts: [
          ...formData.additionalContacts,
          { id: "", name: "", email: "", phone: "", role: "" }
        ]
      });
    }
  };

  const removeContact = (index: number) => {
    const newContacts = [...formData.additionalContacts];
    newContacts.splice(index, 1);
    setFormData({ ...formData, additionalContacts: newContacts });
  };

  const updateAdditionalContact = (index: number, field: string, value: string) => {
    const newContacts = [...formData.additionalContacts];
    newContacts[index] = { ...newContacts[index], [field]: value };
    setFormData({ ...formData, additionalContacts: newContacts });
  };

  const roleOptions = [
    "Gerente",
    "Subgerente",
    "Encargado de Compras",
    "Jefe de Flota",
    "Asistente Administrativo",
    "Secretaria",
    "Junior",
    "Otro"
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6">
      {/* Backdrop */}
      <div 
        className="absolute inset-0 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200"
        onClick={onClose}
      />
      
      {/* Modal */}
      <div className="relative w-full max-w-4xl bg-dark-surface border border-dark-border rounded-2xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200 flex flex-col max-h-[90vh]">
        <div className="p-6 border-b border-dark-border flex items-center justify-between bg-dark-bg shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-corporate-blue/20 flex items-center justify-center border border-corporate-blue/30">
              <Building2 className="w-5 h-5 text-corporate-blue" />
            </div>
            <div>
              <h2 className="text-xl font-semibold text-white">{isEditMode ? "Editar Cliente Empresa" : "Nuevo Cliente Empresa"}</h2>
              <p className="text-sm text-slate-400">{isEditMode ? "Actualiza los datos del cliente B2B" : "Ingresa los datos para registrar un nuevo cliente B2B"}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="relative p-2 rounded-xl transition-all duration-300 group shadow-md shrink-0 cursor-pointer"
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

        <form onSubmit={handleSubmit} noValidate className="flex flex-col flex-1 overflow-hidden">
          <div className="p-6 overflow-y-auto custom-scrollbar flex-1 space-y-8">
            {/* Información de la Empresa */}
            <div>
              <h3 className="text-sm font-bold text-corporate-blue uppercase tracking-wider mb-4 flex items-center gap-2">
                <Briefcase className="w-4 h-4" />
                Información de la Empresa
              </h3>
              <div className="space-y-6">
                {/* Fila 1: RUT - Razón Social */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-1.5 md:col-span-1">
                    <label className="text-sm font-medium text-slate-300">RUT Empresa *</label>
                    <input 
                      required
                      type="text" 
                      placeholder="Ej: 76.123.456-7"
                      className={`w-full bg-slate-800/50 border rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:border-transparent transition-all placeholder:text-slate-500 ${errors.rut ? 'border-red-500 focus:ring-red-500' : 'border-dark-border focus:ring-corporate-blue'}`}
                      value={formData.rut}
                      onChange={(e) => setFormData({...formData, rut: formatRut(e.target.value)})}
                      onBlur={() => validateField("rut", formData.rut)}
                    />
                    {errors.rut && <p className="text-xs text-red-400 flex items-center gap-1"><AlertCircle className="w-3 h-3"/>{errors.rut}</p>}
                    {!errors.rut && rutSearchResult === "loading" && (
                      <p className="text-xs text-slate-400 flex items-center gap-1">
                        <Search className="w-3 h-3 animate-pulse" /> Buscando en base de datos...
                      </p>
                    )}
                    {!errors.rut && rutSearchResult && rutSearchResult !== "loading" && (
                      <div className="mt-1 flex items-start gap-2 bg-orange-100 border border-orange-400 dark:bg-orange-500/10 dark:border-orange-500/40 rounded-lg px-3 py-2">
                        <AlertCircle className="w-4 h-4 text-orange-600 dark:text-orange-400 shrink-0 mt-0.5" />
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-semibold text-orange-800 dark:text-orange-300">Este RUT ya está registrado</p>
                          <p className="text-xs text-orange-700 dark:text-orange-400/80 truncate">{rutSearchResult.name}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => { onClose(); router.push(`/clientes/${rutSearchResult.id}`); }}
                          className="text-xs text-orange-700 hover:text-orange-900 dark:text-orange-300 dark:hover:text-orange-100 font-medium flex items-center gap-1 shrink-0 transition-colors"
                        >
                          Ver <ExternalLink className="w-3 h-3" />
                        </button>
                      </div>
                    )}
                  </div>
                  <div className="space-y-1.5 md:col-span-2">
                    <label className="text-sm font-medium text-slate-300">Razón Social *</label>
                    <input 
                      required
                      type="text" 
                      placeholder="Ej: Constructora Andes S.A."
                      className="w-full bg-slate-800/50 border border-dark-border rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue focus:border-transparent transition-all placeholder:text-slate-500"
                      value={formData.name}
                      onChange={(e) => setFormData({...formData, name: e.target.value.toUpperCase()})}
                    />
                  </div>
                </div>
                
                {/* Fila 2: Industria / Rubro - Cantidad de Vehículos */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium text-slate-300">Industria / Rubro *</label>
                          <SiiActivitySelector
                            required
                            value={formData.industry}
                            onChange={(val) => setFormData({...formData, industry: val})}
                          />
                  </div>
                  
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium text-slate-300 flex items-center gap-1.5">
                      <Car className="w-4 h-4 text-corporate-orange" />
                      Cantidad de Vehículos *
                    </label>
                    <div className="flex gap-2">
                      <input
                        required
                        type="number"
                        min="1"
                        placeholder="Ej: 15"
                        className={`w-24 bg-slate-800/50 border rounded-lg px-3 py-2.5 text-white focus:outline-none focus:ring-2 focus:border-transparent transition-all placeholder:text-slate-500 ${errors.vehicleCount ? 'border-red-500 focus:ring-red-500' : 'border-dark-border focus:ring-corporate-orange'}`}
                        value={vehicleCount === "" ? "" : vehicleCount}
                        onChange={(e) => setVehicleCount(e.target.value === "" ? "" : parseInt(e.target.value))}
                      />
                      <div className="flex-1 bg-slate-800/50 border border-dark-border rounded-lg px-4 py-2.5 text-slate-400 flex items-center text-sm">
                        {formData.size && formData.fleetSize
                          ? <span><strong className="text-slate-200">{formData.size}</strong> · {formData.fleetSize}</span>
                          : "Tamaño y tramo automáticos"}
                      </div>
                    </div>
                    {errors.vehicleCount && <p className="text-xs text-red-400">{errors.vehicleCount}</p>}
                  </div>
                </div>

                {/* Fila Renovación de Flota */}
                <div className="space-y-1.5">
                  <label className="text-sm font-medium text-slate-300 flex items-center gap-1.5">
                    <Car className="w-4 h-4 text-corporate-orange" />
                    Renovación de flota cada
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      min="1"
                      placeholder="Ej: 24"
                      className="w-32 bg-slate-800/50 border border-dark-border rounded-lg px-3 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-corporate-orange focus:border-transparent transition-all placeholder:text-slate-500"
                      value={formData.renewalValue}
                      onChange={(e) => setFormData({ ...formData, renewalValue: e.target.value })}
                    />
                    <select
                      className="w-40 bg-slate-800/50 border border-dark-border rounded-lg px-3 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-corporate-orange focus:border-transparent transition-all"
                      value={formData.renewalUnit}
                      onChange={(e) => setFormData({ ...formData, renewalUnit: e.target.value as "meses" | "años" })}
                    >
                      <option value="meses">Meses</option>
                      <option value="años">Años</option>
                    </select>
                    <div className="flex-1 bg-slate-800/50 border border-dark-border rounded-lg px-4 py-2.5 text-slate-400 flex items-center text-xs">
                      Cuenta regresiva desde la última compra
                    </div>
                  </div>
                </div>

                {/* Fila 3: Región - Provincia - Comuna */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium text-slate-300 flex items-center gap-2">Región *</label>
                    <select 
                      required
                      className="w-full bg-slate-800/50 border border-dark-border rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue focus:border-transparent transition-all"
                      value={formData.region}
                      onChange={(e) => setFormData({...formData, region: e.target.value, provincia: "", comuna: ""})}
                    >
                      <option value="">Selecciona Región</option>
                      {chileData.map((d) => <option key={d.region} value={d.region}>{d.region}</option>)}
                    </select>
                  </div>
  
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium text-slate-300 flex items-center gap-2">Provincia *</label>
                    <select 
                      required
                      disabled={!formData.region}
                      className="w-full bg-slate-800/50 border border-dark-border rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue focus:border-transparent transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                      value={formData.provincia}
                      onChange={(e) => setFormData({...formData, provincia: e.target.value, comuna: ""})}
                    >
                      <option value="">Selecciona Provincia</option>
                      {availableProvincias.map((p) => <option key={p.provincia} value={p.provincia}>{p.provincia}</option>)}
                    </select>
                  </div>
  
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium text-slate-300 flex items-center gap-2">Comuna *</label>
                    <select 
                      required
                      disabled={!formData.provincia}
                      className="w-full bg-slate-800/50 border border-dark-border rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue focus:border-transparent transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                      value={formData.comuna}
                      onChange={(e) => setFormData({...formData, comuna: e.target.value})}
                    >
                      <option value="">Selecciona Comuna</option>
                      {availableComunas.map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>
                </div>

                {/* Fila Convenios */}
                <div className="space-y-3">
                  <label className="flex items-center gap-2 text-sm font-medium text-slate-300 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={hasAgreement}
                      onChange={(e) => {
                        setHasAgreement(e.target.checked);
                        if (!e.target.checked) {
                          setSelectedAgreementIds([]);
                        }
                      }}
                      className="w-4 h-4 accent-corporate-blue cursor-pointer"
                    />
                    ¿Convenio?
                  </label>

                  {hasAgreement && (
                    <div className="space-y-1.5 animate-in slide-in-from-top-2 duration-200">
                      <div className="bg-slate-800/40 border border-dark-border rounded-lg p-3 max-h-[140px] overflow-y-auto custom-scrollbar space-y-2">
                        {agreements.length === 0 ? (
                          <p className="text-xs text-slate-500 italic">No hay convenios comerciales activos</p>
                        ) : (
                          agreements.map((agg) => {
                            const isChecked = selectedAgreementIds.includes(agg.id);
                            return (
                              <label key={agg.id} className="flex items-start gap-2.5 text-sm text-slate-300 cursor-pointer select-none hover:text-white transition-colors">
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  onChange={(e) => {
                                    if (e.target.checked) {
                                      setSelectedAgreementIds([...selectedAgreementIds, agg.id]);
                                    } else {
                                      setSelectedAgreementIds(selectedAgreementIds.filter((id) => id !== agg.id));
                                    }
                                  }}
                                  className="mt-1 w-3.5 h-3.5 accent-corporate-blue cursor-pointer"
                                />
                                <div>
                                  <span className="font-semibold">{agg.name}</span>
                                  {agg.code && <span className="text-xs text-slate-500 font-mono ml-1.5">({agg.code})</span>}
                                </div>
                              </label>
                            );
                          })
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Fila 4: Dirección Comercial Exacta - Otra dirección */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium text-slate-300 flex items-center gap-2">
                      Dirección Comercial Exacta
                    </label>
                    <div className="relative">
                      <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 w-4 h-4" />
                      <input
                        type="text"
                        placeholder="Ej: Av. Apoquindo 4501, Las Condes"
                        className="w-full bg-slate-800/50 border border-dark-border rounded-lg pl-10 pr-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue focus:border-transparent transition-all placeholder:text-slate-500"
                        value={formData.address}
                        onChange={(e) => setFormData({...formData, address: e.target.value})}
                      />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium text-slate-300 flex items-center gap-2">
                      Otra dirección (Opcional)
                    </label>
                    <div className="relative">
                      <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 w-4 h-4" />
                      <input
                        type="text"
                        placeholder="Ej: Bodega Central, Pudahuel"
                        className="w-full bg-slate-800/50 border border-dark-border rounded-lg pl-10 pr-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue focus:border-transparent transition-all placeholder:text-slate-500"
                        value={formData.secondaryAddress}
                        onChange={(e) => setFormData({...formData, secondaryAddress: e.target.value})}
                      />
                    </div>
                  </div>
                </div>

                {/* Fila 5: Sitio Web */}
                <div className="space-y-1.5">
                  <label className="text-sm font-medium text-slate-300 flex items-center gap-2">
                    <Globe className="w-4 h-4 text-corporate-blue" />
                    Sitio Web (Opcional)
                  </label>
                  <div className="relative">
                    <Globe className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 w-4 h-4" />
                    <input
                      type="url"
                      placeholder="Ej: https://www.empresa.cl"
                      className="w-full bg-slate-800/50 border border-dark-border rounded-lg pl-10 pr-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue focus:border-transparent transition-all placeholder:text-slate-500"
                      value={formData.website}
                      onChange={(e) => setFormData({ ...formData, website: e.target.value })}
                    />
                  </div>
                </div>

                {/* Representantes Legales */}
                <div className="pt-6 mt-8 border-t border-dark-border/50">
                  <h3 className="text-sm font-bold text-corporate-blue uppercase tracking-wider mb-4 flex items-center gap-2">
                    <User className="w-4 h-4" />
                    Representantes Legales
                  </h3>
                  <div className="space-y-4">
                    {formData.legalRepresentatives && formData.legalRepresentatives.map((rep, index) => (
                      <div key={index} className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 bg-dark-surface/40 rounded-xl border border-dark-border relative group">
                        <button type="button" onClick={() => removeLegalRepresentative(index)} className="absolute top-3 right-3 text-slate-500 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-opacity">
                          <Trash2 className="w-4 h-4" />
                        </button>
                        <div className="space-y-1.5">
                          <label className="text-xs font-medium text-slate-300">Nombre Completo *</label>
                          <input required type="text" value={rep.name} onChange={(e) => updateLegalRepresentative(index, 'name', e.target.value)} className="w-full bg-slate-800/50 border border-dark-border rounded-lg px-3 py-2 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue focus:border-transparent transition-all text-sm placeholder:text-slate-500" placeholder="Ej: Juan Pérez" />
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-xs font-medium text-slate-300">RUT *</label>
                          <input required type="text" value={rep.rut} onChange={(e) => updateLegalRepresentative(index, 'rut', formatRut(e.target.value))} className="w-full bg-slate-800/50 border border-dark-border rounded-lg px-3 py-2 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue focus:border-transparent transition-all text-sm placeholder:text-slate-500" placeholder="Ej: 12.345.678-9" />
                        </div>
                      </div>
                    ))}
                    <button type="button" onClick={addLegalRepresentative} className="w-full py-3 border-2 border-dashed border-dark-border hover:border-corporate-blue text-slate-400 hover:text-corporate-blue rounded-xl font-medium transition-all flex items-center justify-center gap-2 text-sm">
                      <Plus className="w-4 h-4" /> Añadir Representante Legal
                    </button>
                  </div>
                </div>

              </div>
            </div>
            {/* Contacto Principal */}
            <div>
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-bold text-corporate-orange uppercase tracking-wider flex items-center gap-2">
                  <User className="w-4 h-4" />
                  Contacto Principal
                </h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 bg-dark-surface/40 rounded-xl border border-dark-border">
                <div className="space-y-1.5">
                  <label className="text-sm font-medium text-slate-300">Nombre Completo *</label>
                  <input 
                    required
                    type="text" 
                    placeholder="Ej: Carlos Mendoza"
                    className={`w-full bg-slate-800/50 border rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:border-transparent transition-all placeholder:text-slate-500 ${errors["primaryContact.name"] ? 'border-red-500 focus:ring-red-500' : 'border-dark-border focus:ring-corporate-orange'}`}
                    value={formData.primaryContact.name}
                    onChange={(e) => {
                      setFormData({...formData, primaryContact: { ...formData.primaryContact, name: e.target.value.toUpperCase() }});
                      if (errors["primaryContact.name"]) validateField("primaryContact.name", e.target.value);
                    }}
                    onBlur={() => validateField("primaryContact.name", formData.primaryContact.name)}
                  />
                  {errors["primaryContact.name"] && <p className="text-xs text-red-400">{errors["primaryContact.name"]}</p>}
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-medium text-slate-300">Cargo *</label>
                  <select 
                    required
                    className={`w-full bg-slate-800/50 border rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:border-transparent transition-all ${errors["primaryContact.role"] ? 'border-red-500 focus:ring-red-500' : 'border-dark-border focus:ring-corporate-orange'}`}
                    value={formData.primaryContact.role}
                    onChange={(e) => {
                      setFormData({...formData, primaryContact: { ...formData.primaryContact, role: e.target.value }});
                      validateField("primaryContact.role", e.target.value);
                    }}
                    onBlur={() => validateField("primaryContact.role", formData.primaryContact.role)}
                  >
                    <option value="">Selecciona un cargo</option>
                    {roleOptions.map(r => <option key={r} value={r}>{r}</option>)}
                  </select>
                  {errors["primaryContact.role"] && <p className="text-xs text-red-400">{errors["primaryContact.role"]}</p>}
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-medium text-slate-300 flex items-center gap-2">
                    Correo Electrónico *
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 w-4 h-4" />
                    <input 
                      required
                      type="email" 
                      placeholder="correo@empresa.cl"
                      className={`w-full bg-slate-800/50 border rounded-lg pl-10 pr-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:border-transparent transition-all placeholder:text-slate-500 ${errors["primaryContact.email"] ? 'border-red-500 focus:ring-red-500' : 'border-dark-border focus:ring-corporate-orange'}`}
                      value={formData.primaryContact.email}
                      onChange={(e) => {
                        setFormData({...formData, primaryContact: { ...formData.primaryContact, email: e.target.value }});
                        if (errors["primaryContact.email"]) validateField("primaryContact.email", e.target.value);
                      }}
                      onBlur={() => validateField("primaryContact.email", formData.primaryContact.email)}
                    />
                  </div>
                  {errors["primaryContact.email"] && <p className="text-xs text-red-400">{errors["primaryContact.email"]}</p>}
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-medium text-slate-300 flex items-center gap-2">
                    Teléfono Móvil
                  </label>
                  <div className="relative">
                    <Phone className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 w-4 h-4" />
                    <input 
                      type="tel" 
                      placeholder="+56 9 1234 5678"
                      className={`w-full bg-slate-800/50 border rounded-lg pl-10 pr-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:border-transparent transition-all placeholder:text-slate-500 ${errors["primaryContact.phone"] ? 'border-red-500 focus:ring-red-500' : 'border-dark-border focus:ring-corporate-orange'}`}
                      value={formData.primaryContact.phone}
                      onChange={(e) => setFormData({...formData, primaryContact: { ...formData.primaryContact, phone: formatPhone(e.target.value) }})}
                      onBlur={() => validateField("primaryContact.phone", formData.primaryContact.phone)}
                    />
                  </div>
                  {errors["primaryContact.phone"] && <p className="text-xs text-red-400">{errors["primaryContact.phone"]}</p>}
                </div>
              </div>
            </div>

            {/* Contactos Adicionales */}
            {formData.additionalContacts.map((contact, index) => (
              <div key={index} className="relative animate-in fade-in slide-in-from-top-2 duration-300">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-bold text-slate-300 uppercase tracking-wider flex items-center gap-2">
                    <User className="w-4 h-4" />
                    Contacto Adicional {index + 1}
                  </h3>
                  <button 
                    type="button" 
                    onClick={() => removeContact(index)}
                    className="text-red-400 hover:text-red-300 text-sm font-medium flex items-center gap-1 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                    Eliminar
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 bg-dark-surface/40 rounded-xl border border-dark-border border-dashed">
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium text-slate-300">Nombre Completo *</label>
                    <input 
                      required
                      type="text" 
                      className={`w-full bg-slate-800/50 border rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:border-transparent transition-all placeholder:text-slate-500 ${errors[`additionalContacts.${index}.name`] ? 'border-red-500 focus:ring-red-500' : 'border-dark-border focus:ring-slate-500'}`}
                      value={contact.name}
                      onChange={(e) => {
                        updateAdditionalContact(index, 'name', e.target.value.toUpperCase());
                        if (errors[`additionalContacts.${index}.name`]) validateField(`additionalContacts.${index}.name`, e.target.value.toUpperCase());
                      }}
                      onBlur={() => validateField(`additionalContacts.${index}.name`, contact.name)}
                    />
                    {errors[`additionalContacts.${index}.name`] && <p className="text-xs text-red-400">{errors[`additionalContacts.${index}.name`]}</p>}
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium text-slate-300">Cargo *</label>
                    <select 
                      required
                      className={`w-full bg-slate-800/50 border rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:border-transparent transition-all ${errors[`additionalContacts.${index}.role`] ? 'border-red-500 focus:ring-red-500' : 'border-dark-border focus:ring-slate-500'}`}
                      value={contact.role}
                      onChange={(e) => {
                        updateAdditionalContact(index, 'role', e.target.value);
                        validateField(`additionalContacts.${index}.role`, e.target.value);
                      }}
                      onBlur={() => validateField(`additionalContacts.${index}.role`, contact.role)}
                    >
                      <option value="">Selecciona un cargo</option>
                      {roleOptions.map(r => <option key={r} value={r}>{r}</option>)}
                    </select>
                    {errors[`additionalContacts.${index}.role`] && <p className="text-xs text-red-400">{errors[`additionalContacts.${index}.role`]}</p>}
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium text-slate-300 flex items-center gap-2">
                      Correo Electrónico *
                    </label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 w-4 h-4" />
                      <input 
                        required
                        type="email" 
                        className={`w-full bg-slate-800/50 border rounded-lg pl-10 pr-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:border-transparent transition-all placeholder:text-slate-500 ${errors[`additionalContacts.${index}.email`] ? 'border-red-500 focus:ring-red-500' : 'border-dark-border focus:ring-slate-500'}`}
                        value={contact.email}
                        onChange={(e) => {
                          updateAdditionalContact(index, 'email', e.target.value);
                          if (errors[`additionalContacts.${index}.email`]) validateField(`additionalContacts.${index}.email`, e.target.value);
                        }}
                        onBlur={() => validateField(`additionalContacts.${index}.email`, contact.email)}
                      />
                    </div>
                    {errors[`additionalContacts.${index}.email`] && <p className="text-xs text-red-400">{errors[`additionalContacts.${index}.email`]}</p>}
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium text-slate-300 flex items-center gap-2">
                      Teléfono Móvil
                    </label>
                    <div className="relative">
                      <Phone className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 w-4 h-4" />
                      <input 
                        type="tel" 
                        className={`w-full bg-slate-800/50 border rounded-lg pl-10 pr-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:border-transparent transition-all placeholder:text-slate-500 ${errors[`additionalContacts.${index}.phone`] ? 'border-red-500 focus:ring-red-500' : 'border-dark-border focus:ring-slate-500'}`}
                        value={contact.phone}
                        onChange={(e) => {
                          updateAdditionalContact(index, 'phone', formatPhone(e.target.value));
                          if (errors[`additionalContacts.${index}.phone`]) validateField(`additionalContacts.${index}.phone`, formatPhone(e.target.value));
                        }}
                        onBlur={() => validateField(`additionalContacts.${index}.phone`, contact.phone)}
                      />
                    </div>
                    {errors[`additionalContacts.${index}.phone`] && <p className="text-xs text-red-400">{errors[`additionalContacts.${index}.phone`]}</p>}
                  </div>
                </div>
              </div>
            ))}

            {formData.additionalContacts.length < 2 && (
              <button
                type="button"
                onClick={addContact}
                className="w-full py-3 border-2 border-dashed border-dark-border hover:border-corporate-blue text-slate-400 hover:text-corporate-blue rounded-xl font-medium transition-all flex items-center justify-center gap-2"
              >
                <Plus className="w-5 h-5" />
                Añadir contacto adicional (Máx {3 - (formData.additionalContacts.length + 1)} más)
              </button>
            )}

          </div>

          <div className="p-6 border-t border-dark-border flex justify-end gap-3 shrink-0 bg-dark-surface">
            <button 
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 text-slate-300 hover:text-white font-medium transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={!isEditMode && !!rutSearchResult && rutSearchResult !== "loading"}
              className="px-5 py-2.5 bg-corporate-blue hover:bg-corporate-blueDark text-white rounded-lg font-medium shadow-[0_0_15px_rgba(0,77,230,0.4)] transition-all flex items-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed disabled:shadow-none"
            >
              {isEditMode ? "Guardar Cambios" : "Crear Cliente"}
            </button>
          </div>
        </form>
      </div>

      {/* Confirmación: crear cliente sin convenio asignado */}
      {showConvenioConfirm && (
        <div className="absolute inset-0 z-[60] flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-sm animate-in fade-in duration-150"
            onClick={() => setShowConvenioConfirm(false)}
          />
          <div className="relative w-full max-w-md bg-dark-surface border border-dark-border rounded-2xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="p-6">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-lg bg-amber-500/15 flex items-center justify-center border border-amber-500/30 shrink-0">
                  <AlertCircle className="w-5 h-5 text-amber-500" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-white">¿Crear sin convenio?</h3>
                  <p className="text-sm text-slate-400 mt-1">
                    Este cliente no tiene ningún convenio asignado. ¿Estás seguro de continuar sin asignar uno?
                  </p>
                </div>
              </div>
            </div>
            <div className="px-6 pb-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowConvenioConfirm(false)}
                className="px-5 py-2.5 rounded-lg font-medium text-slate-300 hover:text-white border border-dark-border hover:border-corporate-blue transition-all"
              >
                No, volver
              </button>
              <button
                type="button"
                onClick={async () => { setShowConvenioConfirm(false); await submitClient(); }}
                className="px-5 py-2.5 bg-corporate-blue hover:bg-corporate-blueDark text-white rounded-lg font-medium shadow-[0_0_15px_rgba(0,77,230,0.4)] transition-all"
              >
                Sí, crear sin convenio
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
