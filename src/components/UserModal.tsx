"use client";

import { useState, useEffect } from "react";
import { X, User, Mail, Phone, Briefcase, MapPin, Building, Shield, KeyRound } from "lucide-react";
import { formatRUT, cleanRUT, validateRUT, formatPhone } from "@/lib/formatters";

interface UserModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialData?: any;
  onSave?: (data: any) => void;
}

export default function UserModal({ isOpen, onClose, initialData, onSave }: UserModalProps) {
  const isEditing = !!initialData;
  
  const [formData, setFormData] = useState({
    rut: "",
    name: "",
    email: "",
    phone: "",
    costCenter: "",
    branch: "",
    position: "",
    role: "Vendedor",
    password: "",
    managerId: "",
    replacementId: "",
  });

  const [users, setUsers] = useState<any[]>([]);

  const [options, setOptions] = useState<{
    role: string[];
    costCenter: string[];
    branch: string[];
    position: string[];
  }>({
    role: ["Vendedor", "Jefatura", "Administrador"],
    costCenter: [],
    branch: [],
    position: [],
  });

  const [errors, setErrors] = useState<Record<string, string>>({});

  // Cargar opciones dinámicas desde API
  useEffect(() => {
    if (isOpen) {
      fetch("/api/dropdowns")
        .then((res) => res.json())
        .then((data: any[]) => {
          if (Array.isArray(data)) {
            const grouped = {
              role: data.filter((o) => o.type === "role").map((o) => o.value),
              costCenter: data.filter((o) => o.type === "costCenter").map((o) => o.value),
              branch: data.filter((o) => o.type === "branch").map((o) => o.value),
              position: data.filter((o) => o.type === "position").map((o) => o.value),
            };
            
            setOptions({
              role: grouped.role.length > 0 ? grouped.role : ["Vendedor", "Jefatura", "Administrador"],
              costCenter: grouped.costCenter,
              branch: grouped.branch,
              position: grouped.position,
            });
          }
        })
        .catch((err) => console.error("Error al cargar opciones:", err));

      // Fetch users for manager and replacement dropdowns
      fetch("/api/users")
        .then(res => res.json())
        .then(data => {
          if (Array.isArray(data)) {
            setUsers(data);
          }
        })
        .catch(err => console.error("Error fetching users", err));
    }
  }, [isOpen]);

  useEffect(() => {
    if (initialData) {
      setFormData({
        rut: initialData.rut || "",
        name: initialData.name || "",
        email: initialData.email || "",
        phone: initialData.phone || "",
        costCenter: initialData.costCenter || "",
        branch: initialData.branch || "",
        position: initialData.position || "",
        role: initialData.role || "Vendedor",
        password: "",
        managerId: initialData.managerId || "",
        replacementId: initialData.replacementId || "",
      });
    } else {
      setFormData({
        rut: "",
        name: "",
        email: "",
        phone: "",
        costCenter: "",
        branch: "",
        position: "",
        role: "Vendedor",
        password: "",
        managerId: "",
        replacementId: "",
      });
    }
    setErrors({});
  }, [initialData, isOpen]);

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

  const validateForm = () => {
    const newErrors: Record<string, string> = {};
    
    // Validar nombre
    if (!formData.name) newErrors.name = "El nombre es requerido";
    
    // Validar RUT
    if (!formData.rut) {
      newErrors.rut = "El RUT es requerido";
    } else {
      const cleaned = cleanRUT(formData.rut);
      if (!validateRUT(cleaned)) {
        newErrors.rut = "RUT inválido (Módulo 11 incorrecto)";
      }
    }
    
    // Validar correo @pompeyo.cl
    const emailRegex = /^[a-zA-Z0-9._%+-]+@pompeyo\.cl$/;
    if (!formData.email) {
      newErrors.email = "El correo es requerido";
    } else if (!emailRegex.test(formData.email)) {
      newErrors.email = "El correo debe terminar en @pompeyo.cl";
    }

    // Validar Celular
    if (!formData.phone) {
      newErrors.phone = "El teléfono es requerido";
    } else if (!/^\+56 9 \d{4} \d{4}$/.test(formData.phone)) {
      newErrors.phone = "Formato inválido. Ej: +56 9 1234 5678";
    }

    // Contraseña provisoria
    if (!isEditing && !formData.password) {
      newErrors.password = "La contraseña provisional es requerida";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleRutChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawValue = e.target.value;
    const cleaned = cleanRUT(rawValue);
    const formatted = formatRUT(cleaned);
    setFormData({ ...formData, rut: formatted });
    if (errors.rut) setErrors({ ...errors, rut: "" });
  };

  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const formatted = formatPhone(e.target.value);
    setFormData({ ...formData, phone: formatted });
    if (errors.phone) setErrors({ ...errors, phone: "" });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (validateForm()) {
      console.log("Guardando usuario:", formData);
      if (onSave) {
        onSave(formData);
      }
      onClose();
    }
  };

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-300"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div 
        className="bg-slate-900 border border-dark-border rounded-2xl w-full max-w-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-dark-border bg-slate-900/50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-corporate-blue/20 flex items-center justify-center border border-corporate-blue/30">
              <User className="w-5 h-5 text-corporate-blue" />
            </div>
            <div>
              <h2 className="text-xl font-semibold text-white">
                {isEditing ? "Editar Usuario" : "Nuevo Usuario"}
              </h2>
              <p className="text-sm text-slate-400">
                {isEditing ? "Modifica los datos del colaborador" : "Ingresa los datos para registrar un nuevo colaborador"}
              </p>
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

        {/* Form Body */}
        <div className="p-6 overflow-y-auto custom-scrollbar flex-1">
          <form id="user-form" onSubmit={handleSubmit} className="space-y-6">
            
            {/* Fila 1: Nombre y RUT */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-300 flex items-center gap-2">
                  <User className="w-4 h-4 text-corporate-blue" />
                  Nombre Completo
                </label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => {
                    setFormData({...formData, name: e.target.value});
                    if (errors.name) setErrors({...errors, name: ""});
                  }}
                  className={`w-full bg-dark-surface border ${errors.name ? 'border-red-500' : 'border-dark-border'} rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all`}
                  placeholder="Ej. Juan Pérez"
                />
                {errors.name && <p className="text-red-400 text-xs mt-1">{errors.name}</p>}
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-300 flex items-center gap-2">
                  <Building className="w-4 h-4 text-corporate-blue" />
                  RUT (autoformateado)
                </label>
                <input
                  type="text"
                  value={formData.rut}
                  onChange={handleRutChange}
                  className={`w-full bg-dark-surface border ${errors.rut ? 'border-red-500' : 'border-dark-border'} rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all`}
                  placeholder="xx.xxx.xxx-x"
                  maxLength={12}
                />
                {errors.rut && <p className="text-red-400 text-xs mt-1">{errors.rut}</p>}
              </div>
            </div>

            {/* Fila 2: Correo y Celular */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-300 flex items-center gap-2">
                  <Mail className="w-4 h-4 text-corporate-blue" />
                  Correo Corporativo
                </label>
                <input
                  type="email"
                  value={formData.email}
                  onChange={(e) => {
                    setFormData({...formData, email: e.target.value});
                    if (errors.email) setErrors({...errors, email: ""});
                  }}
                  className={`w-full bg-dark-surface border ${errors.email ? 'border-red-500' : 'border-dark-border'} rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all`}
                  placeholder="usuario@pompeyo.cl"
                />
                {errors.email && <p className="text-red-400 text-xs mt-1">{errors.email}</p>}
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-300 flex items-center gap-2">
                  <Phone className="w-4 h-4 text-corporate-blue" />
                  Celular
                </label>
                <input
                  type="text"
                  value={formData.phone}
                  onChange={handlePhoneChange}
                  className={`w-full bg-dark-surface border ${errors.phone ? 'border-red-500' : 'border-dark-border'} rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all`}
                  placeholder="+56 9 1234 5678"
                  maxLength={15}
                />
                {errors.phone && <p className="text-red-400 text-xs mt-1">{errors.phone}</p>}
              </div>
            </div>

            {/* Fila 3: Rol de Sistema y Contraseña */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-300 flex items-center gap-2">
                  <Shield className="w-4 h-4 text-corporate-blue" />
                  Rol de Sistema
                </label>
                <select
                  value={formData.role}
                  onChange={(e) => setFormData({...formData, role: e.target.value})}
                  className="w-full bg-dark-surface border border-dark-border rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all"
                >
                  {options.role.map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-300 flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-corporate-blue" />
                  {isEditing ? "Nueva Contraseña (Opcional)" : "Contraseña Provisoria"}
                </label>
                <input
                  type="password"
                  value={formData.password}
                  onChange={(e) => {
                    setFormData({...formData, password: e.target.value});
                    if (errors.password) setErrors({...errors, password: ""});
                  }}
                  className={`w-full bg-dark-surface border ${errors.password ? 'border-red-500' : 'border-dark-border'} rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all`}
                  placeholder={isEditing ? "Dejar vacío para mantener la actual" : "Ingrese la contraseña provisional"}
                />
                {errors.password && <p className="text-red-400 text-xs mt-1">{errors.password}</p>}
              </div>
            </div>

            {/* Sección: Información de la Organización */}
            <div className="border-t border-dark-border my-4 pt-4">
              <h3 className="text-sm font-medium uppercase tracking-wider text-slate-400 mb-4">Información de la Organización</h3>
              
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {/* Centro de Costo */}
                <div className="space-y-2">
                  <label className="text-sm font-medium text-slate-300 flex items-center gap-2">
                    <Building className="w-4 h-4 text-slate-400" />
                    Centro de Costo
                  </label>
                  <select
                    value={formData.costCenter}
                    onChange={(e) => setFormData({...formData, costCenter: e.target.value})}
                    className="w-full bg-dark-surface border border-dark-border rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all"
                  >
                    <option value="">Seleccionar...</option>
                    {options.costCenter.map((cc) => (
                      <option key={cc} value={cc}>{cc}</option>
                    ))}
                  </select>
                </div>

                {/* Sucursal */}
                <div className="space-y-2">
                  <label className="text-sm font-medium text-slate-300 flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-slate-400" />
                    Sucursal
                  </label>
                  <select
                    value={formData.branch}
                    onChange={(e) => setFormData({...formData, branch: e.target.value})}
                    className="w-full bg-dark-surface border border-dark-border rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all"
                  >
                    <option value="">Seleccionar...</option>
                    {options.branch.map((b) => (
                      <option key={b} value={b}>{b}</option>
                    ))}
                  </select>
                </div>

                {/* Cargo */}
                <div className="space-y-2">
                  <label className="text-sm font-medium text-slate-300 flex items-center gap-2">
                    <Briefcase className="w-4 h-4 text-slate-400" />
                    Cargo
                  </label>
                  <select
                    value={formData.position}
                    onChange={(e) => setFormData({...formData, position: e.target.value})}
                    className="w-full bg-dark-surface border border-dark-border rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all"
                  >
                    <option value="">Seleccionar...</option>
                    {options.position.map((p) => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Jefatura y Reemplazo */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-6">
                <div className="space-y-2">
                  <label className="text-sm font-medium text-slate-300 flex items-center gap-2">
                    <User className="w-4 h-4 text-slate-400" />
                    Jefe Directo
                  </label>
                  <select
                    value={formData.managerId}
                    onChange={(e) => setFormData({...formData, managerId: e.target.value})}
                    className="w-full bg-dark-surface border border-dark-border rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all"
                  >
                    <option value="">Seleccionar Jefe...</option>
                    {users
                      .filter((u) => u.role === "Jefatura" || u.role === "Administrador")
                      .map((u) => (
                        <option key={u.id} value={u.id}>{u.name}</option>
                      ))}
                  </select>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium text-slate-300 flex items-center gap-2">
                    <User className="w-4 h-4 text-slate-400" />
                    Reemplazo (Vacaciones/Licencia)
                  </label>
                  <select
                    value={formData.replacementId}
                    onChange={(e) => setFormData({...formData, replacementId: e.target.value})}
                    className="w-full bg-dark-surface border border-dark-border rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all"
                  >
                    <option value="">Sin reemplazo...</option>
                    {users
                      .filter((u) => u.id !== initialData?.id && (u.role === formData.role || u.role === "Jefatura" || u.role === "Administrador"))
                      .map((u) => (
                        <option key={u.id} value={u.id}>{u.name}</option>
                      ))}
                  </select>
                </div>
              </div>
            </div>

          </form>
        </div>

        {/* Footer */}
        <div className="p-6 border-t border-dark-border bg-slate-900/50 flex justify-end gap-3">
          <button 
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 text-slate-300 hover:text-white font-medium transition-colors"
          >
            Cancelar
          </button>
          <button 
            type="submit"
            form="user-form"
            className="px-6 py-2.5 bg-corporate-blue hover:bg-corporate-blueDark text-white rounded-lg font-medium shadow-[0_0_15px_rgba(0,77,230,0.4)] transition-all"
          >
            {isEditing ? "Guardar Cambios" : "Crear Usuario"}
          </button>
        </div>
      </div>
    </div>
  );
}
