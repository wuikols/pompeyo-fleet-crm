"use client";

import { useEffect, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  Bell,
  Eye,
  Check,
  CheckCheck,
  Loader2,
  Calendar,
  Building2,
  UserCheck,
  AlertCircle,
  UserPlus,
  Search,
  ChevronRight,
  RefreshCw,
  Inbox,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";

const NOTIF_ICONS: Record<string, { icon: any; color: string; bg: string; label: string; mgmt?: boolean }> = {
  interaction:   { icon: UserCheck,   color: "text-blue-400",          bg: "bg-blue-400/10",           label: "Gestión" },
  schedule:      { icon: Calendar,    color: "text-corporate-orange",   bg: "bg-corporate-orange/10",   label: "Agenda" },
  schedule_mgmt: { icon: Eye,         color: "text-slate-400",          bg: "bg-slate-500/10",          label: "Equipo", mgmt: true },
  reassign:      { icon: AlertCircle, color: "text-green-400",          bg: "bg-green-400/10",          label: "Reasignación" },
  client:        { icon: Building2,   color: "text-purple-400",         bg: "bg-purple-400/10",         label: "Cliente" },
  task:          { icon: UserPlus,    color: "text-cyan-400",           bg: "bg-cyan-400/10",           label: "Tarea" },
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

export default function NotificacionesPage() {
  const { user } = useAuth();
  const router = useRouter();

  const [notifications, setNotifications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterType, setFilterType] = useState<string>("all");
  const [filterRead, setFilterRead] = useState<"all" | "unread" | "read">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [markingAll, setMarkingAll] = useState(false);

  const fetchNotifications = async () => {
    if (!user?.id) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/notifications?userId=${user.id}&limit=100`);
      if (res.ok) {
        const data = await res.json();
        setNotifications(data.items || []);
      }
    } catch (e) {
      console.error("Error fetching notifications:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNotifications();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const handleMarkAsRead = async (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    try {
      const res = await fetch(`/api/notifications/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ read: true }),
      });
      if (res.ok) {
        setNotifications((prev) =>
          prev.map((n) => (n.id === id ? { ...n, read: true } : n))
        );
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleMarkAllRead = async () => {
    if (!user?.id) return;
    setMarkingAll(true);
    try {
      const res = await fetch(`/api/notifications`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: user.id }),
      });
      if (res.ok) {
        setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
      }
    } catch (err) {
      console.error(err);
    } finally {
      setMarkingAll(false);
    }
  };

  const handleNotificationClick = async (n: any) => {
    if (!n.read) {
      await handleMarkAsRead(n.id);
    }
    if (n.link) {
      router.push(n.link);
    }
  };

  // Filtrado de notificaciones en el cliente
  const filteredNotifications = useMemo(() => {
    return notifications.filter((n) => {
      // Filtro tipo
      if (filterType !== "all" && n.type !== filterType) return false;
      // Filtro leído/no leído
      if (filterRead === "unread" && n.read) return false;
      if (filterRead === "read" && !n.read) return false;
      // Filtro búsqueda texto
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const matchTitle = (n.title || "").toLowerCase().includes(query);
        const matchDesc = (n.description || "").toLowerCase().includes(query);
        if (!matchTitle && !matchDesc) return false;
      }
      return true;
    });
  }, [notifications, filterType, filterRead, searchQuery]);

  const unreadCount = useMemo(() => {
    return notifications.filter((n) => !n.read).length;
  }, [notifications]);

  if (!user) return null;

  return (
    <main className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-700">
      {/* ── Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 bg-corporate-blue/15 rounded-xl flex items-center justify-center border border-corporate-blue/30 shrink-0">
            <Bell className="w-6 h-6 text-corporate-blueLight" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold text-white">Historial de Notificaciones</h1>
            <p className="text-sm text-slate-400 mt-0.5">
              Revisa y gestiona las alertas de tus actividades comerciales.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={fetchNotifications}
            className="p-2 rounded-lg border border-dark-border text-slate-400 hover:text-white hover:border-corporate-blue transition-colors cursor-pointer bg-slate-900/50"
            title="Actualizar"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
          {unreadCount > 0 && (
            <button
              onClick={handleMarkAllRead}
              disabled={markingAll}
              className="h-9 px-4 bg-corporate-blue hover:bg-corporate-blueDark disabled:opacity-50 text-white rounded-xl font-semibold text-sm inline-flex items-center gap-2 shadow-[0_0_15px_rgba(0,77,230,0.3)] transition-all cursor-pointer"
            >
              {markingAll ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <CheckCheck className="w-4 h-4" />
              )}
              Marcar todas como leídas
            </button>
          )}
        </div>
      </div>

      {/* ── Filtros y Búsqueda ── */}
      <div className="bg-dark-surface/60 border border-dark-border rounded-2xl p-4 flex flex-col md:flex-row md:items-center gap-4">
        {/* Buscador */}
        <div className="relative flex-1 min-w-0">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar por título, contenido o palabra clave..."
            className="w-full bg-slate-900/50 border border-dark-border rounded-lg pl-9 pr-3 py-2 text-sm text-white placeholder-slate-500 focus:ring-2 focus:ring-corporate-blue outline-none"
          />
        </div>

        {/* Filtro Leído */}
        <div className="flex bg-slate-900/50 border border-dark-border rounded-xl p-1 shrink-0">
          {(
            [
              { id: "all", label: "Todas" },
              { id: "unread", label: `Sin leer (${unreadCount})` },
              { id: "read", label: "Leídas" },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              onClick={() => setFilterRead(opt.id)}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                filterRead === opt.id
                  ? "bg-corporate-blue text-white shadow-sm"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {/* Filtro Tipo */}
        <div className="relative shrink-0">
          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="bg-slate-900/50 border border-dark-border rounded-lg pl-3 pr-8 py-2 text-sm text-white appearance-none cursor-pointer min-w-[160px] focus:ring-2 focus:ring-corporate-blue outline-none"
          >
            <option value="all">Todos los tipos</option>
            {Object.entries(NOTIF_ICONS).map(([key, value]) => (
              <option key={key} value={key}>
                {value.label}
              </option>
            ))}
          </select>
          <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
            ▼
          </div>
        </div>
      </div>

      {/* ── Lista de Notificaciones ── */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 text-slate-400 gap-2">
          <Loader2 className="w-8 h-8 animate-spin text-corporate-blue" />
          <span className="text-sm">Cargando notificaciones...</span>
        </div>
      ) : filteredNotifications.length === 0 ? (
        <div className="bg-dark-surface/40 border border-dashed border-dark-border rounded-2xl p-16 text-center text-slate-500">
          <Inbox className="w-12 h-12 mx-auto mb-4 opacity-30" />
          <p className="font-semibold text-slate-400 text-base">No se encontraron notificaciones</p>
          <p className="text-sm mt-1">
            {searchQuery || filterType !== "all" || filterRead !== "all"
              ? "Prueba cambiando los criterios de búsqueda o filtros."
              : "No tienes notificaciones en tu historial."}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredNotifications.map((notif) => {
            const meta = NOTIF_ICONS[notif.type] || {
              icon: Bell,
              color: "text-blue-400",
              bg: "bg-blue-400/10",
              label: "Alerta",
            };
            const Icon = meta.icon;
            const isMgmt = meta.mgmt === true;

            return (
              <div
                key={notif.id}
                onClick={() => handleNotificationClick(notif)}
                className={`group flex items-start gap-4 p-4 rounded-xl border transition-all cursor-pointer ${
                  isMgmt
                    ? "border-l-2 border-l-slate-500/40"
                    : ""
                } ${
                  notif.read
                    ? isMgmt ? "bg-slate-800/20 border-dark-border hover:border-slate-600/50" : "bg-dark-surface/30 border-dark-border hover:border-slate-700/80"
                    : isMgmt ? "bg-slate-800/40 border-slate-500/30 hover:border-slate-500/50" : "bg-dark-surface/80 border-corporate-blue/30 hover:border-corporate-blue/50 hover:bg-dark-surface"
                }`}
              >
                {/* Icon Type */}
                <div className={`p-2.5 rounded-xl shrink-0 ${meta.bg}`}>
                  <Icon className={`w-5 h-5 ${meta.color}`} />
                </div>

                {/* Content */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-3 flex-wrap sm:flex-nowrap">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${meta.bg} ${meta.color}`}>
                          {meta.label}
                        </span>
                        {!notif.read && (
                          <span className="text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-corporate-blue/20 text-corporate-blue border border-corporate-blue/30">
                            Nueva
                          </span>
                        )}
                      </div>
                      <h3
                        className={`text-sm font-semibold mt-1.5 leading-snug transition-colors ${
                          isMgmt
                            ? "text-slate-400 group-hover:text-slate-300"
                            : notif.read ? "text-slate-200 group-hover:text-corporate-blue" : "text-white group-hover:text-corporate-blue"
                        }`}
                      >
                        {notif.title}
                      </h3>
                      <p className={`text-xs mt-1 leading-relaxed ${isMgmt ? "text-slate-500" : "text-slate-400"}`}>
                        {notif.description}
                      </p>
                    </div>
                    <span className="text-xs text-slate-500 whitespace-nowrap shrink-0 sm:mt-1">
                      {formatRelative(notif.createdAt)}
                    </span>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2 shrink-0 self-center" onClick={(e) => e.stopPropagation()}>
                  {!notif.read && (
                    <button
                      onClick={(e) => handleMarkAsRead(notif.id, e)}
                      title="Marcar como leída"
                      className="p-1.5 hover:bg-slate-800 hover:text-white rounded-lg text-slate-400 border border-transparent hover:border-dark-border transition-colors cursor-pointer"
                    >
                      <Check className="w-4 h-4" />
                    </button>
                  )}
                  {notif.link && (
                    <button
                      onClick={() => handleNotificationClick(notif)}
                      title="Abrir vínculo"
                      className="p-1.5 hover:bg-slate-800 hover:text-white rounded-lg text-slate-400 border border-transparent hover:border-dark-border transition-all transition-colors cursor-pointer group-hover:translate-x-0.5"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </main>
  );
}
