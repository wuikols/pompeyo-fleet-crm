"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { Bell, ChevronDown, Calendar, CheckCircle2, AlertCircle, UserPlus, Building2, Moon, Sun, LogOut, Menu, Search, X, FileText, Users, ShoppingCart, Wrench, BarChart2, Monitor, LifeBuoy, Eye, RefreshCw, XCircle, CheckSquare } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { useTheme } from "./ThemeProvider";
import { useAuth } from "@/context/AuthContext";
import { useOnClickOutside } from "@/hooks/useOnClickOutside";
import FracasarReasonModal from "./FracasarReasonModal";
import GlobalTasksModal from "./GlobalTasksModal";

const NOTIF_ICONS: Record<string, { icon: any; color: string; bg: string; mgmt?: boolean }> = {
  interaction:    { icon: CheckCircle2, color: "text-blue-400",        bg: "bg-blue-400/10" },
  schedule:       { icon: Calendar,     color: "text-corporate-orange", bg: "bg-corporate-orange/10" },
  reassign:       { icon: AlertCircle,  color: "text-green-400",        bg: "bg-green-400/10" },
  client:         { icon: Building2,    color: "text-purple-400",       bg: "bg-purple-400/10" },
  task:           { icon: UserPlus,     color: "text-cyan-400",         bg: "bg-cyan-400/10" },
  soporte:        { icon: LifeBuoy,     color: "text-amber-400",        bg: "bg-amber-400/10" },
  schedule_mgmt:  { icon: Eye,          color: "text-slate-400",        bg: "bg-slate-500/10", mgmt: true },
  quote_expiring:          { icon: AlertCircle,  color: "text-amber-400",   bg: "bg-amber-400/10" },
  quote_expiring_resolved: { icon: CheckCircle2, color: "text-emerald-400", bg: "bg-emerald-400/10" },
};

function formatRelative(iso: string) {
  const then = new Date(iso).getTime();
  const now = Date.now();
  const diffMin = Math.floor((now - then) / 60000);
  if (diffMin < 1) return "Justo ahora";
  if (diffMin < 60) return `Hace ${diffMin} min`;
  const h = Math.floor(diffMin / 60);
  if (h < 24) return `Hace ${h} h`;
  const d = Math.floor(h / 24);
  if (d < 7) return `Hace ${d} d`;
  return new Date(iso).toLocaleDateString("es-CL", { day: "2-digit", month: "short" });
}

export function Header() {
  const pathname  = usePathname();
  const router    = useRouter();
  const { theme, themeOption, setThemeOption, toggleSidebar, toggleMobileSidebar } = useTheme();
  const { user, logout } = useAuth();

  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [isProfileOpen,        setIsProfileOpen]        = useState(false);
  const [isThemeMenuOpen,      setIsThemeMenuOpen]      = useState(false);
  const [isGlobalTasksOpen,    setIsGlobalTasksOpen]    = useState(false);
  const [globalSearch,         setGlobalSearch]         = useState("");
  const [globalResults,        setGlobalResults]        = useState<any[]>([]);
  const [searchLoading,        setSearchLoading]        = useState(false);
  const [showSearchResults,    setShowSearchResults]    = useState(false);
  const [searchHistory,        setSearchHistory]        = useState<any[]>([]);

  const loadSearchHistory = useCallback(() => {
    if (typeof window === "undefined") return;
    const historyKey = `search_history_clients_${user?.id || 'guest'}`;
    try {
      const history = JSON.parse(localStorage.getItem(historyKey) || "[]");
      setSearchHistory(history);
    } catch {
      setSearchHistory([]);
    }
  }, [user?.id]);

  useEffect(() => {
    loadSearchHistory();
  }, [loadSearchHistory]);

  const addToSearchHistory = (item: any) => {
    if (typeof window === "undefined" || item.type !== "client") return;
    const historyKey = `search_history_clients_${user?.id || 'guest'}`;
    let history = [];
    try {
      history = JSON.parse(localStorage.getItem(historyKey) || "[]");
    } catch {}
    
    // Remove duplicate
    history = history.filter((h: any) => h.id !== item.id);
    // Add to top
    history.unshift({
      id: item.id,
      title: item.title,
      subtitle: item.subtitle,
      type: "client"
    });
    // Limit to 5
    history = history.slice(0, 5);
    
    localStorage.setItem(historyKey, JSON.stringify(history));
    setSearchHistory(history);
  };

  const notifRef   = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);
  const searchRef  = useRef<HTMLDivElement>(null);
  const themeMenuRef = useRef<HTMLDivElement>(null);
  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const closeNotifs  = useCallback(() => setIsNotificationsOpen(false), []);
  const closeProfile = useCallback(() => setIsProfileOpen(false),        []);
  const closeThemeMenu = useCallback(() => setIsThemeMenuOpen(false),    []);
  const closeSearch  = useCallback(() => { setShowSearchResults(false); setGlobalSearch(""); }, []);

  useOnClickOutside(notifRef,   closeNotifs,  isNotificationsOpen);
  useOnClickOutside(profileRef, closeProfile, isProfileOpen);
  useOnClickOutside(themeMenuRef, closeThemeMenu, isThemeMenuOpen);
  useOnClickOutside(searchRef,  closeSearch,  showSearchResults);

  // ── Búsqueda global ──────────────────────────────────────────────────────
  const SEARCH_MODULES = [
    { key: "clients",       label: "Clientes",       icon: Building2,  path: (id: string) => `/clientes/${id}` },
    { key: "opportunities", label: "Negocios",        icon: BarChart2,  path: (id: string) => `/negocios` },
    { key: "quotes",        label: "Cotizaciones",    icon: FileText,   path: (id: string) => `/cotizaciones` },
    { key: "contacts",      label: "Contactos",       icon: Users,      path: (id: string) => `/clientes/${id}` },
  ];

  const runGlobalSearch = useCallback(async (q: string) => {
    if (!q.trim() || q.trim().length < 2) { setGlobalResults([]); return; }
    setSearchLoading(true);
    try {
      const norm = q.trim().toLowerCase().replace(/[.\-\s]/g, "");
      const res = await fetch(`/api/search?q=${encodeURIComponent(q.trim())}`);
      if (res.ok) {
        const data = await res.json();
        setGlobalResults(Array.isArray(data) ? data.slice(0, 12) : []);
      }
    } catch { setGlobalResults([]); } finally { setSearchLoading(false); }
  }, []);

  useEffect(() => {
    if (searchTimer.current) clearTimeout(searchTimer.current);
    if (!globalSearch.trim()) {
      setGlobalResults([]);
      // Do not force close so that Búsquedas Recientes can show when input is empty but focused.
      return;
    }
    setShowSearchResults(true);
    searchTimer.current = setTimeout(() => runGlobalSearch(globalSearch), 350);
    return () => { if (searchTimer.current) clearTimeout(searchTimer.current); };
  }, [globalSearch, runGlobalSearch]);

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
    "/notificaciones": "Historial de Notificaciones",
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

  // Notificaciones reales desde BD
  const [notifications, setNotifications] = useState<any[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [toastQueue, setToastQueue] = useState<any[]>([]);
  const [currentToast, setCurrentToast] = useState<any | null>(null);
  const isFirstFetchRef = useRef(true);
  const prevNotifIds = useRef<Set<string>>(new Set());
  const [taskBubble, setTaskBubble] = useState<{ count: number, type: "vencidas" | "hoy" | null }>({ count: 0, type: null });

  const fetchTasksBubble = useCallback(() => {
    if (!user?.id) return;
    fetch(`/api/schedule?viewerRole=${user.role}&viewerId=${user.id}&assigneeId=${user.id}&status=pendiente`)
      .then(r => r.ok ? r.json() : [])
      .then((data) => {
        if (!Array.isArray(data)) return;
        const now = new Date();
        const nowMs = now.getTime();
        const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
        const endOfToday = startOfToday + 24 * 60 * 60 * 1000 - 1;

        let vencidas = 0;
        let hoy = 0;

        data.forEach(t => {
          if (!t.date) return;
          const [yyyy, mm, dd] = t.date.split("-").map(Number);
          const [hr, min] = (t.time || "23:59").split(":").map(Number);
          const tTime = new Date(yyyy, mm - 1, dd, hr, min).getTime();
          
          if (tTime < nowMs) {
            vencidas++;
          } else if (tTime >= nowMs && tTime <= endOfToday) {
            hoy++;
          }
        });

        if (vencidas > 0) {
          setTaskBubble({ count: vencidas, type: "vencidas" });
        } else if (hoy > 0) {
          setTaskBubble({ count: hoy, type: "hoy" });
        } else {
          setTaskBubble({ count: 0, type: null });
        }
      })
      .catch(() => {});
  }, [user?.id, user?.role]);

  const fetchNotifications = useCallback(() => {
    if (!user?.id) return;
    fetch(`/api/notifications?userId=${user.id}&limit=20`)
      .then(r => r.ok ? r.json() : null)
      .then((data) => {
        if (!data) return;
        const items = data.items || [];

        const unreadItems = items.filter((n: any) => !n.read);
        if (isFirstFetchRef.current) {
          isFirstFetchRef.current = false;
          // Queue up to 5 most recent unread/unattended notifications on entry
          if (unreadItems.length > 0) {
            setToastQueue(unreadItems.slice(0, 5));
          }
        } else {
          // If a new unread notification arrives, add it to the toast queue
          const brandNewUnread = items.filter((n: any) => !n.read && !prevNotifIds.current.has(n.id));
          if (brandNewUnread.length > 0) {
            setToastQueue(prev => [...prev, ...brandNewUnread]);
            
            // Check user preferences
            let pushEnabled = true; // default
            let soundEnabled = true; // default
            try {
              if ((user as any)?.notificationPrefs) {
                const prefs = JSON.parse((user as any).notificationPrefs);
                pushEnabled = prefs.pushEnabled !== false;
                soundEnabled = prefs.soundEnabled !== false;
              }
            } catch (e) {}

            // Play sound
            if (soundEnabled && typeof window !== "undefined") {
              try {
                const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
                const oscillator = audioCtx.createOscillator();
                const gainNode = audioCtx.createGain();
                oscillator.connect(gainNode);
                gainNode.connect(audioCtx.destination);
                oscillator.type = 'sine';
                oscillator.frequency.setValueAtTime(800, audioCtx.currentTime);
                oscillator.frequency.exponentialRampToValueAtTime(1200, audioCtx.currentTime + 0.1);
                gainNode.gain.setValueAtTime(0.5, audioCtx.currentTime);
                gainNode.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.1);
                oscillator.start(audioCtx.currentTime);
                oscillator.stop(audioCtx.currentTime + 0.1);
              } catch (e) {
                console.error("Audio playback failed", e);
              }
            }

            // Trigger OS Push Notification
            if (pushEnabled && typeof Notification !== "undefined") {
              const showNotifications = () => {
                brandNewUnread.forEach((notif: any) => {
                  const n = new Notification("CRM Flotas: " + notif.title, {
                    body: notif.description,
                    icon: "/favicon-azul.png",
                  });
                  n.onclick = () => {
                    window.focus();
                    n.close();
                    if (notif.link) {
                      router.push(notif.link);
                    }
                  };
                });
              };

              if (Notification.permission === "granted") {
                showNotifications();
              } else if (Notification.permission === "default") {
                Notification.requestPermission().then((perm) => {
                  if (perm === "granted") {
                    showNotifications();
                  }
                });
              }
            }
          }
        }

        const newIds = new Set<string>();
        items.forEach((n: any) => newIds.add(n.id));
        prevNotifIds.current = newIds;

        setNotifications(items);
        setUnreadCount(data.unreadCount || 0);
      })
      .catch(() => {});
  }, [user?.id]);

  // Manage displaying the next toast in the queue
  useEffect(() => {
    if (currentToast === null && toastQueue.length > 0) {
      const timer = setTimeout(() => {
        const next = toastQueue[0];
        setToastQueue(prev => prev.slice(1));
        setCurrentToast(next);
      }, 800); // 800ms delay for a smooth animation transition
      return () => clearTimeout(timer);
    }
  }, [currentToast, toastQueue]);

  // Auto-dismiss current toast after 10 seconds
  useEffect(() => {
    if (!currentToast) return;
    const timer = setTimeout(() => {
      setCurrentToast(null);
    }, 10000);
    return () => clearTimeout(timer);
  }, [currentToast]);

  useEffect(() => {
    if (!user?.id) return;
    fetchNotifications();
    fetchTasksBubble();
    const onFocus = () => {
      fetchNotifications();
      fetchTasksBubble();
    };
    window.addEventListener("focus", onFocus);
    return () => {
      window.removeEventListener("focus", onFocus);
    };
  }, [user?.id, fetchNotifications, fetchTasksBubble]);

  const handleNotifClick = async (n: any) => {
    try {
      await fetch(`/api/notifications/${n.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ read: true }),
      });
    } catch {}
    setIsNotificationsOpen(false);
    fetchNotifications();
    if (n.link) router.push(n.link);
  };

  const markNotifRead = async (notifId: string) => {
    try {
      await fetch(`/api/notifications/${notifId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ read: true }),
      });
    } catch {}
    fetchNotifications();
  };

  // Acciones del aviso de "cotización por vencer" (type: quote_expiring)
  const [recotizando, setRecotizando] = useState(false);
  const [fracasarTarget, setFracasarTarget] = useState<{ quoteId: string; notifId: string } | null>(null);

  const handleRecotizarFromToast = async (quoteId: string, notifId: string) => {
    setRecotizando(true);
    try {
      const res = await fetch(`/api/quotes/${quoteId}/recotizar`, {
        method: "POST",
        headers: { "x-user-role": user?.role || "", "x-user-id": user?.id || "" },
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        alert(body?.error || "No se pudo recotizar. Intenta desde el módulo Cotizaciones.");
      }
    } catch {
      alert("Error de conexión al recotizar.");
    } finally {
      setRecotizando(false);
    }
    await markNotifRead(notifId);
    setCurrentToast(null);
    router.push("/cotizaciones");
  };

  const handleFracasarFromToast = async (reason: string) => {
    if (!fracasarTarget) return;
    const { quoteId, notifId } = fracasarTarget;
    setFracasarTarget(null);
    try {
      await fetch(`/api/quotes/${quoteId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-user-role": user?.role || "",
          "x-user-id": user?.id || "",
        },
        body: JSON.stringify({ status: "rechazada", closeReason: reason }),
      });
    } catch {}
    await markNotifRead(notifId);
    setCurrentToast(null);
  };

  const handleMarkAllRead = async () => {
    if (!user?.id) return;
    try {
      await fetch(`/api/notifications`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: user.id }),
      });
    } catch {}
    fetchNotifications();
  };

  const displayName    = user?.name  ?? "Usuario";
  const displayRole    = user?.role  ?? "";
  const displayInitial = displayName.charAt(0).toUpperCase();

  const handleLogout = () => {
    logout();
    setIsProfileOpen(false);
    router.replace("/login");
  };

  return (
    <>
      <header
        className="h-16 md:h-20 backdrop-blur-xl sticky top-0 z-40 flex items-center justify-between px-4 md:px-8 print:hidden transition-colors duration-300"
        style={{ background: "var(--sidebar-bg)", borderBottom: "1px solid var(--sidebar-border)" }}
      >
      {/* Left — menu toggle + page title */}
      <div className="flex items-center gap-3">
        {/* Mobile: open drawer */}
        <button
          type="button"
          onClick={toggleMobileSidebar}
          className="lg:hidden p-2 -ml-2 text-slate-400 hover:text-white rounded-lg transition-colors cursor-pointer hover:bg-slate-800/50 outline-none"
          title="Abrir menú"
        >
          <Menu className="w-5 h-5" />
        </button>
        {/* Desktop: collapse sidebar */}
        <button
          type="button"
          onClick={toggleSidebar}
          className="hidden lg:flex p-2 -ml-2 text-slate-400 hover:text-white rounded-lg transition-colors cursor-pointer hover:bg-slate-800/50 outline-none"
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

      {/* Center — Búsqueda global */}
      <div className="hidden md:flex flex-1 max-w-md mx-6 relative" ref={searchRef}>
        <div className="relative w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 pointer-events-none" style={{ color: "var(--muted-text)" }} />
          <input
            type="text"
            value={globalSearch}
            onChange={e => setGlobalSearch(e.target.value)}
            onFocus={() => { loadSearchHistory(); setShowSearchResults(true); }}
            placeholder="Buscar clientes, negocios, cotizaciones..."
            className="w-full pl-9 pr-8 py-2 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all"
            style={{ background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)" }}
          />
          {globalSearch && (
            <button onClick={() => { setGlobalSearch(""); setGlobalResults([]); setShowSearchResults(false); }}
              className="absolute right-2.5 top-1/2 -translate-y-1/2" style={{ color: "var(--muted-text)" }}>
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Resultados */}
        {showSearchResults && (globalSearch.trim() !== "" || searchHistory.length > 0) && (
          <div className="absolute top-full left-0 right-0 mt-2 rounded-xl shadow-2xl z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-150"
            style={{ background: "var(--dropdown-bg)", border: "1px solid var(--card-border)" }}>
            {globalSearch.trim() === "" ? (
              searchHistory.length > 0 && (
                <div className="py-1">
                  <div className="px-4 py-2 text-xs font-semibold uppercase tracking-wider flex items-center gap-2" style={{ color: "var(--muted-text)", borderBottom: "1px solid var(--card-border)" }}>
                    <Search className="w-3 h-3 text-corporate-blue" /> Búsquedas Recientes
                  </div>
                  <div className="max-h-72 overflow-y-auto custom-scrollbar">
                    {searchHistory.map((r: any, i: number) => {
                      const href = `/clientes/${r.id}`;
                      return (
                        <button key={i} onClick={() => { router.push(href); addToSearchHistory(r); closeSearch(); }}
                          className="w-full text-left flex items-center gap-3 px-4 py-2.5 transition-colors"
                          onMouseEnter={e => { e.currentTarget.style.background = "var(--dropdown-hover-bg)"; }}
                          onMouseLeave={e => { e.currentTarget.style.background = "transparent"; }}>
                          <div className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 bg-corporate-blue/10">
                            <Building2 className="w-3.5 h-3.5 text-corporate-blue" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium truncate" style={{ color: "var(--heading-text)" }}>{r.title}</p>
                            <p className="text-xs truncate" style={{ color: "var(--muted-text)" }}>{r.subtitle}</p>
                          </div>
                          <span className="text-[10px] px-1.5 py-0.5 rounded shrink-0" style={{ background: "var(--badge-bg)", color: "var(--muted-text)", border: "1px solid var(--card-border)" }}>
                            Cliente
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )
            ) : searchLoading ? (
              <div className="px-4 py-3 text-xs flex items-center gap-2" style={{ color: "var(--muted-text)" }}>
                <span className="inline-block w-3.5 h-3.5 border-2 border-corporate-blue border-t-transparent rounded-full animate-spin" />
                Buscando...
              </div>
            ) : globalResults.length === 0 ? (
              <div className="px-4 py-3 text-xs" style={{ color: "var(--muted-text)" }}>
                Sin resultados para «{globalSearch}»
              </div>
            ) : (
              <div className="py-1 max-h-72 overflow-y-auto custom-scrollbar">
                {globalResults.map((r: any, i: number) => {
                  const ModuleIcon = r.type === "client" ? Building2 : r.type === "quote" ? FileText : r.type === "contact" ? Users : BarChart2;
                  const href = r.type === "client" ? `/clientes/${r.id}` : r.type === "contact" ? `/clientes/${r.clientId}` : r.type === "quote" ? `/cotizaciones` : `/negocios`;
                  return (
                    <button key={i} onClick={() => { router.push(href); if (r.type === "client") addToSearchHistory(r); closeSearch(); }}
                      className="w-full text-left flex items-center gap-3 px-4 py-2.5 transition-colors"
                      onMouseEnter={e => { e.currentTarget.style.background = "var(--dropdown-hover-bg)"; }}
                      onMouseLeave={e => { e.currentTarget.style.background = "transparent"; }}>
                      <div className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 bg-corporate-blue/10">
                        <ModuleIcon className="w-3.5 h-3.5 text-corporate-blue" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate" style={{ color: "var(--heading-text)" }}>{r.title}</p>
                        <p className="text-xs truncate" style={{ color: "var(--muted-text)" }}>{r.subtitle}</p>
                      </div>
                      <span className="text-[10px] px-1.5 py-0.5 rounded shrink-0" style={{ background: "var(--badge-bg)", color: "var(--muted-text)", border: "1px solid var(--card-border)" }}>
                        {r.type === "client" ? "Cliente" : r.type === "contact" ? "Contacto" : r.type === "quote" ? "Cotización" : "Negocio"}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Right — notifications + theme + profile */}
      <div className="flex items-center gap-3 md:gap-6">

        {/* ── Gestor de Tareas ── */}
        <button
          type="button"
          onClick={() => setIsGlobalTasksOpen(true)}
          className="relative p-2 transition-colors rounded-full cursor-pointer hover:bg-corporate-orange/10"
          style={{ color: "var(--muted-text)" }}
          onMouseEnter={(e) => { e.currentTarget.style.color = "#ff5c00"; }}
          onMouseLeave={(e) => { e.currentTarget.style.color = "var(--muted-text)"; }}
          title="Gestor de Tareas"
        >
          <CheckSquare className="w-5 h-5 sm:w-6 sm:h-6" />
          {taskBubble.type && (
            <span
              className={`absolute top-0 right-0 min-w-[18px] h-[18px] px-1 text-[10px] font-bold flex items-center justify-center rounded-full border-2 text-white ${taskBubble.type === "vencidas" ? "bg-red-500 animate-pulse" : "bg-corporate-blue"}`}
              style={{ borderColor: "var(--sidebar-bg)" }}
            >
              {taskBubble.count > 99 ? "99+" : taskBubble.count}
            </span>
          )}
        </button>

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
            {unreadCount > 0 && (
              <span
                className="absolute top-0 right-0 min-w-[18px] h-[18px] px-1 text-[10px] font-bold flex items-center justify-center bg-red-500 text-white rounded-full border-2"
                style={{ borderColor: "var(--sidebar-bg)" }}
              >
                {unreadCount > 99 ? "99+" : unreadCount}
              </span>
            )}
          </button>

          {isNotificationsOpen && (
            <div
              className="fixed top-16 left-4 right-4 mt-2 w-auto sm:absolute sm:top-auto sm:left-auto sm:right-0 sm:w-96 sm:mt-3 rounded-2xl shadow-2xl overflow-hidden animate-in fade-in slide-in-from-top-4 duration-200 z-50"
              style={{ background: "var(--dropdown-bg)", border: "1px solid var(--card-border)" }}
            >
              {/* Header */}
              <div
                className="p-4 flex justify-between items-center"
                style={{ borderBottom: "1px solid var(--card-border)", background: "var(--table-header-bg)" }}
              >
                <h3 className="font-bold" style={{ color: "var(--heading-text)" }}>Notificaciones</h3>
                <div className="flex items-center gap-2">
                  {unreadCount > 0 && (
                    <span className="text-xs font-semibold bg-corporate-blue/20 text-corporate-blue px-2 py-1 rounded-full">
                      {unreadCount} {unreadCount === 1 ? "nueva" : "nuevas"}
                    </span>
                  )}
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={handleMarkAllRead}
                      className="text-[10px] text-corporate-blue hover:text-corporate-orange font-medium transition-colors cursor-pointer"
                      title="Marcar todas como leídas"
                    >
                      Marcar todas
                    </button>
                  )}
                </div>
              </div>

              {/* List */}
              <div className="max-h-96 overflow-y-auto">
                {notifications.length === 0 ? (
                  <div className="p-8 text-center text-sm" style={{ color: "var(--muted-text)" }}>
                    Sin notificaciones por el momento.
                  </div>
                ) : notifications.map((n) => {
                  const def = NOTIF_ICONS[n.type] || NOTIF_ICONS.task;
                  const Icon = def.icon;
                  const isMgmt = def.mgmt === true;
                  return (
                    <div
                      key={n.id}
                      onClick={() => handleNotifClick(n)}
                      className="p-4 transition-colors cursor-pointer flex gap-3 relative"
                      style={{
                        borderBottom: "1px solid var(--card-border)",
                        borderLeft: isMgmt ? "3px solid rgba(100,116,139,0.35)" : "3px solid transparent",
                        background: isMgmt
                          ? (n.read ? "rgba(100,116,139,0.04)" : "rgba(100,116,139,0.10)")
                          : (n.read ? "transparent" : "var(--table-row-hover)"),
                      }}
                      onMouseEnter={(e) => { e.currentTarget.style.background = isMgmt ? "rgba(100,116,139,0.12)" : "var(--table-row-hover)"; }}
                      onMouseLeave={(e) => { e.currentTarget.style.background = isMgmt ? (n.read ? "rgba(100,116,139,0.04)" : "rgba(100,116,139,0.10)") : (n.read ? "transparent" : "var(--table-row-hover)"); }}
                    >
                      {!n.read && (
                        <span className="absolute top-4 right-3 w-2 h-2 bg-corporate-blue rounded-full" />
                      )}
                      <div className={`p-2 rounded-lg shrink-0 h-fit ${def.bg}`}>
                        <Icon className={`w-4 h-4 ${def.color}`} />
                      </div>
                      <div className="min-w-0 flex-1" style={{ paddingRight: n.read ? "0" : "1rem" }}>
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="text-sm font-semibold leading-tight" style={{ color: isMgmt ? "var(--muted-text)" : "var(--heading-text)", wordBreak: "break-word", overflowWrap: "anywhere" }}>{n.title}</p>
                          {isMgmt && (
                            <span className="inline-flex items-center gap-1 text-[9px] font-bold px-1.5 py-0.5 rounded-full shrink-0 bg-slate-500/15 text-slate-400 border border-slate-500/25 uppercase tracking-wide">
                              <Eye className="w-2.5 h-2.5" /> Equipo
                            </span>
                          )}
                        </div>
                        <p className="text-xs mt-0.5" style={{ color: "var(--muted-text)", wordBreak: "break-word", overflowWrap: "anywhere", whiteSpace: "normal", opacity: isMgmt ? 0.75 : 1 }}>{n.description}</p>
                        <p className="text-[10px] mt-2 font-medium" style={{ color: "var(--muted-text)", opacity: 0.7 }}>{formatRelative(n.createdAt)}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
              {/* Footer / Ver Historial */}
              <div
                className="p-3 text-center shrink-0"
                style={{ borderTop: "1px solid var(--card-border)", background: "var(--table-header-bg)" }}
              >
                <button
                  type="button"
                  onClick={() => {
                    setIsNotificationsOpen(false);
                    router.push("/notificaciones");
                  }}
                  className="text-xs font-semibold text-corporate-blue hover:text-corporate-orange transition-colors cursor-pointer w-full text-center block"
                >
                  Ver todo el historial
                </button>
              </div>
            </div>
          )}
        </div>

        {/* ── Theme Switcher Dropdown ── */}
        <div className="relative flex items-center" ref={themeMenuRef}>
          <button
            type="button"
            onClick={() => setIsThemeMenuOpen((v) => !v)}
            className="relative p-2 transition-colors rounded-full cursor-pointer outline-none flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10"
            style={{ color: "var(--muted-text)" }}
            onMouseEnter={(e) => { e.currentTarget.style.color = "var(--heading-text)"; }}
            onMouseLeave={(e) => { e.currentTarget.style.color = "var(--muted-text)"; }}
            title="Seleccionar tema"
          >
            {themeOption === "light" && <Sun className="w-6 h-6 animate-in fade-in duration-200" />}
            {themeOption === "dark" && <Moon className="w-6 h-6 animate-in fade-in duration-200" />}
            {themeOption === "system" && <Monitor className="w-6 h-6 animate-in fade-in duration-200" />}
          </button>

          {isThemeMenuOpen && (
            <div
              className="absolute right-0 mt-3 top-full w-40 rounded-xl shadow-2xl overflow-hidden animate-in fade-in slide-in-from-top-4 duration-200 z-50"
              style={{ background: "var(--dropdown-bg)", border: "1px solid var(--card-border)" }}
            >
              <div className="p-1 flex flex-col gap-0.5" role="menu">
                <button
                  type="button"
                  onClick={() => { setThemeOption("light"); setIsThemeMenuOpen(false); }}
                  className={`flex items-center gap-2.5 px-3 py-2 text-xs rounded-lg transition-colors w-full text-left cursor-pointer ${
                    themeOption === "light"
                      ? "bg-corporate-blue/10 text-corporate-blue font-semibold"
                      : "text-[var(--dropdown-text)] hover:bg-[var(--dropdown-hover-bg)] hover:text-[var(--heading-text)]"
                  }`}
                >
                  <Sun className="w-4 h-4 text-yellow-500 shrink-0" />
                  Día (Claro)
                </button>
                <button
                  type="button"
                  onClick={() => { setThemeOption("dark"); setIsThemeMenuOpen(false); }}
                  className={`flex items-center gap-2.5 px-3 py-2 text-xs rounded-lg transition-colors w-full text-left cursor-pointer ${
                    themeOption === "dark"
                      ? "bg-corporate-blue/10 text-corporate-blue font-semibold"
                      : "text-[var(--dropdown-text)] hover:bg-[var(--dropdown-hover-bg)] hover:text-[var(--heading-text)]"
                  }`}
                >
                  <Moon className="w-4 h-4 text-indigo-400 shrink-0" />
                  Noche (Oscuro)
                </button>
                <button
                  type="button"
                  onClick={() => { setThemeOption("system"); setIsThemeMenuOpen(false); }}
                  className={`flex items-center gap-2.5 px-3 py-2 text-xs rounded-lg transition-colors w-full text-left cursor-pointer ${
                    themeOption === "system"
                      ? "bg-corporate-blue/10 text-corporate-blue font-semibold"
                      : "text-[var(--dropdown-text)] hover:bg-[var(--dropdown-hover-bg)] hover:text-[var(--heading-text)]"
                  }`}
                >
                  <Monitor className="w-4 h-4 text-emerald-400 shrink-0" />
                  Sistema
                </button>
              </div>
            </div>
          )}
        </div>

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
              className="w-10 h-10 rounded-full flex items-center justify-center overflow-hidden shrink-0"
              style={{ background: "var(--badge-bg)", border: "2px solid var(--card-border)" }}
            >
              {user?.photoUrl ? (
                <img src={user.photoUrl} alt={displayName} className="w-full h-full object-cover" />
              ) : (
                <span className="text-corporate-blue font-bold text-sm">{displayInitial}</span>
              )}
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

    {/* Toasts de Notificaciones Flotantes */}
    <div className="fixed bottom-6 right-6 z-[9999] pointer-events-none">
      {currentToast && (
        <div
          key={currentToast.id}
          onClick={() => {
            handleNotifClick(currentToast);
            setCurrentToast(null);
          }}
          className="pointer-events-auto max-w-md w-[calc(100vw-3rem)] sm:w-[380px] rounded-2xl shadow-[0_10px_50px_rgba(0,0,0,0.3)] backdrop-blur-xl transition-all duration-300 border hover:scale-[1.02] cursor-pointer flex gap-4 p-4 animate-in slide-in-from-bottom-6 fade-in relative"
          style={{
            background: "var(--dropdown-bg)",
            borderColor: "var(--card-border)",
            color: "var(--heading-text)",
          }}
        >
          {/* Icono del tipo de notificación */}
          <div className={`p-2.5 rounded-xl shrink-0 h-fit ${NOTIF_ICONS[currentToast.type]?.bg || "bg-blue-500/10"}`}>
            {(() => {
              const Icon = NOTIF_ICONS[currentToast.type]?.icon || Bell;
              return <Icon className={`w-5 h-5 ${NOTIF_ICONS[currentToast.type]?.color || "text-blue-400"}`} />;
            })()}
          </div>

          {/* Contenido del Toast */}
          <div className="flex-1 min-w-0 pr-4">
            <h4 className="text-sm font-bold leading-snug" style={{ color: "var(--heading-text)" }}>
              {currentToast.title}
            </h4>
            <p className="text-xs mt-1 leading-relaxed" style={{ color: "var(--muted-text)" }}>
              {currentToast.description}
            </p>
            <span className="text-[10px] font-semibold mt-2 block opacity-70" style={{ color: "var(--muted-text)" }}>
              {formatRelative(currentToast.createdAt)}
            </span>

            {/* Acciones rápidas: solo para el aviso de cotización por vencer */}
            {currentToast.type === "quote_expiring" && currentToast.entityId && (
              <div className="flex gap-2 mt-3">
                <button
                  type="button"
                  disabled={recotizando}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleRecotizarFromToast(currentToast.entityId, currentToast.id);
                  }}
                  className="flex-1 h-8 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors bg-corporate-blue hover:bg-corporate-blueDark text-white disabled:opacity-50 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${recotizando ? "animate-spin" : ""}`} /> Recotizar
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setFracasarTarget({ quoteId: currentToast.entityId, notifId: currentToast.id });
                  }}
                  className="flex-1 h-8 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors border cursor-pointer"
                  style={{ background: "rgba(239,68,68,0.08)", color: "#ef4444", borderColor: "rgba(239,68,68,0.25)" }}
                >
                  <XCircle className="w-3.5 h-3.5" /> Fracasar
                </button>
              </div>
            )}
          </div>

          {/* Botón de Cerrar */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setCurrentToast(null);
            }}
            className="absolute top-3 right-3 p-1 rounded-lg transition-colors cursor-pointer"
            style={{ color: "var(--muted-text)" }}
            onMouseEnter={(e) => {
              e.currentTarget.style.color = "var(--heading-text)";
              e.currentTarget.style.background = "var(--table-row-hover)";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.color = "var(--muted-text)";
              e.currentTarget.style.background = "transparent";
            }}
            title="Cerrar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>

    {/* Cuadro de motivo para "Fracasar" desde el aviso — independiente de currentToast
        para que no desaparezca si el toast se autocierra mientras el usuario escribe. */}
    <FracasarReasonModal
      isOpen={!!fracasarTarget}
      onClose={() => setFracasarTarget(null)}
      onConfirm={handleFracasarFromToast}
    />

    <GlobalTasksModal
      isOpen={isGlobalTasksOpen}
      onClose={() => setIsGlobalTasksOpen(false)}
    />
  </>
  );
}
