"use client";

import { useState, useRef, useCallback } from "react";
import { Bell, ChevronDown, Calendar, CheckCircle2, AlertCircle, Moon, Sun, LogOut, Menu } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useTheme } from "./ThemeProvider";
import { useAuth } from "@/context/AuthContext";
import { useOnClickOutside } from "@/hooks/useOnClickOutside";

export function Header() {
  const pathname  = usePathname();
  const router    = useRouter();
  const { theme, toggleTheme, toggleSidebar } = useTheme();
  const { user, logout } = useAuth();

  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [isProfileOpen,        setIsProfileOpen]        = useState(false);

  const notifRef   = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  const closeNotifs  = useCallback(() => setIsNotificationsOpen(false), []);
  const closeProfile = useCallback(() => setIsProfileOpen(false),        []);

  useOnClickOutside(notifRef,   closeNotifs,  isNotificationsOpen);
  useOnClickOutside(profileRef, closeProfile, isProfileOpen);

  const PAGE_TITLES: Record<string, string> = {
    "/":             "Panel de Control",
    "/pipeline":     "Oportunidades",
    "/clientes":     "Clientes Corporativos",
    "/cotizaciones": "Cotizaciones",
    "/agenda":       "Agenda y Tareas",
    "/inventario":   "Inventario / Stock",
    "/postventa":    "Postventa",
    "/documentos":   "Documentos",
    "/reportes":     "Reportes",
    "/configuracion":"Configuración",
    "/negocios":     "Negocios",
    "/carteras":     "Carteras de Clientes",
    "/contactos":    "Contactos",
    "/entregas":     "Entregas de Vehículos",
    "/informes":     "Informes",
    "/tareas":       "Tareas y Recordatorios",
    "/usuarios":     "Gestión de Usuarios",
  };

  const getPageTitle = () => {
    const base = "/" + (pathname.split("/")[1] ?? "");
    return PAGE_TITLES[base] ?? (base.slice(1).charAt(0).toUpperCase() + base.slice(2).replace("-", " "));
  };

  const mockNotifications = [
    { id: 1, type: "task",    title: "Tarea Pendiente",       desc: "Contactar a Latam Airlines",         time: "Hace 10 min",  icon: CheckCircle2, color: "text-blue-400",           bg: "bg-blue-400/10"           },
    { id: 2, type: "meeting", title: "Próxima Reunión",        desc: "Cierre de negocios con Codelco",     time: "En 30 min",    icon: Calendar,     color: "text-corporate-orange",  bg: "bg-corporate-orange/10"   },
    { id: 3, type: "alert",   title: "Asignación de Cartera",  desc: "Se te ha asignado la cartera Norte", time: "Hace 2 horas", icon: AlertCircle,  color: "text-green-400",          bg: "bg-green-400/10"          },
  ];

  const displayName    = user?.name  ?? "Usuario";
  const displayRole    = user?.role  ?? "";
  const displayInitial = displayName.charAt(0).toUpperCase();

  const handleLogout = () => {
    logout();
    setIsProfileOpen(false);
    router.replace("/login");
  };

  return (
    <header
      className="h-20 backdrop-blur-xl sticky top-0 z-40 flex items-center justify-between px-8 print:hidden transition-colors duration-300"
      style={{ background: "var(--sidebar-bg)", borderBottom: "1px solid var(--sidebar-border)" }}
    >
      {/* Left — menu toggle + page title */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={toggleSidebar}
          className="p-2 -ml-2 text-slate-400 hover:text-white rounded-lg transition-colors cursor-pointer hover:bg-slate-800/50 outline-none"
          title="Mostrar / ocultar etiquetas del menú"
        >
          <Menu className="w-5 h-5" />
        </button>
        <h2
          className="text-xl font-semibold tracking-tight animate-in fade-in duration-300"
          style={{ color: "var(--heading-text)" }}
        >
          {getPageTitle()}
        </h2>
      </div>

      {/* Right — notifications + theme + profile */}
      <div className="flex items-center gap-6">

        {/* ── Notificaciones ── */}
        <div className="relative" ref={notifRef}>
          <button
            type="button"
            onClick={() => setIsNotificationsOpen((v) => !v)}
            className="relative p-2 transition-colors rounded-full cursor-pointer"
            style={{ color: "var(--muted-text)" }}
            onMouseEnter={(e) => { e.currentTarget.style.color = "var(--heading-text)"; }}
            onMouseLeave={(e) => { e.currentTarget.style.color = "var(--muted-text)"; }}
            title="Notificaciones"
          >
            <Bell className="w-6 h-6" />
            <span
              className="absolute top-1 right-1 w-2.5 h-2.5 bg-red-500 rounded-full border-2"
              style={{ borderColor: "var(--sidebar-bg)" }}
            />
          </button>

          {isNotificationsOpen && (
            <div
              className="absolute right-0 mt-3 w-80 rounded-2xl shadow-2xl overflow-hidden animate-in fade-in slide-in-from-top-4 duration-200 z-50"
              style={{ background: "var(--dropdown-bg)", border: "1px solid var(--card-border)" }}
            >
              {/* Header */}
              <div
                className="p-4 flex justify-between items-center"
                style={{ borderBottom: "1px solid var(--card-border)", background: "var(--table-header-bg)" }}
              >
                <h3 className="font-bold" style={{ color: "var(--heading-text)" }}>Notificaciones</h3>
                <span className="text-xs font-semibold bg-corporate-blue/20 text-corporate-blue px-2 py-1 rounded-full">
                  3 Nuevas
                </span>
              </div>

              {/* List */}
              <div className="max-h-80 overflow-y-auto">
                {mockNotifications.map((n) => (
                  <div
                    key={n.id}
                    className="p-4 transition-colors cursor-pointer flex gap-3"
                    style={{ borderBottom: "1px solid var(--card-border)" }}
                    onMouseEnter={(e) => { e.currentTarget.style.background = "var(--table-row-hover)"; }}
                    onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
                  >
                    <div className={`p-2 rounded-lg shrink-0 h-fit ${n.bg}`}>
                      <n.icon className={`w-4 h-4 ${n.color}`} />
                    </div>
                    <div>
                      <p className="text-sm font-bold"   style={{ color: "var(--heading-text)" }}>{n.title}</p>
                      <p className="text-xs mt-0.5"      style={{ color: "var(--muted-text)" }}>{n.desc}</p>
                      <p className="text-[10px] mt-2 font-medium" style={{ color: "var(--muted-text)", opacity: 0.7 }}>{n.time}</p>
                    </div>
                  </div>
                ))}
              </div>

              {/* Footer */}
              <div
                className="p-3 text-center"
                style={{ background: "var(--table-header-bg)", borderTop: "1px solid var(--card-border)" }}
              >
                <button
                  type="button"
                  className="text-sm text-corporate-blue hover:text-corporate-orange font-medium transition-colors cursor-pointer"
                >
                  Ver todas
                </button>
              </div>
            </div>
          )}
        </div>

        {/* ── Theme Toggle ── */}
        <button
          type="button"
          onClick={toggleTheme}
          className="p-2 transition-colors rounded-full cursor-pointer hover:opacity-80"
          style={{ color: "var(--muted-text)" }}
          title={theme === "dark" ? "Cambiar a Modo Día" : "Cambiar a Modo Noche"}
        >
          {theme === "dark"
            ? <Sun  className="w-5 h-5 text-yellow-400" />
            : <Moon className="w-5 h-5 text-slate-600"  />
          }
        </button>

        {/* ── Perfil ── */}
        <div className="relative" ref={profileRef}>
          <div
            onClick={() => setIsProfileOpen((v) => !v)}
            className="flex items-center gap-3 pl-6 cursor-pointer group"
            style={{ borderLeft: "1px solid var(--sidebar-border)" }}
          >
            <div className="text-right hidden md:block">
              <p
                className="text-sm font-bold transition-colors group-hover:text-corporate-orange"
                style={{ color: "var(--heading-text)" }}
              >
                {displayName}
              </p>
              <p className="text-xs font-medium" style={{ color: "var(--muted-text)" }}>{displayRole}</p>
            </div>
            <div
              className="w-10 h-10 rounded-full flex items-center justify-center overflow-hidden"
              style={{ background: "var(--badge-bg)", border: "2px solid var(--card-border)" }}
            >
              <span className="text-corporate-blue font-bold text-sm">{displayInitial}</span>
            </div>
            <ChevronDown
              className={`w-4 h-4 transition-transform ${isProfileOpen ? "rotate-180" : ""} hidden md:block`}
              style={{ color: "var(--muted-text)" }}
            />
          </div>

          {isProfileOpen && (
            <div
              className="absolute right-0 mt-3 w-56 rounded-xl shadow-2xl overflow-hidden animate-in fade-in slide-in-from-top-4 duration-200 z-50"
              style={{ background: "var(--dropdown-bg)", border: "1px solid var(--card-border)" }}
            >
              <div className="px-4 py-3" style={{ borderBottom: "1px solid var(--card-border)" }}>
                <p className="text-sm font-bold"  style={{ color: "var(--heading-text)" }}>{displayName}</p>
                <p className="text-xs mt-0.5"     style={{ color: "var(--muted-text)" }}>{user?.email}</p>
                <p className="text-xs mt-0.5"     style={{ color: "var(--muted-text)" }}>{user?.position} · {user?.branch}</p>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="w-full flex items-center gap-3 px-4 py-3 text-sm font-medium text-red-500 hover:bg-red-500/10 transition-colors text-left cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                Cerrar Sesión
              </button>
            </div>
          )}
        </div>

      </div>
    </header>
  );
}
