"use client";

import { useState, useRef, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Settings, User, Bell, Lock, Database, Camera, Mail, Phone, Building, ShieldCheck, KeySquare, Laptop, Smartphone, CheckCircle, Moon, Sun, CreditCard, Plus, Trash2, Sliders, UserCheck, Briefcase, DollarSign, Users, FolderKanban, ShieldAlert, Tag, Bot, ShieldPlus, Leaf, Eye, EyeOff, FileText, Target } from "lucide-react";
import { useTheme } from "@/components/ThemeProvider";
import { useAuth } from "@/context/AuthContext";
import { usePermissions } from "@/context/PermissionsContext";
import { formatPhone, formatRUT, cleanRUT, validateRUT } from "@/lib/formatters";
import UsuariosTab from "@/components/UsuariosTab";
import CarterasTab from "@/components/CarterasTab";
import SolicitudesPendientesTab from "@/components/SolicitudesPendientesTab";
import PreciosListaTab from "@/components/PreciosListaTab";
import HomologacionTab from "@/components/HomologacionTab";
import IaConfigTab from "@/components/IaConfigTab";
import PermissionsTab from "@/components/PermissionsTab";
import SupportTicketsTab from "@/components/SupportTicketsTab";
import FichasTecnicasTab from "@/components/FichasTecnicasTab";
import MetasTab from "@/components/MetasTab";

interface ToggleProps {
  enabled: boolean;
  onChange: (v: boolean) => void;
}

function Toggle({ enabled, onChange }: ToggleProps) {
  return (
    <button
      type="button"
      onClick={() => onChange(!enabled)}
      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none ${enabled ? "bg-corporate-blue" : "bg-slate-700"}`}
    >
      <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${enabled ? "translate-x-6" : "translate-x-1"}`} />
    </button>
  );
}

function ConfiguracionContent() {
  const searchParams = useSearchParams();
  const { theme } = useTheme();
  const { user, refresh } = useAuth();
  const { can } = usePermissions();

  const [activeTab, setActiveTab] = useState(() => {
    const tab = searchParams.get("tab");
    return tab || "perfil";
  });

  useEffect(() => {
    const tab = searchParams.get("tab");
    if (tab) setActiveTab(tab);
  }, [searchParams]);
  const [profileImage, setProfileImage] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [rutError, setRutError] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Determinar si el usuario es administrador o jefatura con permisos
  const isPowerUser      = user?.role === "Administrador" || user?.role === "Jefatura" || user?.canManageUsers === true;
  const isAdmin          = user?.role === "Administrador"; // ítem oculto para usuarios normales (config IA)
  const isAdminOrJef     = user?.role === "Administrador" || user?.role === "Jefatura"; // solo para editar Cargo
  const isApprover       = user?.role === "Administrador" || user?.role === "Jefatura" || user?.canApproveDeletions === true;

  // Estados de datos del perfil
  const [name,          setName]          = useState("");
  const [email,         setEmail]         = useState("");
  const [rut,           setRut]           = useState("");
  const [phone,         setPhone]         = useState("");
  const [branch,        setBranch]        = useState("");
  const [branchAddress, setBranchAddress] = useState("");
  const [position,      setPosition]      = useState("");
  const [role,          setRole]          = useState("");

  const [branches, setBranches] = useState<string[]>([]);
  const [roles, setRoles] = useState<string[]>([]);
  const [positions, setPositions] = useState<string[]>([]);

  // Estados para catálogos
  const [selectedCatalogType, setSelectedCatalogType] = useState<"branch" | "role" | "costCenter" | "position">("branch");
  const [catalogOptions, setCatalogOptions] = useState<any[]>([]);
  const [newOptionValue, setNewOptionValue] = useState("");
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [catalogSaving, setCatalogSaving] = useState(false);

  // Estados para cambio de contraseña
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [passwordSuccess, setPasswordSuccess] = useState(false);
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [notifs, setNotifs] = useState({
    interaction: true,           // Interacción de terceros en mis clientes
    scheduleReminder: true,      // Recordatorio antes de un agendamiento
    scheduleReminderDays: 1,     // Días de anticipación del recordatorio
    scheduleOverdue: true,       // Agendamientos vencidos sin completar
    cotizacion: true,            // Cambios de estado de cotización
    quoteExpiring: true,         // Cotización preliminar por vencer / recotización con precios nuevos
    ordenCompra: true,           // Orden de compra creada
    notaVenta: true,             // Nota de venta creada / completada
    minuta: true,                // Minuta emitida
    cambioDatos: true,           // Solicitud de cambio de datos del cliente
    eliminacion: true,           // Solicitud de eliminación
    cartera: true,               // Asignación / reasignación de cartera
    loginNuevo: true,            // Login desde nuevo dispositivo
    soundEnabled: true,          // Emitir un sonido al notificar
    pushEnabled: false,          // Mostrar notificaciones de escritorio
  });

  // Request push permission when user toggles pushEnabled
  useEffect(() => {
    if (notifs.pushEnabled && "Notification" in window) {
      if (Notification.permission !== "granted" && Notification.permission !== "denied") {
        Notification.requestPermission();
      }
    }
  }, [notifs.pushEnabled]);

  // Cargar las opciones del catálogo seleccionado
  const loadCatalogOptions = async (type: string) => {
    setCatalogLoading(true);
    try {
      const response = await fetch(`/api/dropdowns?type=${type}`);
      if (response.ok) {
        const data = await response.json();
        setCatalogOptions(data);
      }
    } catch (error) {
      console.error("Error al cargar opciones de catálogo:", error);
    } finally {
      setCatalogLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === "catalogos") {
      loadCatalogOptions(selectedCatalogType);
    }
  }, [activeTab, selectedCatalogType]);

  const handleAddCatalogOption = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newOptionValue.trim()) return;

    setCatalogSaving(true);
    try {
      const response = await fetch("/api/dropdowns", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          type: selectedCatalogType,
          value: newOptionValue.trim(),
        }),
      });

      if (response.ok) {
        const newOpt = await response.json();
        setCatalogOptions((prev) => [...prev, newOpt].sort((a, b) => a.value.localeCompare(b.value)));
        setNewOptionValue("");
        // Recargar los catálogos locales también para actualizar los selects en tiempo real
        if (selectedCatalogType === "branch") {
          setBranches((prev) => [...prev, newOpt.value].sort());
        } else if (selectedCatalogType === "role") {
          setRoles((prev) => [...prev, newOpt.value].sort());
        } else if (selectedCatalogType === "position") {
          setPositions((prev) => [...prev, newOpt.value].sort());
        }
      } else {
        const err = await response.json();
        alert(err.error || "Error al agregar opción");
      }
    } catch (error) {
      console.error("Error al agregar opción:", error);
      alert("Error al conectar con el servidor");
    } finally {
      setCatalogSaving(false);
    }
  };

  const handleDeleteCatalogOption = async (id: string, value: string) => {
    if (!confirm(`¿Está seguro de que desea eliminar la opción "${value}"?`)) return;

    try {
      const response = await fetch(`/api/dropdowns?id=${id}`, {
        method: "DELETE",
      });

      if (response.ok) {
        setCatalogOptions((prev) => prev.filter((o) => o.id !== id));
        // Actualizar catálogos locales
        if (selectedCatalogType === "branch") {
          setBranches((prev) => prev.filter((v) => v !== value));
        } else if (selectedCatalogType === "role") {
          setRoles((prev) => prev.filter((v) => v !== value));
        } else if (selectedCatalogType === "position") {
          setPositions((prev) => prev.filter((v) => v !== value));
        }
      } else {
        const err = await response.json();
        alert(err.error || "Error al eliminar opción");
      }
    } catch (error) {
      console.error("Error al eliminar opción:", error);
      alert("Error al conectar con el servidor");
    }
  };

  // Cargar catálogos dinámicos
  useEffect(() => {
    fetch("/api/dropdowns")
      .then((res) => res.json())
      .then((data: any[]) => {
        if (Array.isArray(data)) {
          const loadedBranches = data.filter((o) => o.type === "branch").map((o) => o.value);
          setBranches(loadedBranches.length > 0 ? loadedBranches : ["Casa Matriz", "Casa Matriz (Vicuña Mackenna)", "Las Condes", "La Florida"]);
          
          const loadedRoles = data.filter((o) => o.type === "role").map((o) => o.value);
          setRoles(loadedRoles.length > 0 ? loadedRoles : [
            "Super Administrador",
            "Administrador Comercial",
            "Gestor Comercial",
            "Auditor / Backoffice",
            "Operador Logístico",
          ]);

          const loadedPositions = data.filter((o) => o.type === "position").map((o) => o.value);
          setPositions(loadedPositions.length > 0 ? loadedPositions : [
            "Gerente Comercial Flotas",
            "Jefe de Ventas B2B",
            "Key Account Manager (KAM)",
            "Ejecutivo de Ventas Flotas",
            "Jefe de Crédito y Cobranza",
            "Analista de Riesgo B2B",
            "Jefe de Operaciones",
            "Encargado de Taller",
          ]);
        }
      })
      .catch((err) => console.error("Error al cargar dropdowns:", err));
  }, []);

  useEffect(() => {
    if (user) {
      setName(user.name || "");
      setEmail(user.email || "");
      setRut(user.rut || "");
      setPhone(user.phone || "");
      setBranch(user.branch || "");
      setBranchAddress((user as any).branchAddress || "");
      setPosition(user.position || "");
      setRole(user.role || "");
      setProfileImage(user.photoUrl || null);
    }
  }, [user]);

  // Cargar notificaciones desde la BD (User.notificationPrefs JSON)
  useEffect(() => {
    if (!user?.id) return;
    fetch(`/api/users/${user.id}`)
      .then(r => r.ok ? r.json() : null)
      .then((u: any) => {
        if (u?.notificationPrefs) {
          try { setNotifs((prev) => ({ ...prev, ...JSON.parse(u.notificationPrefs) })); } catch {}
        }
      })
      .catch(() => {});
  }, [user]);

  // Login events (dispositivos)
  const [loginEvents, setLoginEvents] = useState<any[]>([]);
  useEffect(() => {
    if (!user?.id || activeTab !== "seguridad") return;
    fetch(`/api/login-events?userId=${user.id}&limit=15`)
      .then(r => r.ok ? r.json() : [])
      .then((data) => setLoginEvents(Array.isArray(data) ? data : []))
      .catch(() => {});
  }, [user?.id, activeTab]);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      alert("La imagen no puede superar los 5 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onloadend = () => {
      const originalDataUrl = reader.result as string;
      // Comprimir/redimensionar a máx 200x200px
      const img = new window.Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const MAX = 200;
        const scale = Math.min(MAX / img.width, MAX / img.height, 1);
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const compressed = canvas.toDataURL("image/jpeg", 0.85);
          setProfileImage(compressed);
        } else {
          setProfileImage(originalDataUrl);
        }
      };
      img.src = originalDataUrl;
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async () => {
    if (!user) return;

    if (activeTab === "notificaciones") {
      try {
        await fetch(`/api/users/${user.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ notificationPrefs: JSON.stringify(notifs) }),
        });
      } catch {}
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
      return;
    }

    if (isPowerUser && rut) {
      const clean = cleanRUT(rut);
      if (!validateRUT(clean)) {
        setRutError("RUT inválido (Módulo 11 incorrecto)");
        return;
      }
    }
    setRutError("");

    try {
      const payload: any = {
        phone,
        photoUrl: profileImage,
        branchAddress,
      };

      if (isPowerUser) {
        payload.name   = name;
        payload.email  = email;
        payload.rut    = rut;
        payload.branch = branch;
        payload.role   = role;
      }
      // Cargo solo puede editarlo Administrador o Jefatura (no vendedor con canManageUsers)
      if (isAdminOrJef) {
        payload.position = position;
      }

      const response = await fetch(`/api/users/${user.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      if (response.ok) {
        const updatedUser = await response.json();
        // Actualizar sesión local en localStorage
        const sessionKey = "pompeyo_session";
        const rawSession = localStorage.getItem(sessionKey);
        if (rawSession) {
          const parsed = JSON.parse(rawSession);
          parsed.user = updatedUser;
          localStorage.setItem(sessionKey, JSON.stringify(parsed));
        }
        // Refrescar contexto
        refresh();
        setSaved(true);
        setTimeout(() => setSaved(false), 2500);
      } else {
        const err = await response.json();
        alert(err.error || "Error al actualizar perfil");
      }
    } catch (error) {
      console.error("Error al guardar configuración:", error);
      alert("Error de conexión con el servidor");
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setPasswordError("");
    setPasswordSuccess(false);

    if (!currentPassword || !newPassword || !confirmPassword) {
      setPasswordError("Todos los campos de contraseña son obligatorios");
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordError("Las contraseñas nuevas no coinciden");
      return;
    }

    if (newPassword.length < 8) {
      setPasswordError("La nueva contraseña debe tener al menos 8 caracteres");
      return;
    }

    setPasswordSaving(true);
    try {
      const response = await fetch("/api/users/change-password", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          userId: user.id,
          currentPassword,
          newPassword,
        }),
      });

      if (response.ok) {
        setPasswordSuccess(true);
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
      } else {
        const err = await response.json();
        const detail = Array.isArray(err.details) && err.details.length > 0
          ? err.details.map((d: string) => d.replace(/^\w+:\s*/, "")).join(" — ")
          : null;
        setPasswordError(detail || err.error || "Error al cambiar contraseña");
      }
    } catch (error) {
      console.error("Error al cambiar contraseña:", error);
      setPasswordError("Error al conectar con el servidor");
    } finally {
      setPasswordSaving(false);
    }
  };

  const displayInitial = user?.name
    ? user.name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2)
    : "U";

  const tabs = [
    { id: "perfil", label: "Mi Perfil", icon: User },
    { id: "notificaciones", label: "Notificaciones", icon: Bell },
    { id: "seguridad", label: "Seguridad", icon: Lock },
    ...(isAdmin || can("config_integraciones", "view") ? [{ id: "integraciones", label: "Integraciones", icon: Database }] : []),
    ...(isAdmin || can("config_catalogos", "view") ? [{ id: "catalogos", label: "Catálogos", icon: Sliders }] : []),
    ...(isAdmin || can("config_usuarios", "view") ? [{ id: "usuarios", label: "Usuarios", icon: Users }] : []),
    ...(isAdmin || can("config_carteras", "view") ? [{ id: "carteras", label: "Canales de ingreso", icon: FolderKanban }] : []),
    ...(isAdmin || can("config_precios", "view") ? [{ id: "precios", label: "Precios de Lista", icon: Tag }] : []),
    ...(isAdmin || can("config_homologacion", "view") ? [{ id: "homologacion", label: "Rendim. y Emisiones", icon: Leaf }] : []),
    ...(isAdmin || can("config_solicitudes", "view") ? [{ id: "solicitudes", label: "Solicitudes", icon: ShieldAlert }] : []),
    ...(isAdmin ? [{ id: "fichastecnicas", label: "Fichas Técnicas", icon: FileText }] : []),
    ...(isAdmin || can("config_ia", "view") ? [{ id: "ia", label: "Asistente IA", icon: Bot }] : []),
    ...(isAdmin || can("config_permisos", "view") ? [{ id: "permisos", label: "Permisos", icon: ShieldPlus }] : []),
    ...(isAdmin || can("config_metas", "view") ? [{ id: "metas", label: "Metas Mensuales", icon: Target }] : []),
    ...(isAdmin || can("config_soporte", "view") ? [{ id: "soporte", label: "Tickets de Soporte", icon: Bell }] : []),
  ];

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold text-white tracking-tight flex items-center gap-3">
            <Settings className="text-corporate-blue w-7 h-7 sm:w-8 sm:h-8 shrink-0" />
            Configuración del Sistema
          </h1>
          <p className="text-slate-400 mt-1">Cuenta, preferencias y seguridad B2B</p>
        </div>
      </div>

      <div className="flex flex-col lg:grid lg:grid-cols-[220px_1fr] gap-6 items-start">
        {/* Tab nav: horizontal scroll en móvil, vertical en desktop */}
        <div className="flex lg:flex-col gap-2 lg:gap-1 overflow-x-auto lg:overflow-x-visible pb-1 lg:pb-0 lg:sticky lg:top-6 w-full lg:w-auto">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl font-bold transition-colors text-left border shrink-0 lg:w-full ${
                activeTab === tab.id
                  ? "bg-corporate-blue/10 text-corporate-blue border-corporate-blue/20"
                  : "text-slate-400 hover:bg-dark-surface hover:text-white border-transparent hover:border-dark-border"
              }`}
            >
              <tab.icon className="w-5 h-5 shrink-0" />
              <span className="text-sm whitespace-nowrap lg:whitespace-normal">{tab.label}</span>
            </button>
          ))}
        </div>

        <div className="space-y-6 min-w-0 w-full">

          {activeTab === "metas" && <MetasTab />}

          {activeTab === "perfil" && (
            <div className="bg-glass-gradient backdrop-blur-xl border border-dark-border rounded-2xl shadow-glass p-6 animate-in fade-in">
              <h2 className="text-xl font-semibold text-white mb-6 pb-4 border-b border-dark-border">Información Personal</h2>
              <div className="space-y-8">
                <div className="flex items-center gap-6">
                  <div className="relative w-24 h-24 rounded-full bg-slate-800 border-2 border-slate-700 flex items-center justify-center text-3xl font-bold text-corporate-blue shadow-inner group overflow-hidden">
                    {profileImage ? <img src={profileImage} alt="Profile" className="w-full h-full object-cover" /> : displayInitial}
                    <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity cursor-pointer" onClick={() => fileInputRef.current?.click()}>
                      <Camera className="w-6 h-6 text-white" />
                    </div>
                  </div>
                  <div>
                    <input type="file" accept="image/*" className="hidden" ref={fileInputRef} onChange={handleImageUpload} />
                    <button onClick={() => fileInputRef.current?.click()} className="px-4 py-2 bg-dark-surface border border-dark-border text-white rounded-lg hover:bg-slate-800 transition-colors font-medium text-sm">
                      Cargar nueva foto
                    </button>
                    <p className="text-xs text-slate-500 mt-2">JPG o PNG. Máx. 2MB.</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Nombre Completo */}
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-slate-400 flex items-center gap-2">
                      <User className="w-4 h-4" /> Nombre Completo
                    </label>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      disabled={!isPowerUser}
                      className={`w-full border rounded-lg px-4 py-2.5 transition-all ${
                        isPowerUser
                          ? "bg-slate-900/50 border-dark-border text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue"
                          : "bg-slate-900 opacity-70 border-dark-border text-slate-400 cursor-not-allowed"
                      }`}
                    />
                    {!isPowerUser && <p className="text-xs text-slate-500">Solo lectura.</p>}
                  </div>

                  {/* RUT */}
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-slate-400 flex items-center gap-2">
                      <CreditCard className="w-4 h-4 text-corporate-blue" /> RUT
                    </label>
                    <input
                      type="text"
                      value={rut}
                      onChange={(e) => { setRut(formatRUT(cleanRUT(e.target.value))); setRutError(""); }}
                      disabled={!isPowerUser}
                      className={`w-full border rounded-lg px-4 py-2.5 transition-all ${
                        rutError
                          ? "border-red-500 bg-slate-900/50 text-white focus:outline-none focus:ring-2 focus:ring-red-500"
                          : isPowerUser
                          ? "bg-slate-900/50 border-dark-border text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue"
                          : "bg-slate-900 opacity-70 border-dark-border text-slate-400 cursor-not-allowed"
                      }`}
                      placeholder="12.345.678-9"
                    />
                    {rutError && <p className="text-xs text-red-400 font-medium">{rutError}</p>}
                    {!isPowerUser && !rutError && <p className="text-xs text-slate-500">Solo lectura.</p>}
                  </div>

                  {/* Correo */}
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-slate-400 flex items-center gap-2">
                      <Mail className="w-4 h-4 text-corporate-orange" /> Correo
                    </label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      disabled={!isPowerUser}
                      className={`w-full border rounded-lg px-4 py-2.5 transition-all ${
                        isPowerUser
                          ? "bg-slate-900/50 border-dark-border text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue"
                          : "bg-slate-900 opacity-70 border-dark-border text-slate-400 cursor-not-allowed"
                      }`}
                    />
                    {!isPowerUser && <p className="text-xs text-slate-500">Solo lectura.</p>}
                  </div>

                  {/* Celular Corporativo */}
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-slate-400 flex items-center gap-2">
                      <Phone className="w-4 h-4 text-corporate-blue" /> Celular Corporativo
                    </label>
                    <input
                      type="text"
                      value={phone}
                      onChange={(e) => setPhone(formatPhone(e.target.value))}
                      className="w-full bg-slate-900/50 border border-dark-border rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all"
                      placeholder="+56 9 1234 5678"
                    />
                  </div>

                  {/* Dirección de Sucursal */}
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-slate-400 flex items-center gap-2">
                      <Building className="w-4 h-4 text-corporate-blue" /> Dirección de Sucursal
                    </label>
                    <input
                      type="text"
                      value={branchAddress}
                      onChange={(e) => setBranchAddress(e.target.value)}
                      placeholder="Ej: Av. Providencia 1234, Piso 3, Santiago"
                      className="w-full bg-slate-900/50 border border-dark-border rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all"
                    />
                  </div>

                  {/* Sucursal */}
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-slate-400 flex items-center gap-2">
                      <Building className="w-4 h-4 text-corporate-blue" /> Sucursal
                    </label>
                    <div className="relative">
                      <select
                        value={branch}
                        onChange={(e) => setBranch(e.target.value)}
                        disabled={!isPowerUser}
                        className={`w-full border rounded-lg px-4 py-2.5 transition-all appearance-none ${
                          isPowerUser
                            ? "bg-slate-900/50 border-dark-border text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue"
                            : "bg-slate-900 opacity-70 border-dark-border text-slate-400 cursor-not-allowed"
                        }`}
                      >
                        <option value="">Seleccione Sucursal</option>
                        {branches.map((b) => (
                          <option key={b} value={b}>
                            {b}
                          </option>
                        ))}
                      </select>
                    </div>
                    {!isPowerUser && <p className="text-xs text-slate-500">Solo lectura.</p>}
                  </div>

                  {/* Cargo — solo editable por Administrador/Jefatura */}
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-slate-400 flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-corporate-orange" /> Cargo
                    </label>
                    <div className="relative">
                      <select
                        value={position}
                        onChange={(e) => setPosition(e.target.value)}
                        disabled={!isAdminOrJef}
                        className={`w-full border rounded-lg px-4 py-2.5 transition-all appearance-none ${
                          isAdminOrJef
                            ? "bg-slate-900/50 border-dark-border text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue"
                            : "bg-slate-900 opacity-70 border-dark-border text-slate-400 cursor-not-allowed"
                        }`}
                      >
                        <option value="">Seleccione Cargo</option>
                        {positions.map((p) => (
                          <option key={p} value={p}>
                            {p}
                          </option>
                        ))}
                      </select>
                    </div>
                    {!isAdminOrJef && <p className="text-xs text-slate-500">Solo puede ser modificado por Administrador o Jefatura.</p>}
                  </div>

                  {/* Apariencia — el toggle está en el Header (ícono sol/luna) */}
                </div>
              </div>
              <div className="mt-8 pt-6 border-t border-dark-border flex items-center justify-end gap-3">
                {saved && <span className="flex items-center gap-1.5 text-green-400 text-sm font-medium"><CheckCircle className="w-4 h-4" /> Guardado</span>}
                <button onClick={handleSave} className="px-6 py-2.5 bg-corporate-blue hover:bg-corporate-blueDark text-white rounded-lg font-medium shadow-[0_0_15px_rgba(0,77,230,0.4)] transition-all">
                  Guardar Preferencias
                </button>
              </div>
            </div>
          )}


          {activeTab === "notificaciones" && (
            <div className="bg-glass-gradient backdrop-blur-xl border border-dark-border rounded-2xl shadow-glass p-6 animate-in fade-in">
              <h2 className="text-xl font-semibold text-white mb-2 pb-4 border-b border-dark-border">Preferencias de Alertas</h2>
              <p className="text-slate-400 text-sm mt-4 mb-6">Controla qué eventos generan notificaciones en el panel y por correo electrónico.</p>

              <div className="space-y-1">
                {[
                  { key: "interaction",     label: "Interacción de terceros en mis clientes", desc: "Cuando otro vendedor o jefatura registra una llamada, correo, reunión, etc. en un cliente de mi cartera" },
                  { key: "scheduleReminder",label: "Recordatorio de agendamientos próximos",  desc: "Aviso días antes de un evento agendado (reunión, cita, llamada)" },
                  { key: "scheduleOverdue", label: "Agendamientos vencidos",                  desc: "Cuando un agendamiento pasa su fecha sin completarse" },
                  { key: "cotizacion",      label: "Cambios de estado de cotización",         desc: "Al enviarse, aprobarse o rechazarse una cotización vinculada" },
                  { key: "quoteExpiring",   label: "Cotización por vencer",                   desc: "Aviso 1-2 días antes de que una cotización preliminar venza, con opción de recotizar o fracasar" },
                  { key: "ordenCompra",     label: "Orden de Compra creada",                  desc: "Cuando se genera una orden de compra para un cliente" },
                  { key: "notaVenta",       label: "Nota de Venta",                           desc: "Al crearse o marcarse como completada una nota de venta" },
                  { key: "minuta",          label: "Minuta emitida",                          desc: "Cuando un vendedor emite una minuta de reunión" },
                  { key: "cambioDatos",     label: "Solicitud de cambio de datos",            desc: "Cualquier modificación de ficha del cliente que requiere aprobación de jefatura" },
                  { key: "eliminacion",     label: "Solicitud de eliminación",                desc: "Cuando se solicita o se aprueba/rechaza una eliminación de cliente, cartera o usuario" },
                  { key: "cartera",         label: "Asignación / reasignación de cartera",    desc: "Al asignarte un cliente nuevo o moverlo a otra cartera" },
                  { key: "loginNuevo",      label: "Login desde nuevo dispositivo",           desc: "Cuando se inicia sesión desde un dispositivo, IP o ubicación no reconocida" },
                  { key: "pushEnabled",     label: "Notificaciones Push (Navegador)",         desc: "Recibir alertas en el sistema operativo (estilo WhatsApp Web)" },
                  { key: "soundEnabled",    label: "Sonido de notificaciones",                desc: "Emitir un tono corto al recibir una alerta en tiempo real" },
                ].map((item) => (
                  <div key={item.key} className="flex items-center justify-between p-4 rounded-xl hover:bg-dark-surface/50 transition-colors">
                    <div className="flex-1">
                      <p className="text-white font-medium">{item.label}</p>
                      <p className="text-xs text-slate-500 mt-0.5">{item.desc}</p>
                    </div>
                    <Toggle
                      enabled={notifs[item.key as keyof typeof notifs] as boolean}
                      onChange={(v) => setNotifs({ ...notifs, [item.key]: v })}
                    />
                  </div>
                ))}

                {/* Configuración de días de anticipación */}
                {notifs.scheduleReminder && (
                  <div className="mt-2 p-4 rounded-xl bg-dark-surface/40 border border-dark-border">
                    <label className="text-white font-medium block mb-2">Anticipación del recordatorio</label>
                    <p className="text-xs text-slate-500 mb-3">¿Con cuántos días de anticipación quieres recibir el aviso?</p>
                    <div className="flex items-center gap-3">
                      <input
                        type="number"
                        min={0}
                        max={30}
                        value={notifs.scheduleReminderDays}
                        onChange={(e) => setNotifs({ ...notifs, scheduleReminderDays: Math.max(0, Math.min(30, parseInt(e.target.value) || 0)) })}
                        className="w-24 px-3 py-2 rounded-lg outline-none focus:ring-2 focus:ring-corporate-blue text-center"
                        style={{ background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)" }}
                      />
                      <span className="text-sm" style={{ color: "var(--muted-text)" }}>
                        día{notifs.scheduleReminderDays === 1 ? "" : "s"} antes del evento
                      </span>
                    </div>
                  </div>
                )}
              </div>
              <div className="mt-6 pt-4 border-t border-dark-border flex justify-end gap-3">
                {saved && <span className="flex items-center gap-1.5 text-green-400 text-sm font-medium"><CheckCircle className="w-4 h-4" /> Guardado</span>}
                <button onClick={handleSave} className="px-6 py-2.5 bg-corporate-blue hover:bg-corporate-blueDark text-white rounded-lg font-medium transition-all">
                  Guardar Preferencias
                </button>
              </div>
            </div>
          )}

          {activeTab === "seguridad" && (
            <div className="bg-glass-gradient backdrop-blur-xl border border-dark-border rounded-2xl shadow-glass p-6 animate-in fade-in">
              <h2 className="text-xl font-semibold text-white mb-6 pb-4 border-b border-dark-border">Seguridad y Accesos</h2>

              {/* Historial de inicios de sesión */}
              <div className="mb-6 rounded-xl p-5" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
                <h3 className="text-base font-semibold mb-1" style={{ color: 'var(--heading-text)' }}>Inicios de sesión recientes</h3>
                <p className="text-xs mb-4" style={{ color: 'var(--muted-text)' }}>Últimos 15 accesos a tu cuenta. Si reconoces un evento marcado como <span className="text-corporate-orange font-medium">nuevo dispositivo</span> y no fuiste tú, cambia tu contraseña inmediatamente.</p>
                {loginEvents.length === 0 ? (
                  <div className="text-xs py-6 text-center" style={{ color: 'var(--muted-text)' }}>Sin registros aún.</div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="text-left" style={{ borderBottom: '1px solid var(--card-border)' }}>
                          <th className="pb-2 px-2 font-semibold uppercase tracking-wider" style={{ color: 'var(--muted-text)' }}>Fecha</th>
                          <th className="pb-2 px-2 font-semibold uppercase tracking-wider" style={{ color: 'var(--muted-text)' }}>Dispositivo</th>
                          <th className="pb-2 px-2 font-semibold uppercase tracking-wider" style={{ color: 'var(--muted-text)' }}>IP</th>
                          <th className="pb-2 px-2 font-semibold uppercase tracking-wider" style={{ color: 'var(--muted-text)' }}>Ubicación</th>
                          <th className="pb-2 px-2 font-semibold uppercase tracking-wider" style={{ color: 'var(--muted-text)' }}>Estado</th>
                        </tr>
                      </thead>
                      <tbody>
                        {loginEvents.map((ev) => {
                          const ua = ev.userAgent || "";
                          const isMobile = /Mobi|Android|iPhone|iPad/i.test(ua);
                          const browser =
                            /Edg\//.test(ua) ? "Edge" :
                            /Chrome\//.test(ua) ? "Chrome" :
                            /Firefox\//.test(ua) ? "Firefox" :
                            /Safari\//.test(ua) ? "Safari" :
                            "Navegador";
                          const loc = [ev.city, ev.region, ev.country].filter(Boolean).join(", ") || "—";
                          const fecha = new Date(ev.createdAt).toLocaleString("es-CL", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
                          return (
                            <tr key={ev.id} style={{ borderBottom: '1px solid var(--card-border)' }}>
                              <td className="py-3 px-2" style={{ color: 'var(--card-text)' }}>{fecha}</td>
                              <td className="py-3 px-2" style={{ color: 'var(--card-text)' }}>{isMobile ? "Móvil" : "Escritorio"} · {browser}</td>
                              <td className="py-3 px-2" style={{ color: 'var(--muted-text)' }}>{ev.ip || "—"}</td>
                              <td className="py-3 px-2" style={{ color: 'var(--muted-text)' }}>{loc}</td>
                              <td className="py-3 px-2">
                                {ev.isNewDevice ? (
                                  <span className="text-[10px] font-bold px-2 py-1 rounded-md uppercase border bg-corporate-orange/10 text-corporate-orange border-corporate-orange/20">Nuevo</span>
                                ) : (
                                  <span className="text-[10px] font-bold px-2 py-1 rounded-md uppercase border bg-green-500/10 text-green-400 border-green-500/20">Conocido</span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div className="space-y-6">
                <div className="bg-dark-surface/50 border border-dark-border rounded-xl p-5">
                  <div className="flex items-start gap-4">
                    <div className="p-3 bg-corporate-orange/10 rounded-xl shrink-0">
                      <KeySquare className="w-6 h-6 text-corporate-orange" />
                    </div>
                    <div className="flex-1 animate-in fade-in duration-200">
                      <h3 className="font-bold text-white text-lg mb-2">Cambiar Contraseña</h3>
                      <p className="text-sm text-slate-400 mb-4">
                        Modifica tu contraseña de acceso para la cuenta <strong className="text-white">{user?.email}</strong>.
                      </p>
                      <form onSubmit={handleChangePassword} className="space-y-4 max-w-md">
                        <div className="space-y-1">
                          <label className="text-xs font-semibold text-slate-400">Contraseña Actual</label>
                          <div className="relative">
                            <input
                              type={showCurrentPassword ? "text" : "password"}
                              value={currentPassword}
                              onChange={(e) => setCurrentPassword(e.target.value)}
                              className="w-full bg-slate-900/50 border border-dark-border rounded-lg px-3 py-2 pr-10 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all"
                              placeholder="Introduce tu clave actual"
                              required
                            />
                            <button
                              type="button"
                              onClick={() => setShowCurrentPassword((v) => !v)}
                              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white transition-colors cursor-pointer"
                              title={showCurrentPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                            >
                              {showCurrentPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                            </button>
                          </div>
                        </div>
                        <div className="space-y-1">
                          <label className="text-xs font-semibold text-slate-400">Nueva Contraseña</label>
                          <div className="relative">
                            <input
                              type={showNewPassword ? "text" : "password"}
                              value={newPassword}
                              onChange={(e) => setNewPassword(e.target.value)}
                              className="w-full bg-slate-900/50 border border-dark-border rounded-lg px-3 py-2 pr-10 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all"
                              placeholder="Nueva clave (mínimo 8 caracteres)"
                              required
                            />
                            <button
                              type="button"
                              onClick={() => setShowNewPassword((v) => !v)}
                              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white transition-colors cursor-pointer"
                              title={showNewPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                            >
                              {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                            </button>
                          </div>
                        </div>
                        <div className="space-y-1">
                          <label className="text-xs font-semibold text-slate-400">Confirmar Nueva Contraseña</label>
                          <div className="relative">
                            <input
                              type={showConfirmPassword ? "text" : "password"}
                              value={confirmPassword}
                              onChange={(e) => setConfirmPassword(e.target.value)}
                              className="w-full bg-slate-900/50 border border-dark-border rounded-lg px-3 py-2 pr-10 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all"
                              placeholder="Repite la nueva clave"
                              required
                            />
                            <button
                              type="button"
                              onClick={() => setShowConfirmPassword((v) => !v)}
                              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white transition-colors cursor-pointer"
                              title={showConfirmPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                            >
                              {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                            </button>
                          </div>
                        </div>

                        {passwordError && (
                          <p className="text-sm text-red-500 font-medium">{passwordError}</p>
                        )}
                        {passwordSuccess && (
                          <p className="text-sm text-green-400 font-medium">Contraseña cambiada exitosamente</p>
                        )}

                        <button
                          type="submit"
                          disabled={passwordSaving}
                          className="px-5 py-2.5 bg-corporate-blue hover:bg-corporate-blueDark disabled:opacity-50 text-white rounded-lg font-medium transition-all text-sm shadow-[0_0_15px_rgba(0,77,230,0.4)] cursor-pointer"
                        >
                          {passwordSaving ? "Actualizando..." : "Actualizar Contraseña"}
                        </button>
                      </form>
                    </div>
                  </div>
                </div>

                <div>
                  <h3 className="text-lg font-semibold text-white mb-4">Dispositivos y Sesiones</h3>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between p-4 bg-dark-surface/30 border border-dark-border rounded-xl">
                      <div className="flex items-center gap-4">
                        <div className="p-2 bg-slate-800 rounded-lg"><Laptop className="w-5 h-5 text-corporate-blue" /></div>
                        <div>
                          <p className="font-bold text-white">Windows 11 • Chrome</p>
                          <p className="text-xs text-slate-400">Santiago, Chile • Hace 2 minutos (Actual)</p>
                        </div>
                      </div>
                      <span className="px-2 py-1 bg-green-500/10 text-green-400 text-[10px] font-bold uppercase rounded border border-green-500/20">Sesión Activa</span>
                    </div>
                    <div className="flex items-center justify-between p-4 bg-dark-surface/30 border border-dark-border rounded-xl">
                      <div className="flex items-center gap-4">
                        <div className="p-2 bg-slate-800 rounded-lg"><Smartphone className="w-5 h-5 text-slate-400" /></div>
                        <div>
                          <p className="font-bold text-white">iPhone 14 Pro • Safari</p>
                          <p className="text-xs text-slate-400">Santiago, Chile • Ayer 15:30</p>
                        </div>
                      </div>
                      <button className="text-xs font-bold text-red-400 hover:text-red-300 transition-colors uppercase">Cerrar Sesión</button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === "integraciones" && isAdmin && (
            <div className="space-y-6 animate-in fade-in">
              {/* ── Otras integraciones ── */}
              <div className="bg-glass-gradient backdrop-blur-xl border border-dark-border rounded-2xl shadow-glass p-6">
                <h2 className="text-xl font-semibold text-white mb-6 pb-4 border-b border-dark-border">Otras Integraciones</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {[
                    { emoji: "📧", name: "Microsoft Outlook", desc: "Sincronización de correos y agenda institucional bidireccional.", connected: true },
                    { emoji: "📊", name: "Power BI", desc: "Exportación de reportes comerciales hacia dashboards ejecutivos.", connected: false },
                    { emoji: "🗂️", name: "SharePoint", desc: "Sincronización de documentos y contratos corporativos.", connected: true },
                  ].map((int) => (
                    <div key={int.name} className="border border-dark-border bg-dark-surface/30 p-5 rounded-xl flex flex-col justify-between">
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 bg-slate-800 rounded-lg flex items-center justify-center text-xl">{int.emoji}</div>
                          <h3 className="font-bold text-white">{int.name}</h3>
                        </div>
                        <span className={`flex items-center gap-1.5 px-2 py-1 text-[10px] font-bold uppercase rounded border ${int.connected ? "bg-green-500/10 text-green-400 border-green-500/20" : "bg-slate-800 text-slate-400 border-slate-700"}`}>
                          {int.connected && <span className="w-1.5 h-1.5 rounded-full bg-green-500" />}
                          {int.connected ? "Conectado" : "Desconectado"}
                        </span>
                      </div>
                      <p className="text-sm text-slate-400 mb-4">{int.desc}</p>
                      <button className={`w-full py-2 rounded-lg text-sm font-medium transition-all border ${int.connected ? "bg-slate-800 hover:bg-slate-700 border-slate-700 text-white" : "bg-corporate-blue hover:bg-corporate-blueDark border-transparent text-white"}`}>
                        {int.connected ? "Gestionar Conexión" : "Conectar"}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === "precios" && isPowerUser && (
            <div className="bg-glass-gradient backdrop-blur-xl border border-dark-border rounded-2xl shadow-glass p-6 animate-in fade-in">
              <PreciosListaTab />
            </div>
          )}

          {activeTab === "homologacion" && isPowerUser && (
            <div className="bg-glass-gradient backdrop-blur-xl border border-dark-border rounded-2xl shadow-glass p-6 animate-in fade-in">
              <HomologacionTab />
            </div>
          )}

          {activeTab === "usuarios" && isPowerUser && (
            <div className="animate-in fade-in">
              <UsuariosTab />
            </div>
          )}

          {activeTab === "carteras" && isPowerUser && (
            <div className="animate-in fade-in">
              <CarterasTab />
            </div>
          )}

          {activeTab === "solicitudes" && can("config_solicitudes", "view") && (
            <div className="animate-in fade-in">
              <SolicitudesPendientesTab />
            </div>
          )}

          {activeTab === "fichastecnicas" && isAdmin && (
            <div className="animate-in fade-in">
              <FichasTecnicasTab isPowerUser={isPowerUser} />
            </div>
          )}

          {activeTab === "ia" && can("config_ia", "view") && (
            <div className="animate-in fade-in">
              <IaConfigTab />
            </div>
          )}

          {activeTab === "permisos" && isAdmin && (
            <div className="animate-in fade-in">
              <PermissionsTab />
            </div>
          )}

          {activeTab === "soporte" && isAdmin && (
            <div className="animate-in fade-in">
              <SupportTicketsTab />
            </div>
          )}

          {activeTab === "catalogos" && isPowerUser && (
            <div className="bg-glass-gradient backdrop-blur-xl border border-dark-border rounded-2xl shadow-glass p-6 animate-in fade-in">
              <h2 className="text-xl font-semibold text-white mb-2 pb-4 border-b border-dark-border flex items-center gap-3">
                <Sliders className="text-corporate-blue w-6 h-6" /> Gestión de Catálogos de Sistema
              </h2>
              <p className="text-slate-400 text-sm mb-6">
                Administra los valores de las listas desplegables utilizadas para los perfiles de usuario y formularios.
              </p>

              <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
                {/* Selector de Catálogo */}
                <div className="lg:col-span-1 space-y-2">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block mb-1">
                    Seleccionar Catálogo
                  </label>
                  {[
                    { id: "branch", label: "Sucursales", icon: Building },
                    { id: "role", label: "Roles de Sistema", icon: UserCheck },
                    { id: "position", label: "Cargos", icon: Briefcase },
                    { id: "costCenter", label: "Centros de Costo", icon: DollarSign },
                  ].map((cat) => (
                    <button
                      key={cat.id}
                      onClick={() => setSelectedCatalogType(cat.id as any)}
                      className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold transition-all text-left border text-sm ${
                        selectedCatalogType === cat.id
                          ? "bg-corporate-blue text-white border-corporate-blue shadow-[0_0_15px_rgba(0,77,230,0.3)]"
                          : "bg-dark-surface/50 border-dark-border text-slate-300 hover:bg-slate-800 hover:text-white"
                      }`}
                    >
                      <cat.icon className="w-4 h-4 shrink-0" />
                      <span>{cat.label}</span>
                    </button>
                  ))}
                </div>

                {/* Listado y Creación */}
                <div className="lg:col-span-3 space-y-6">

                  {selectedCatalogType === "role" ? (
                    /* ─── Roles de Sistema — tarjetas ─── */
                    <div className="space-y-4">
                      <p className="text-xs text-slate-500">
                        Los roles del sistema son fijos y controlan los permisos de acceso. Al crear un usuario puedes asignar uno de los <span className="text-white font-semibold">3 roles activos</span>.
                      </p>

                      {/* Roles activos */}
                      <div className="space-y-2">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-green-400 flex items-center gap-1.5">
                          <span className="w-1.5 h-1.5 rounded-full bg-green-400 inline-block" /> Roles activos (en uso)
                        </p>
                        {[
                          {
                            name: "Administrador",
                            color: "text-purple-400",
                            bg: "bg-purple-400/10",
                            border: "border-purple-400/20",
                            desc: "Acceso total: configuración global, gestión de usuarios, aprobación de solicitudes de cambio, visualización de todas las carteras y reportes.",
                          },
                          {
                            name: "Jefatura",
                            color: "text-corporate-blue",
                            bg: "bg-corporate-blue/10",
                            border: "border-corporate-blue/20",
                            desc: "Visión global del pipeline y agenda del equipo. Puede asignar tareas a ejecutivos, reasignar carteras y aprobar excepciones comerciales.",
                          },
                          {
                            name: "Vendedor",
                            color: "text-green-400",
                            bg: "bg-green-400/10",
                            border: "border-green-400/20",
                            desc: "Ejecutivo KAM: acceso limitado a su cartera asignada. Puede crear clientes, cotizaciones y registrar interacciones en sus empresas.",
                          },
                        ].map((r) => (
                          <div key={r.name} className={`flex items-start gap-4 p-4 rounded-xl border ${r.bg} ${r.border}`}>
                            <div className={`p-2 rounded-lg ${r.bg} shrink-0 mt-0.5`}>
                              <ShieldCheck className={`w-4 h-4 ${r.color}`} />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2">
                                <p className={`text-sm font-bold ${r.color}`}>{r.name}</p>
                                <span className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-green-500/10 text-green-400 border border-green-500/20">Activo</span>
                              </div>
                              <p className="text-xs text-slate-400 mt-1 leading-relaxed">{r.desc}</p>
                            </div>
                          </div>
                        ))}
                      </div>

                      {/* Roles planificados */}
                      <div className="space-y-2">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                          <span className="w-1.5 h-1.5 rounded-full bg-slate-500 inline-block" /> Próximas expansiones (roadmap)
                        </p>
                        {[
                          {
                            name: "Auditor / Backoffice",
                            color: "text-amber-400",
                            bg: "bg-amber-400/5",
                            border: "border-amber-400/10",
                            desc: "Solo lectura de todas las cuentas. Edición limitada al módulo Documentos para acreditar estados de riesgo crediticio.",
                          },
                          {
                            name: "Operador Logístico",
                            color: "text-slate-400",
                            bg: "bg-slate-400/5",
                            border: "border-slate-400/10",
                            desc: "Acceso exclusivo a Inventario y Postventa. Sin visibilidad de montos ni cotizaciones.",
                          },
                        ].map((r) => (
                          <div key={r.name} className={`flex items-start gap-4 p-4 rounded-xl border ${r.bg} ${r.border} opacity-60`}>
                            <div className={`p-2 rounded-lg ${r.bg} shrink-0 mt-0.5`}>
                              <ShieldCheck className={`w-4 h-4 ${r.color}`} />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2">
                                <p className={`text-sm font-bold ${r.color}`}>{r.name}</p>
                                <span className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-slate-500/10 text-slate-400 border border-slate-500/20">Próximamente</span>
                              </div>
                              <p className="text-xs text-slate-400 mt-1 leading-relaxed">{r.desc}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <>
                      {/* Formulario de Agregar */}
                      <form onSubmit={handleAddCatalogOption} className="bg-dark-surface/30 p-4 border border-dark-border rounded-xl">
                        <label className="block text-sm font-semibold text-white mb-2">
                          Agregar nueva opción
                        </label>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            placeholder="Ej. Nueva opción..."
                            value={newOptionValue}
                            onChange={(e) => setNewOptionValue(e.target.value)}
                            className="flex-1 bg-slate-900/50 border border-dark-border rounded-lg px-4 py-2 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue text-sm transition-all"
                          />
                          <button
                            type="submit"
                            disabled={catalogSaving}
                            className="px-4 py-2 bg-corporate-blue hover:bg-corporate-blueDark disabled:opacity-50 text-white rounded-lg font-bold text-sm flex items-center gap-1.5 transition-all cursor-pointer"
                          >
                            <Plus className="w-4 h-4" />
                            {catalogSaving ? "Guardando..." : "Agregar"}
                          </button>
                        </div>
                      </form>

                      {/* Listado de Opciones */}
                      <div className="bg-dark-surface/30 border border-dark-border rounded-xl overflow-hidden">
                        <div className="p-4 border-b border-dark-border flex items-center justify-between bg-slate-900/20">
                          <span className="text-sm font-semibold text-white">
                            Opciones Disponibles ({catalogOptions.length})
                          </span>
                        </div>

                        {catalogLoading ? (
                          <div className="p-8 text-center text-slate-500 text-sm">Cargando opciones...</div>
                        ) : catalogOptions.length === 0 ? (
                          <div className="p-8 text-center text-slate-500 text-sm">No hay opciones registradas en este catálogo.</div>
                        ) : (
                          <div className="divide-y divide-dark-border max-h-[350px] overflow-y-auto custom-scrollbar">
                            {catalogOptions.map((opt) => (
                              <div key={opt.id} className="p-3.5 flex items-center justify-between hover:bg-slate-800/10 transition-colors">
                                <span className="text-sm font-medium text-slate-200">{opt.value}</span>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteCatalogOption(opt.id, opt.value)}
                                  className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-500/10 rounded-lg transition-all"
                                  title="Eliminar opción"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}

export default function ConfiguracionPage() {
  return (
    <Suspense fallback={<div className="text-slate-400 p-8 text-center">Cargando configuración...</div>}>
      <ConfiguracionContent />
    </Suspense>
  );
}
