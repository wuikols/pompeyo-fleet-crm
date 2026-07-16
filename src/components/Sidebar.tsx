"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { useTheme } from "@/components/ThemeProvider";
import { useAuth } from "@/context/AuthContext";
import { useState, useEffect } from "react";
import {
  LayoutDashboard,
  Building2,
  FileText,
  Calendar,
  CarFront,
  Wrench,
  Files,
  BarChart3,
  Settings,
  LogOut,
  X,
  Bot,
  Bell,
  LifeBuoy,
  Inbox,
} from "lucide-react";

type NavItem = {
  name: string;
  href: string;
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
  requiredAttribution: string;
  requiredRoles?: string[];
};

type NavGroup = {
  label: string;
  items: NavItem[];
};

const navGroups: NavGroup[] = [
  {
    label: "PRINCIPAL",
    items: [
      { name: "Panel de Control", href: "/", icon: LayoutDashboard, requiredAttribution: "view_dashboard" },
    ],
  },
  {
    label: "COMERCIAL",
    items: [
      { name: "Clientes Corporativos",   href: "/clientes",    icon: Building2,     requiredAttribution: "view_clients"   },
      { name: "Leads",                 href: "/leads",       icon: Inbox,         requiredAttribution: "view_leads"     },
      { name: "Cotizaciones",          href: "/cotizaciones", icon: FileText,      requiredAttribution: "view_quotes"    },
      { name: "Agenda y Tareas",       href: "/agenda",      icon: Calendar,      requiredAttribution: "view_agenda"    },
    ],
  },
  {
    label: "OPERACIONES",
    items: [
      { name: "Inventario / Stock", href: "/inventario", icon: CarFront, requiredAttribution: "view_inventory" },
      { name: "Postventa",          href: "/postventa",  icon: Wrench,   requiredAttribution: "view_postsale"  },
    ],
  },
  {
    label: "GESTIÓN",
    items: [
      { name: "Reportes", href: "/reportes", icon: BarChart3, requiredAttribution: "view_reports", requiredRoles: ["Administrador", "Jefatura"] },
    ],
  },
  {
    label: "SISTEMA",
    items: [
      { name: "Soporte",       href: "/soporte",       icon: LifeBuoy, requiredAttribution: "view_support" },
      { name: "Configuración", href: "/configuracion", icon: Settings, requiredAttribution: "view_config" },
    ],
  },
];

const mockUserAttributions = [
  "view_dashboard",
  "view_clients",
  "view_leads",
  "view_quotes",
  "view_pipeline",
  "view_agenda",
  "view_inventory",
  "view_postsale",
  "view_documents",
  "view_reports",
  "view_support",
  "view_config",
];

export function Sidebar() {
  const pathname = usePathname();
  const router   = useRouter();
  const { theme, isSidebarCollapsed, isMobileSidebarOpen, closeMobileSidebar, openChat } = useTheme();
  const { logout, user: authUser } = useAuth();

  // ── Globo animado AutonIA ──────────────────────────────────────────────────
  const BUBBLE_PHRASES = [
    "Pídeme un informe 📊",
    "Consulta lo que necesites 🔍",
    "Genera una cotización 🚗",
    "Revisa tus créditos F&I 💳",
    "¿Quién tiene más cierres? 🏆",
    "Busca cualquier cliente 👥",
  ];
  const [bubbleVisible, setBubbleVisible] = useState(false);
  const [bubbleIdx, setBubbleIdx] = useState(0);

  useEffect(() => {
    // Mostrar por primera vez a los 2.5s
    const initialTimer = setTimeout(() => {
      setBubbleVisible(true);
      setTimeout(() => setBubbleVisible(false), 5000);
    }, 2500);

    // Luego cada 15s mostrar una nueva frase por 5s
    const cycleInterval = setInterval(() => {
      setBubbleIdx((i) => (i + 1) % BUBBLE_PHRASES.length);
      setBubbleVisible(true);
      setTimeout(() => setBubbleVisible(false), 5000);
    }, 15000);

    return () => {
      clearTimeout(initialTimer);
      clearInterval(cycleInterval);
    };
  }, []);

  const isItemActive = (item: NavItem) =>
    pathname === item.href || (item.href !== "/" && pathname.startsWith(`${item.href}/`));

  // On mobile, always show full labels (never collapsed)
  const isCollapsed = isMobileSidebarOpen ? false : isSidebarCollapsed;

  const handleNavClick = () => {
    closeMobileSidebar();
  };

  return (
    <>
      {/* Mobile backdrop */}
      {isMobileSidebarOpen && (
        <div
          className="fixed inset-0 bg-black/60 z-40 lg:hidden"
          onClick={closeMobileSidebar}
        />
      )}
    <aside
      className={`
        backdrop-blur-xl flex flex-col h-screen fixed left-0 top-0 z-50 print:hidden transition-all duration-300
        ${isMobileSidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}
        ${isCollapsed ? "w-64 lg:w-20" : "w-64"}
      `}
      style={{ background: "var(--sidebar-bg)", borderRight: "1px solid var(--sidebar-border)" }}
    >
      {/* ── Logo ── */}
      <div
        className="h-20 flex items-center justify-between px-4 shrink-0 transition-all duration-300"
        style={{ borderBottom: "1px solid var(--sidebar-border)" }}
      >
        {/* Close button — mobile only */}
        <button
          type="button"
          onClick={closeMobileSidebar}
          className="lg:hidden p-1.5 rounded-lg transition-colors"
          style={{ color: "var(--muted-text)" }}
        >
          <X className="w-5 h-5" />
        </button>

        {isCollapsed ? (
          <div className="relative w-8 h-8 animate-in fade-in zoom-in-75 duration-300">
            {theme === "dark" ? (
              <Image src="/favicon-blanco.png" alt="Pompeyo Carrasco" fill className="object-contain object-center" priority />
            ) : (
              <Image src="/favicon-azul.png"   alt="Pompeyo Carrasco" fill className="object-contain object-center" priority />
            )}
          </div>
        ) : (
          <div className="relative w-52 h-14 animate-in fade-in duration-300">
            {theme === "dark" ? (
              <Image src="/logo-empresas-flotas-blanca.png" alt="Empresas y Flotas" fill className="object-contain object-center" priority />
            ) : (
              <Image src="/logo-empresas-flotas-azul.png"   alt="Empresas y Flotas" fill className="object-contain object-center" priority />
            )}
          </div>
        )}
      </div>

      {/* ── Nav groups ── */}
      <div className="flex-1 overflow-y-auto py-4 px-3 scrollbar-thin">
        <nav>
          {navGroups.map((group, gi) => {
            const visible = group.items.filter(i =>
              mockUserAttributions.includes(i.requiredAttribution) &&
              (!i.requiredRoles || (authUser?.role && i.requiredRoles.includes(authUser.role)))
            );
            if (visible.length === 0) return null;

            return (
              <div key={group.label} className={gi > 0 ? "mt-5" : ""}>

                {/* Group label — full sidebar */}
                {!isCollapsed && (
                  <p
                    className="px-3 pb-1 pt-0.5 text-[10px] font-bold uppercase tracking-widest select-none"
                    style={{ color: "var(--muted-text)", opacity: 0.55 }}
                  >
                    {group.label}
                  </p>
                )}

                {/* Divider between groups — collapsed sidebar */}
                {isCollapsed && gi > 0 && (
                  <div className="mx-3 mb-3 h-px" style={{ background: "var(--sidebar-border)" }} />
                )}

                <div className="space-y-0.5">
                  {visible.map(item => {
                    const isActive = isItemActive(item);
                    return (
                      <Link
                        key={item.name}
                        href={item.href}
                        onClick={handleNavClick}
                        className={`flex items-center gap-3 py-2.5 rounded-xl transition-all duration-200 group ${
                          isCollapsed ? "justify-center px-0" : "px-3"
                        }`}
                        title={isCollapsed ? item.name : undefined}
                        style={{
                          color:      isActive ? "var(--sidebar-text-active)" : "var(--sidebar-text)",
                          background: isActive ? "rgba(0, 77, 230, 0.12)"     : "transparent",
                          fontWeight: isActive ? 700 : 400,
                          borderLeft: isActive ? "3px solid var(--color-corporate-orange)" : "3px solid transparent",
                        }}
                        onMouseEnter={e => {
                          if (!isActive) {
                            e.currentTarget.style.background = "var(--sidebar-hover-bg)";
                            e.currentTarget.style.color      = "var(--sidebar-hover-text)";
                          }
                        }}
                        onMouseLeave={e => {
                          if (!isActive) {
                            e.currentTarget.style.background = "transparent";
                            e.currentTarget.style.color      = "var(--sidebar-text)";
                          }
                        }}
                      >
                        <item.icon
                          className="w-5 h-5 shrink-0 transition-colors"
                          style={{ color: isActive ? "var(--color-corporate-blue)" : "inherit" }}
                        />
                        {!isCollapsed && (
                          <span className="text-sm truncate transition-opacity duration-300">{item.name}</span>
                        )}
                        {isActive && !isCollapsed && (
                          <div className="ml-auto w-1.5 h-1.5 rounded-full bg-corporate-orange shadow-[0_0_8px_rgba(255,92,0,0.8)] shrink-0" />
                        )}
                      </Link>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>
      </div>

      {/* ── Asistente IA ── */}
      <div className="px-3 pb-2 shrink-0">
        <div className="relative">
          {/* Globo de burbuja animado */}
          {bubbleVisible && !isCollapsed && (
            <div
              className="absolute bottom-full left-0 mb-2 z-50 pointer-events-none"
              style={{
                animation: "autonia-bubble-in 0.3s cubic-bezier(0.16,1,0.3,1) both",
              }}
            >
              <style>{`
                @keyframes autonia-bubble-in {
                  from { opacity: 0; transform: translateY(6px) scale(0.95); }
                  to   { opacity: 1; transform: translateY(0) scale(1); }
                }
                @keyframes autonia-bubble-out {
                  from { opacity: 1; }
                  to   { opacity: 0; transform: translateY(4px); }
                }
              `}</style>
              <div
                className="relative px-3 py-2 rounded-xl text-xs font-medium whitespace-nowrap shadow-lg"
                style={{
                  background:  "linear-gradient(135deg, #004de6, #0062ff)",
                  color:       "#fff",
                  boxShadow:   "0 4px 20px rgba(0,77,230,0.4)",
                  borderRadius: "12px 12px 12px 4px",
                }}
              >
                {BUBBLE_PHRASES[bubbleIdx]}
                {/* Cola de la burbuja */}
                <div
                  className="absolute -bottom-1.5 left-4"
                  style={{
                    width: 0, height: 0,
                    borderLeft: "6px solid transparent",
                    borderRight: "6px solid transparent",
                    borderTop: "8px solid #0055f0",
                  }}
                />
              </div>
            </div>
          )}

          {/* Globo colapsado (sidebar cerrado) */}
          {bubbleVisible && isCollapsed && (
            <div
              className="absolute bottom-full left-full ml-2 mb-1 z-50 pointer-events-none"
              style={{ animation: "autonia-bubble-in 0.3s cubic-bezier(0.16,1,0.3,1) both" }}
            >
              <div
                className="px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shadow-lg"
                style={{
                  background: "linear-gradient(135deg, #004de6, #0062ff)",
                  color: "#fff",
                  boxShadow: "0 4px 16px rgba(0,77,230,0.35)",
                }}
              >
                {BUBBLE_PHRASES[bubbleIdx]}
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => { openChat(); closeMobileSidebar(); setBubbleVisible(false); }}
            className={`flex items-center gap-3 py-2.5 rounded-xl w-full text-left transition-all duration-200 ${
              isCollapsed ? "justify-center px-0" : "px-3"
            }`}
            title={isCollapsed ? "AutonIA · Asistente IA" : undefined}
            style={{ color: "var(--sidebar-text)" }}
            onMouseEnter={e => {
              e.currentTarget.style.background = "rgba(0,77,230,0.1)";
              e.currentTarget.style.color = "var(--sidebar-hover-text)";
            }}
            onMouseLeave={e => {
              e.currentTarget.style.background = "transparent";
              e.currentTarget.style.color = "var(--sidebar-text)";
            }}
          >
            {/* Ícono con indicador de actividad */}
            <div className="relative shrink-0">
              <Bot className="w-5 h-5" style={{ color: "#004de6" }} />
              <span
                className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-emerald-400"
                style={{ boxShadow: "0 0 0 2px var(--sidebar-bg)" }}
              />
            </div>
            {!isCollapsed && (
              <div className="flex flex-col leading-tight">
                <span className="text-sm font-medium">AutonIA</span>
                <span className="text-[10px]" style={{ color: "var(--muted-text)" }}>Asistente inteligente</span>
              </div>
            )}
          </button>
        </div>
      </div>

      {/* ── Cerrar sesión ── */}
      <div className="p-4 shrink-0" style={{ borderTop: "1px solid var(--sidebar-border)" }}>
        <button
          type="button"
          onClick={() => { logout(); router.replace("/login"); }}
          className={`flex items-center gap-3 py-3 rounded-xl w-full text-left transition-colors ${
            isCollapsed ? "justify-center px-0" : "px-3"
          }`}
          title={isCollapsed ? "Cerrar Sesión" : undefined}
          style={{ color: "var(--muted-text)" }}
          onMouseEnter={e => { e.currentTarget.style.background = "rgba(239, 68, 68, 0.1)"; e.currentTarget.style.color = "#ef4444"; }}
          onMouseLeave={e => { e.currentTarget.style.background = "transparent";             e.currentTarget.style.color = "var(--muted-text)"; }}
        >
          <LogOut className="w-5 h-5 shrink-0" />
          {!isCollapsed && <span className="text-sm font-medium">Cerrar Sesión</span>}
        </button>
      </div>
    </aside>
    </>
  );
}
