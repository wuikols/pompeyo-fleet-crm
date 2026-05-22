"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { useTheme } from "@/components/ThemeProvider";
import { useAuth } from "@/context/AuthContext";
import {
  LayoutDashboard,
  Building2,
  FileText,
  KanbanSquare,
  Calendar,
  CarFront,
  Wrench,
  Files,
  BarChart3,
  Settings,
  LogOut,
} from "lucide-react";

type NavItem = {
  name: string;
  href: string;
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
  requiredAttribution: string;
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
      { name: "Negocios",                href: "/negocios",    icon: KanbanSquare, requiredAttribution: "view_pipeline"  },
      { name: "Clientes Corporativos",   href: "/clientes",    icon: Building2,    requiredAttribution: "view_clients"   },
      { name: "Cotizaciones",          href: "/cotizaciones", icon: FileText,    requiredAttribution: "view_quotes"    },
      { name: "Agenda y Tareas",       href: "/agenda",      icon: Calendar,     requiredAttribution: "view_agenda"    },
    ],
  },
  {
    label: "OPERACIONES",
    items: [
      { name: "Inventario / Stock", href: "/inventario", icon: CarFront, requiredAttribution: "view_inventory" },
      { name: "Postventa",          href: "/postventa",  icon: Wrench,   requiredAttribution: "view_postsale"  },
      { name: "Documentos",         href: "/documentos", icon: Files,    requiredAttribution: "view_documents" },
    ],
  },
  {
    label: "GESTIÓN",
    items: [
      { name: "Reportes", href: "/reportes", icon: BarChart3, requiredAttribution: "view_reports" },
    ],
  },
  {
    label: "SISTEMA",
    items: [
      { name: "Configuración", href: "/configuracion", icon: Settings, requiredAttribution: "view_config" },
    ],
  },
];

const mockUserAttributions = [
  "view_dashboard",
  "view_clients",
  "view_quotes",
  "view_pipeline",
  "view_agenda",
  "view_inventory",
  "view_postsale",
  "view_documents",
  "view_reports",
  "view_config",
];

export function Sidebar() {
  const pathname = usePathname();
  const router   = useRouter();
  const { theme, isSidebarCollapsed } = useTheme();
  const { logout } = useAuth();

  const isItemActive = (item: NavItem) =>
    pathname === item.href || (item.href !== "/" && pathname.startsWith(`${item.href}/`));

  return (
    <aside
      className={`${
        isSidebarCollapsed ? "w-20" : "w-64"
      } backdrop-blur-xl flex flex-col h-screen fixed left-0 top-0 z-50 print:hidden transition-all duration-300`}
      style={{ background: "var(--sidebar-bg)", borderRight: "1px solid var(--sidebar-border)" }}
    >
      {/* ── Logo ── */}
      <div
        className="h-20 flex items-center justify-center px-4 shrink-0 transition-all duration-300"
        style={{ borderBottom: "1px solid var(--sidebar-border)" }}
      >
        {isSidebarCollapsed ? (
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
            const visible = group.items.filter(i => mockUserAttributions.includes(i.requiredAttribution));
            if (visible.length === 0) return null;

            return (
              <div key={group.label} className={gi > 0 ? "mt-5" : ""}>

                {/* Group label — full sidebar */}
                {!isSidebarCollapsed && (
                  <p
                    className="px-3 pb-1 pt-0.5 text-[10px] font-bold uppercase tracking-widest select-none"
                    style={{ color: "var(--muted-text)", opacity: 0.55 }}
                  >
                    {group.label}
                  </p>
                )}

                {/* Divider between groups — collapsed sidebar */}
                {isSidebarCollapsed && gi > 0 && (
                  <div className="mx-3 mb-3 h-px" style={{ background: "var(--sidebar-border)" }} />
                )}

                <div className="space-y-0.5">
                  {visible.map(item => {
                    const isActive = isItemActive(item);
                    return (
                      <Link
                        key={item.name}
                        href={item.href}
                        className={`flex items-center gap-3 py-2.5 rounded-xl transition-all duration-200 group ${
                          isSidebarCollapsed ? "justify-center px-0" : "px-3"
                        }`}
                        title={isSidebarCollapsed ? item.name : undefined}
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
                        {!isSidebarCollapsed && (
                          <span className="text-sm truncate transition-opacity duration-300">{item.name}</span>
                        )}
                        {isActive && !isSidebarCollapsed && (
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

      {/* ── Cerrar sesión ── */}
      <div className="p-4 shrink-0" style={{ borderTop: "1px solid var(--sidebar-border)" }}>
        <button
          type="button"
          onClick={() => { logout(); router.replace("/login"); }}
          className={`flex items-center gap-3 py-3 rounded-xl w-full text-left transition-colors ${
            isSidebarCollapsed ? "justify-center px-0" : "px-3"
          }`}
          title={isSidebarCollapsed ? "Cerrar Sesión" : undefined}
          style={{ color: "var(--muted-text)" }}
          onMouseEnter={e => { e.currentTarget.style.background = "rgba(239, 68, 68, 0.1)"; e.currentTarget.style.color = "#ef4444"; }}
          onMouseLeave={e => { e.currentTarget.style.background = "transparent";             e.currentTarget.style.color = "var(--muted-text)"; }}
        >
          <LogOut className="w-5 h-5 shrink-0" />
          {!isSidebarCollapsed && <span className="text-sm font-medium">Cerrar Sesión</span>}
        </button>
      </div>
    </aside>
  );
}
