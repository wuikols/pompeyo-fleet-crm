"use client";

import Link from "next/link";
import {
  Plus, Search, MoreVertical, Building2, Edit2, Trash2,
  ChevronRight, X, ArrowRightLeft, RefreshCw, Download,
  User, Filter, Car,
  ChevronLeft, ChevronRight as ChevronRightIcon,
  ChevronDown, CalendarDays, Phone, Mail, MessageSquare,
  Clock, Send, Loader2, Calendar, MapPin, Briefcase,
} from "lucide-react";
import { useState, useRef, useEffect } from "react";
import NewClientModal from "@/components/NewClientModal";
import DeletionRequestModal from "@/components/DeletionRequestModal";
import PortfolioTransferModal from "@/components/PortfolioTransferModal";
import BulkAgreementModal from "@/components/BulkAgreementModal";
import { useAuth } from "@/context/AuthContext";
import { usePermissions } from "@/context/PermissionsContext";

// ── Helpers ──────────────────────────────────────────────────────────────────

function getTramo(vehicles: number): string {
  if (vehicles >= 99) return "Tramo 3 — Grandes Cuentas";
  if (vehicles >= 6)  return "Tramo 2";
  if (vehicles >= 1)  return "Tramo 1";
  return "Sin especificar";
}

function formatLastContact(lastActivityDate: string | null, lastActivityRegisteredAt: string | null): string {
  if (!lastActivityDate) return "Sin interacciones";
  const eventDate = new Date(lastActivityDate);
  const regDate   = new Date(lastActivityRegisteredAt || lastActivityDate);
  const eventDateStr = eventDate.toLocaleDateString("es-CL", { day: "2-digit", month: "2-digit", year: "numeric" });
  const regDateStr   = regDate.toLocaleDateString("es-CL",   { day: "2-digit", month: "2-digit", year: "numeric" });
  const eventTimeStr = eventDate.toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" });
  const eventFull    = `${eventDateStr} ${eventTimeStr}`;
  // Si el evento ocurrió un día distinto al que se registró, lo indicamos.
  if (eventDateStr !== regDateStr) return `${eventFull} (reg. ${regDateStr})`;
  return eventFull;
}

function formatCLP(n: number): string {
  return new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 }).format(n);
}

/** Normaliza un string: elimina tildes/diacríticos y deja solo A-Z.
 *  Á→A, É→E, Í→I, Ó→O, Ú→U, Ü→U, Ñ→N, etc.
 */
function normalizeToken(s: string): string {
  return s
    .normalize("NFD")              // descompone Á → A + combining accent
    .replace(/[̀-ͯ]/g, "") // elimina los combining marks (tildes)
    .replace(/[^A-Z]/g, "");       // deja solo letras A-Z
}

/** Genera código de 7 letras: 1 nombre + 4 primer apellido + 2 segundo apellido
 *  Ej: "Maykol Ardiles Ávalos" → M + ARDI + AV = "MARDIAV"
 */
function getUserCode(fullName: string): string {
  if (!fullName) return "-------";
  const parts     = fullName.trim().toUpperCase().split(/\s+/).map(normalizeToken);
  const nombre    = (parts[0] || "").slice(0, 1).padEnd(1, "X");
  const apellido1 = (parts[1] || "").slice(0, 4).padEnd(4, "X");
  const apellido2 = (parts[2] || "").slice(0, 2).padEnd(2, "X");
  return nombre + apellido1 + apellido2;
}

const PAGE_SIZE_OPTIONS = [5, 10, 15, 20, 50];
const ACTIVITY_TYPES   = ["Llamada", "Reunión", "WhatsApp", "Correo", "Visita", "Nota"];

const ACTIVITY_ICONS: Record<string, React.ReactNode> = {
  Llamada:  <Phone className="w-3 h-3" />,
  Reunión:  <Calendar className="w-3 h-3" />,
  WhatsApp: <MessageSquare className="w-3 h-3" />,
  Correo:   <Mail className="w-3 h-3" />,
  Visita:   <MapPin className="w-3 h-3" />,
  Nota:     <MoreVertical className="w-3 h-3" />,
};

// ── StatusToggle ──────────────────────────────────────────────────────────────
function StatusToggle({ active, onChange, disabled }: { active: boolean; onChange: () => void; disabled?: boolean }) {
  return (
    <button
      onClick={(e) => { e.stopPropagation(); onChange(); }}
      disabled={disabled}
      title={active ? "Activo — clic para desactivar" : "Inactivo — clic para activar"}
      className="relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-offset-1 disabled:opacity-50 disabled:cursor-not-allowed"
      style={{
        backgroundColor: active ? "#16a34a" : "#ef4444",
      }}
    >
      <span
        className="pointer-events-none inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-md ring-0 transition-transform duration-200"
        style={{ transform: active ? "translateX(18px)" : "translateX(2px)" }}
      />
    </button>
  );
}

// ── RowPanel — panel expandible de fila ───────────────────────────────────────
function RowPanel({ client, onClose, currentUserId, onRegistered }: { client: any; onClose: () => void; currentUserId?: string; onRegistered?: (activity: any) => void }) {
  const [activities, setActivities]   = useState<any[]>([]);
  const [loading,    setLoading]      = useState(true);
  const [actType,    setActType]      = useState("Llamada");
  const [actDesc,    setActDesc]      = useState("");
  const [actDate,    setActDate]      = useState(() => new Date().toISOString().slice(0, 10));
  const [saving,     setSaving]       = useState(false);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/activities?clientId=${client.id}`)
      .then(r => r.ok ? r.json() : [])
      .then(data => setActivities(Array.isArray(data) ? data.slice(0, 8) : []))
      .finally(() => setLoading(false));
  }, [client.id]);

  const handleSave = async () => {
    if (!actDesc.trim()) return;
    setSaving(true);
    try {
      const res = await fetch("/api/activities", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId: client.id,
          userId:   currentUserId,
          type:     actType,
          description: actDesc.trim(),
          // Fecha elegida + hora actual, interpretada en horario local (datetime sin "Z"),
          // así se guarda la hora real y se evita el desfase de zona horaria.
          date:     new Date(`${actDate}T${new Date().toTimeString().slice(0, 5)}`).toISOString(),
        }),
      });
      if (res.ok) {
        const newAct = await res.json();
        setActivities(prev => [newAct, ...prev].slice(0, 8));
        setActDesc("");
        // Actualiza la columna "Último Contacto" de la fila al instante (sin esperar el refresco)
        onRegistered?.(newAct);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <tr>
      <td colSpan={99} className="p-0" style={{ borderBottom: "2px solid var(--card-border)", borderLeft: "3px solid #ff5c00" }}>
        <div className="animate-in slide-in-from-top-1 duration-200 px-6 py-5 grid grid-cols-1 md:grid-cols-3 gap-6"
          style={{ background: "rgba(255,92,0,0.05)" }}>

          {/* Columna 1: datos cuenta */}
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider mb-3" style={{ color: "var(--muted-text)" }}>Datos de la cuenta</p>
            <div className="space-y-2 text-sm">
              {[
                ["RUT",         client.rut || "—"],
                ["Industria",   client.industry],
                ["Región",      client.region || "—"],
                ["Cartera",     client.portfolio],
                ["Vendedor",    client.creator?.name || "Sin asignar"],
                ["Flota",       `${client.vehicles} vehículos`],
                ["Tramo",       getTramo(client.vehicles)],
              ].map(([k, v]) => (
                <div key={k} className="flex gap-2">
                  <span className="font-medium w-20 shrink-0 text-xs" style={{ color: "var(--muted-text)" }}>{k}</span>
                  <span className="truncate text-xs" style={{ color: "var(--heading-text)" }}>{v}</span>
                </div>
              ))}
            </div>
            <Link href={`/clientes/${client.id}`}
              className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-corporate-blue hover:underline">
              <ChevronRight className="w-3.5 h-3.5" /> Ver ficha completa
            </Link>
          </div>

          {/* Columna 2: registrar gestión */}
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider mb-3" style={{ color: "var(--muted-text)" }}>Registrar gestión</p>
            <div className="space-y-2">
              {/* Tipo */}
              <div className="flex gap-1.5 flex-wrap">
                {ACTIVITY_TYPES.map(t => (
                  <button key={t} onClick={() => setActType(t)}
                    className="flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium transition-all"
                    style={{
                      background: actType === t ? "#004de6" : "var(--card-bg)",
                      color:      actType === t ? "#fff"    : "var(--muted-text)",
                      border:     "1px solid var(--card-border)",
                    }}>
                    {ACTIVITY_ICONS[t]} {t}
                  </button>
                ))}
              </div>
              {/* Fecha */}
              <input type="date" value={actDate} onChange={e => setActDate(e.target.value)}
                className="w-full text-xs px-3 py-1.5 rounded-lg focus:outline-none focus:ring-2 focus:ring-corporate-blue"
                style={{ background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)" }} />
              {/* Descripción */}
              <textarea
                value={actDesc}
                onChange={e => setActDesc(e.target.value)}
                onKeyDown={e => { if (e.key === "Enter" && e.ctrlKey) handleSave(); }}
                placeholder="Descripción de la gestión... (Ctrl+Enter para guardar)"
                rows={3}
                className="w-full text-xs px-3 py-2 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-corporate-blue"
                style={{ background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)" }}
              />
              <button onClick={handleSave} disabled={saving || !actDesc.trim()}
                className="w-full flex items-center justify-center gap-1.5 text-xs font-semibold py-2 rounded-lg bg-corporate-blue hover:bg-corporate-blueDark text-white transition-all disabled:opacity-40">
                {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                {saving ? "Guardando..." : "Registrar gestión"}
              </button>
            </div>
          </div>

          {/* Columna 3: historial reciente */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--muted-text)" }}>Últimas interacciones</p>
              {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" style={{ color: "var(--muted-text)" }} />}
            </div>
            {!loading && activities.length === 0 ? (
              <p className="text-xs" style={{ color: "var(--muted-text)" }}>Sin interacciones registradas.</p>
            ) : (
              <div className="space-y-2">
                {activities.map((a: any) => (
                  <div key={a.id} className="flex gap-2 p-2 rounded-lg text-xs" style={{ background: "var(--card-bg)", border: "1px solid var(--card-border)" }}>
                    <span className="mt-0.5 shrink-0" style={{ color: "var(--muted-text)" }}>{ACTIVITY_ICONS[a.type] || <Clock className="w-3 h-3" />}</span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 mb-0.5">
                        <span className="font-medium" style={{ color: "var(--heading-text)" }}>{a.type}</span>
                        <span style={{ color: "var(--muted-text)" }}>·</span>
                        <span style={{ color: "var(--muted-text)" }}>{new Date(a.date).toLocaleDateString("es-CL")}</span>
                      </div>
                      <p className="truncate" style={{ color: "var(--muted-text)" }}>{a.description}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </td>
    </tr>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────
export default function ClientesPage() {
  const { user } = useAuth();
  const { can } = usePermissions();
  const isAdminOrJefatura = user?.role === "Administrador" || user?.role === "Jefatura";
  const canBulkActions    = isAdminOrJefatura;
  // La atribución "Reasignar Carteras" otorga acceso a reasignar aunque el usuario
  // no tenga rol de jefatura (p.ej. un Vendedor a cargo de una subcartera).
  const canReassign       = isAdminOrJefatura || !!user?.canReassignPortfolios;
  const canSelectRows     = canBulkActions || canReassign;

  const [clients,          setClients]          = useState<any[]>([]);
  const [sellers,          setSellers]          = useState<any[]>([]);
  // null = aún no inicializado (esperando rol del usuario); "" = admin eligió "Todos"
  const [filterSellerId,   setFilterSellerId]   = useState<string | null>(null);
  const [isModalOpen,      setIsModalOpen]      = useState(false);
  const [editingClient,    setEditingClient]    = useState<any>(null);
  const [successClient,    setSuccessClient]    = useState<{ name: string; rut: string; isEdit?: boolean } | null>(null);
  const [clientToDelete,   setClientToDelete]   = useState<any>(null);
  const [activeMenu,       setActiveMenu]       = useState<string | null>(null);
  const [menuOpenUp,       setMenuOpenUp]       = useState(false);
  const [search,           setSearch]           = useState("");
  const [filterStatus,       setFilterStatus]       = useState("Todos");
  const [filterDateFrom,     setFilterDateFrom]     = useState("");
  const [filterDateTo,       setFilterDateTo]       = useState("");
  const [dateFilterTarget,   setDateFilterTarget]   = useState<"createdAt" | "lastActivityDate">("createdAt");
  const [filterSinInteraccion, setFilterSinInteraccion] = useState(false);
  const [isRefreshing,     setIsRefreshing]     = useState(false);
  const [lastRefresh,      setLastRefresh]      = useState<Date | null>(null);
  const [bulkProcessing,   setBulkProcessing]   = useState(false);
  const [selectedIds,      setSelectedIds]      = useState<Set<string>>(new Set());
  const [bulkDeleteOpen,   setBulkDeleteOpen]   = useState(false);
  const [bulkReassignOpen, setBulkReassignOpen] = useState(false);
  const [bulkAgreementOpen, setBulkAgreementOpen] = useState(false);
  const [reassignClientId, setReassignClientId] = useState<string | null>(null);
  const [expandedRow,      setExpandedRow]      = useState<string | null>(null);
  const [togglingId,       setTogglingId]       = useState<string | null>(null);

  const [pageSize,    setPageSize]    = useState(10);
  const [currentPage, setCurrentPage] = useState(1);

  const menuRef = useRef<HTMLDivElement>(null);
  // Inicializar filtro la primera vez que carga el usuario (evita race condition)
  const autoFilterSet = useRef(false);
  useEffect(() => {
    if (!user?.id || autoFilterSet.current) return;
    autoFilterSet.current = true;
    // Jefatura/Admin verán "Todos los vendedores" por defecto (value=""). Vendedores normales siempre filtrados por API.
    setFilterSellerId("");
  }, [user]);

  // ── Fetch ─────────────────────────────────────────────────────────────────
  const fetchClients = async () => {
    // Esperar a que el filtro esté inicializado (null = aún no sabemos el rol)
    if (filterSellerId === null) return;
    try {
      let url = "/api/clients";
      if (isAdminOrJefatura && filterSellerId) url = `/api/clients?ownerId=${filterSellerId}`;
      else if (!isAdminOrJefatura && user?.id)  url = `/api/clients?ownerId=${user.id}`;
      const res = await fetch(url);
      if (res.ok) setClients(await res.json());
    } catch (e) { console.error(e); }
  };

  const refreshClients = async () => {
    setIsRefreshing(true);
    await fetchClients();
    setLastRefresh(new Date());
    setTimeout(() => setIsRefreshing(false), 400);
  };

  useEffect(() => {
    if (user === undefined) return;
    if (filterSellerId === null) return; // esperar inicialización
    fetchClients().then(() => setLastRefresh(new Date()));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, filterSellerId]);

  useEffect(() => { setCurrentPage(1); }, [search, filterStatus, filterSellerId, filterSinInteraccion]);
  useEffect(() => { setExpandedRow(null); }, [currentPage]);

  useEffect(() => {
    if (!isAdminOrJefatura) return;
    fetch("/api/users").then(r => r.ok ? r.json() : []).then((d: any[]) => setSellers(d.filter(u => u.status === "Activo"))).catch(() => {});
  }, [isAdminOrJefatura]);

  // canBulkActions portfolios subscription removed (deprecated)

  useEffect(() => {
    const handler = (e: MouseEvent) => { if (menuRef.current && !menuRef.current.contains(e.target as Node)) setActiveMenu(null); };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  // ── Selección ─────────────────────────────────────────────────────────────
  const toggleSelect   = (id: string) => setSelectedIds(prev => { const s = new Set(prev); s.has(id) ? s.delete(id) : s.add(id); return s; });
  const clearSelection = () => setSelectedIds(new Set());

  // ── Filtrado + paginación ──────────────────────────────────────────────────
  // Normaliza texto: sin tildes, minúsculas, sin puntos/guiones (para RUT)
  const norm = (s: string) => (s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  const normRut = (s: string) => norm(s).replace(/[.\-\s]/g, "");

  const filtered = clients.filter(c => {
    // Búsqueda normalizada: RUT con/sin puntos y guiones, nombre, contactos, teléfono, etc.
    if (search.trim()) {
      const q    = norm(search);
      const qRut = normRut(search);
      const contacts: any[] = c.contacts || [];
      const legalReps: any[] = c.legalRepresentatives || [];
      const matchName     = norm(c.name).includes(q);
      const matchRut      = normRut(c.rut).includes(qRut) || normRut(c.rut).includes(q);
      const matchIndustry = norm(c.industry).includes(q);
      const matchSeller   = norm(c.creator?.name).includes(q);
      const matchPortfolio = norm(c.portfolio).includes(q);
      const matchRegion   = norm(c.region).includes(q);
      const matchedContact  = contacts.find(ct =>
        norm(ct.name).includes(q) ||
        norm(ct.email).includes(q) ||
        (ct.phone || "").replace(/[\s\-+()]/g, "").includes(search.replace(/[\s\-+()]/g, "")) ||
        norm(ct.role).includes(q)
      );
      const matchedRep = legalReps.find(r => normRut(r.rut).includes(qRut) || norm(r.name).includes(q));
      
      c._matchedRep = matchedRep;
      c._matchedContact = matchedContact;

      if (!matchName && !matchRut && !matchIndustry && !matchSeller && !matchPortfolio && !matchRegion && !matchedContact && !matchedRep) return false;
    } else {
      c._matchedRep = undefined;
      c._matchedContact = undefined;
    }
    // Filtro estado
    if (filterStatus !== "Todos" && c.status !== filterStatus) return false;
    // Filtro fecha (creación o interacción)
    if (dateFilterTarget === "createdAt") {
      if (filterDateFrom && c.createdAt && c.createdAt.slice(0, 10) < filterDateFrom) return false;
      if (filterDateTo   && c.createdAt && c.createdAt.slice(0, 10) > filterDateTo)   return false;
    } else {
      if (filterDateFrom && (!c.lastActivityDate || c.lastActivityDate.slice(0, 10) < filterDateFrom)) return false;
      if (filterDateTo   && (!c.lastActivityDate || c.lastActivityDate.slice(0, 10) > filterDateTo))   return false;
    }
    // Filtro "Sin interacción": sin actividad o última interacción hace más de 30 días
    if (filterSinInteraccion) {
      if (c.lastActivityDate) {
        const daysSince = (Date.now() - new Date(c.lastActivityDate).getTime()) / (1000 * 60 * 60 * 24);
        if (daysSince <= 30) return false;
      }
    }
    return true;
  });

  const totalPages  = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage    = Math.min(currentPage, totalPages);
  const paginated   = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const visibleIds   = paginated.map(c => c.id);
  const allSelected  = visibleIds.length > 0 && visibleIds.every(id => selectedIds.has(id));
  const someSelected = visibleIds.some(id => selectedIds.has(id));
  const toggleSelectAll = () => setSelectedIds(allSelected ? new Set() : new Set(visibleIds));

  // ── KPIs ──────────────────────────────────────────────────────────────────
  const totalActive   = clients.filter(c => c.status === "Activo").length;
  const totalInactive = clients.filter(c => c.status === "Inactivo").length;
  const totalVehicles = clients.reduce((acc, c) => acc + (c.vehicles || 0), 0);
  const bigCompanies  = clients.filter(c => c.size === "Gran Empresa").length;

  // ── Acciones ──────────────────────────────────────────────────────────────
  // handleBulkReassign removed (handled by PortfolioTransferModal)

  const handleBulkStatus = async (status: "Activo" | "Inactivo") => {
    setBulkProcessing(true);
    try {
      await fetch("/api/clients/bulk-status", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids: Array.from(selectedIds), status }) });
      await fetchClients(); clearSelection();
    } catch { alert("Error cambiando estado"); } finally { setBulkProcessing(false); }
  };

  const handleToggleStatus = async (client: any) => {
    setTogglingId(client.id);
    const next = client.status === "Activo" ? "Inactivo" : "Activo";
    try {
      await fetch("/api/clients/bulk-status", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids: [client.id], status: next }) });
      // Optimistic update
      setClients(prev => prev.map(c => c.id === client.id ? { ...c, status: next } : c));
    } finally {
      setTogglingId(null);
      setActiveMenu(null);
    }
  };

  const downloadExcel = (sellerId?: string) => {
    const url = sellerId ? `/api/clients/export?sellerId=${sellerId}` : "/api/clients/export";
    const a = document.createElement("a"); a.href = url; a.click();
  };

  const handleRowClick = (clientId: string) => {
    setExpandedRow(prev => prev === clientId ? null : clientId);
    setActiveMenu(null);
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-700">

      {/* ── Encabezado ──────────────────────────────────────────────────────── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-3" style={{ color: "var(--heading-text)" }}>
            <Building2 className="text-corporate-blue w-8 h-8" />
            Clientes Corporativos
          </h1>
          <p className="mt-1" style={{ color: "var(--muted-text)" }}>Gestión integral de cartera B2B y flotas corporativas</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button onClick={refreshClients} disabled={isRefreshing} title={lastRefresh ? `Actualizado: ${lastRefresh.toLocaleTimeString("es-CL")}` : "Actualizar"} className="px-4 py-2.5 rounded-lg font-medium transition-all flex items-center gap-2 disabled:opacity-60" style={{ background: "var(--card-bg)", color: "var(--heading-text)", border: "1px solid var(--card-border)" }}>
            <RefreshCw className={`w-4 h-4 text-corporate-blue ${isRefreshing ? "animate-spin" : ""}`} />
            Actualizar
          </button>
          {can("clientes", "export") && (
            isAdminOrJefatura ? (
              <button onClick={() => downloadExcel(filterSellerId || undefined)} className="px-4 py-2.5 rounded-lg font-medium transition-all flex items-center gap-2" style={{ background: "var(--card-bg)", color: "var(--heading-text)", border: "1px solid var(--card-border)" }}>
                <Download className="w-4 h-4 text-green-400" />
                {filterSellerId ? "Descargar cartera vendedor" : "Descargar cartera completa"}
              </button>
            ) : (
              <button onClick={() => downloadExcel(user?.id)} className="px-4 py-2.5 rounded-lg font-medium transition-all flex items-center gap-2" style={{ background: "var(--card-bg)", color: "var(--heading-text)", border: "1px solid var(--card-border)" }}>
                <Download className="w-4 h-4 text-green-400" />
                Descargar mi cartera
              </button>
            )
          )}
          {can("clientes", "create") && (
            <button onClick={() => { setEditingClient(null); setIsModalOpen(true); }} className="px-5 py-2.5 bg-corporate-blue hover:bg-corporate-blueDark text-white rounded-lg font-medium shadow-[0_0_15px_rgba(0,77,230,0.4)] transition-all flex items-center gap-2">
              <Plus className="w-5 h-5" />
              Nuevo Cliente
            </button>
          )}
        </div>
      </div>

      {/* ── KPIs ─────────────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Total Clientes",    value: clients.length,                 sub: "En cartera activa",              color: "text-white"           },
          { label: "Activos",           value: totalActive,                    sub: "Con contacto reciente",          color: "text-green-400"       },
          { label: "Inactivos",         value: totalInactive,                  sub: "Sin actividad +30 días",         color: "text-red-400"         },
          { label: "Vehículos Totales", value: totalVehicles.toLocaleString(), sub: `${bigCompanies} grandes empresas`, color: "text-corporate-blue" },
        ].map(kpi => (
          <div key={kpi.label} className="rounded-xl p-4" style={{ background: "var(--card-bg)", border: "1px solid var(--card-border)" }}>
            <p className="text-xs font-medium uppercase tracking-wider mb-1" style={{ color: "var(--muted-text)" }}>{kpi.label}</p>
            <p className={`text-2xl font-semibold ${kpi.color}`}>{kpi.value}</p>
            <p className="text-xs mt-0.5" style={{ color: "var(--muted-text)" }}>{kpi.sub}</p>
          </div>
        ))}
      </div>

      {/* ── Tabla ────────────────────────────────────────────────────────────── */}
      <div className="backdrop-blur-xl rounded-2xl overflow-hidden" style={{ background: "var(--card-bg)", border: "1px solid var(--card-border)" }}>

        {/* Barra de filtros */}
        <div className="p-4 flex flex-col gap-3" style={{ borderBottom: "1px solid var(--card-border)", background: "var(--table-header-bg)" }}>
          {/* Fila 1: buscador + vendedor + estado */}
          <div className="flex flex-col sm:flex-row gap-3 items-center">
            <div className="relative flex-1 min-w-0">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5" style={{ color: "var(--muted-text)" }} />
              <input type="text" value={search} onChange={e => setSearch(e.target.value)}
                placeholder="Buscar por RUT (con o sin puntos), empresa, contacto, teléfono, industria..."
                className="w-full rounded-lg pl-10 pr-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all"
                style={{ background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)" }} />
            </div>
            <div className="flex items-center gap-2 flex-wrap shrink-0">
              {/* Filtro de fecha (creación o interacción) */}
              <div className="flex items-center gap-1.5 flex-wrap">
                <select
                  value={dateFilterTarget}
                  onChange={e => { setDateFilterTarget(e.target.value as any); setCurrentPage(1); }}
                  className="rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all cursor-pointer font-medium"
                  style={{ background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)" }}
                >
                  <option value="createdAt">Creación Cliente</option>
                  <option value="lastActivityDate">Último Contacto</option>
                </select>
                <label className="text-xs font-semibold" style={{ color: "var(--muted-text)" }}>Desde</label>
                <input type="date" value={filterDateFrom} onChange={e => { setFilterDateFrom(e.target.value); setCurrentPage(1); }}
                  className="rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-corporate-blue cursor-pointer"
                  style={{ background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)" }} />
                <label className="text-xs font-semibold" style={{ color: "var(--muted-text)" }}>Hasta</label>
                <input type="date" value={filterDateTo} onChange={e => { setFilterDateTo(e.target.value); setCurrentPage(1); }}
                  className="rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-corporate-blue cursor-pointer"
                  style={{ background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)" }} />
                {(filterDateFrom || filterDateTo) && (
                  <button onClick={() => { setFilterDateFrom(""); setFilterDateTo(""); }}
                    className="flex items-center gap-1 text-xs px-2 py-1 rounded-lg cursor-pointer"
                    style={{ background: "rgba(239,68,68,0.08)", color: "#f87171", border: "1px solid rgba(239,68,68,0.2)" }}>
                    <X className="w-3.5 h-3.5" /> Limpiar
                  </button>
                )}
              </div>
              {isAdminOrJefatura && (
                <div className="flex items-center gap-1.5">
                  <Filter className="w-3.5 h-3.5 shrink-0" style={{ color: "var(--muted-text)" }} />
                  <select value={filterSellerId ?? ""} onChange={e => setFilterSellerId(e.target.value)} className="rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all" style={{ background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)", minWidth: 170 }}>
                    <option value="">Todos los vendedores</option>
                    {sellers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </div>
              )}
              {["Todos", "Activo", "Inactivo"].map(s => (
                <button key={s} onClick={() => setFilterStatus(s)} className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${filterStatus === s ? "bg-corporate-blue text-white" : "hover:text-white"}`} style={filterStatus !== s ? { color: "var(--muted-text)", border: "1px solid var(--card-border)" } : {}}>
                  {s}
                </button>
              ))}
              <button
                onClick={() => { setFilterSinInteraccion(v => !v); setCurrentPage(1); }}
                className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-1.5 ${filterSinInteraccion ? "bg-amber-500/20 text-amber-300 border border-amber-500/40" : "hover:text-white"}`}
                style={!filterSinInteraccion ? { color: "var(--muted-text)", border: "1px solid var(--card-border)" } : {}}
              >
                <Clock className="w-3.5 h-3.5" /> Sin interacción
              </button>
            </div>
          </div>
        </div>

        {/* Hint: clic en fila */}
        <div className="px-4 py-1.5 text-xs flex items-center gap-1.5" style={{ borderBottom: "1px solid var(--card-border)", color: "var(--muted-text)", background: "var(--table-header-bg)" }}>
          <ChevronDown className="w-3 h-3" />
          Haz clic en cualquier fila para ver gestiones rápidas y el historial de interacciones.
        </div>

        {/* Tabla */}
        <div className="w-full overflow-x-auto">
          <table className="w-full text-left" style={{ tableLayout: "fixed", borderCollapse: "collapse", minWidth: 1200 }}>
            {/* Todos los anchos en % → siempre suman 100% → sin hueco blanco */}
            <colgroup>
              {canSelectRows && <col style={{ width: "3%" }} />}
              <col style={{ width: "21%" }} />{/* Razón Social */}
              <col style={{ width: "7%"  }} />{/* Vendedor ID */}
              <col style={{ width: "10%" }} />{/* Canal de Ingreso */}
              <col style={{ width: "9%"  }} />{/* Industria */}
              <col style={{ width: "8%"  }} />{/* Tramo */}
              <col style={{ width: "5%"  }} />{/* Flota */}
              <col style={{ width: "13%" }} />{/* Última Adquisición */}
              <col style={{ width: "5%"  }} />{/* Estado switch */}
              <col style={{ width: "13%" }} />{/* Último Contacto */}
              <col style={{ width: "9%"  }} />{/* Acciones */}
            </colgroup>
            <thead style={{ background: "var(--table-header-bg)" }}>
              <tr className="text-xs font-semibold uppercase tracking-wider" style={{ borderBottom: "1px solid var(--card-border)", color: "var(--muted-text)" }}>
                {canSelectRows && (
                  <th className="px-3 py-3" style={{ background: "var(--table-header-bg)" }}>
                    <input type="checkbox" title="Seleccionar todos" checked={allSelected} ref={el => { if (el) el.indeterminate = !allSelected && someSelected; }} onChange={toggleSelectAll} className="w-3.5 h-3.5 cursor-pointer accent-corporate-blue" />
                  </th>
                )}
                <th className="px-4 py-3" style={{ background: "var(--table-header-bg)" }}>Razón Social / RUT</th>
                <th className="px-4 py-3" style={{ background: "var(--table-header-bg)" }}>ID</th>
                <th className="px-4 py-3" style={{ background: "var(--table-header-bg)" }}>Canal de Ingreso</th>
                <th className="px-4 py-3" style={{ background: "var(--table-header-bg)" }}>Industria</th>
                <th className="px-4 py-3" style={{ background: "var(--table-header-bg)" }}>Tramo</th>
                <th className="px-4 py-3 text-center" style={{ background: "var(--table-header-bg)" }}>Flota</th>
                <th className="px-4 py-3" style={{ background: "var(--table-header-bg)" }}>Última Adquisición</th>
                <th className="px-4 py-3 text-center" style={{ background: "var(--table-header-bg)" }}>Est.</th>
                <th className="px-4 py-3" style={{ background: "var(--table-header-bg)" }}>Último Contacto</th>
                <th className="px-2 py-3" style={{ background: "var(--table-header-bg)" }} />
              </tr>
            </thead>
            <tbody style={{ color: "var(--table-text)" }}>
              {paginated.length === 0 ? (
                <tr>
                  <td colSpan={canSelectRows ? 11 : 10} className="px-6 py-12 text-center" style={{ color: "var(--muted-text)" }}>
                    <Search className="w-8 h-8 mx-auto mb-2 opacity-30" />
                    <p className="text-sm font-medium">Sin resultados</p>
                  </td>
                </tr>
              ) : paginated.flatMap(client => {
                const isSelected  = selectedIds.has(client.id);
                const isExpanded  = expandedRow === client.id;
                const lastAdq     = client.lastPurchasedModel
                  ? [client.lastPurchasedModel, client.lastPurchaseDate ? new Date(client.lastPurchaseDate).toLocaleDateString("es-CL") : null].filter(Boolean).join(" · ")
                  : null;
                const userCode    = getUserCode(client.creator?.name || "");
                const sellerName  = client.creator?.name || "Sin asignar";

                const row = (
                  <tr key={client.id}
                    className={`transition-colors cursor-pointer ${isSelected ? "bulk-row-selected" : ""}`}
                    style={{
                      borderBottom: isExpanded ? "none" : "1px solid var(--card-border)",
                      borderLeft: isExpanded ? "3px solid #ff5c00" : "3px solid transparent",
                      background: isExpanded ? "rgba(255,92,0,0.09)" : undefined,
                    }}
                    onMouseEnter={e => { if (!isSelected && !isExpanded) e.currentTarget.style.background = "var(--table-row-hover)"; }}
                    onMouseLeave={e => { if (!isSelected && !isExpanded) e.currentTarget.style.background = ""; }}
                    onClick={() => handleRowClick(client.id)}
                  >
                    {canSelectRows && (
                      <td className="px-3 py-4" onClick={e => e.stopPropagation()}>
                        <input type="checkbox" title={`Seleccionar ${client.name}`} checked={isSelected} onChange={() => toggleSelect(client.id)} className="w-3.5 h-3.5 cursor-pointer accent-corporate-blue" />
                      </td>
                    )}

                    {/* Razón Social — clic directo al perfil, stopPropagation */}
                    <td className="px-4 py-4" style={{ overflow: "hidden" }} onClick={e => e.stopPropagation()}>
                      <Link href={`/clientes/${client.id}`} className="block"
                        title={`Ver ficha de ${client.name}`}
                        onMouseEnter={e => { (e.currentTarget.querySelector(".client-name") as HTMLElement)?.style && ((e.currentTarget.querySelector(".client-name") as HTMLElement).style.color = "#ff5c00"); }}
                        onMouseLeave={e => { (e.currentTarget.querySelector(".client-name") as HTMLElement)?.style && ((e.currentTarget.querySelector(".client-name") as HTMLElement).style.color = "var(--heading-text)"); }}
                      >
                        <p className="client-name text-sm font-semibold truncate transition-colors" style={{ color: "var(--heading-text)" }}>
                          {client.name}
                        </p>
                        <p className="text-xs truncate" style={{ color: "var(--muted-text)" }}>{client.rut}</p>
                      </Link>
                    </td>

                    {/* Vendedor — código 7 letras + tooltip */}
                    <td className="px-4 py-4 text-center" style={{ overflow: "hidden" }}>
                      <span
                        className="inline-block font-mono text-xs font-bold tracking-wider px-1.5 py-0.5 rounded cursor-default"
                        style={{ background: "var(--badge-bg)", color: "var(--heading-text)", border: "1px solid var(--card-border)", letterSpacing: "0.08em" }}
                        title={sellerName}
                      >
                        {client.creator ? userCode : "—"}
                      </span>
                    </td>

                    {/* Cartera */}
                    <td className="px-4 py-4" style={{ overflow: "hidden" }}>
                      <span className="block truncate px-2 py-0.5 rounded text-xs font-medium bg-blue-500/10 text-blue-400 border border-blue-500/20" title={client.portfolio}>
                        {client.portfolio}
                      </span>
                    </td>

                    {/* Industria */}
                    <td className="px-4 py-4 text-sm truncate" style={{ color: "var(--muted-text)", overflow: "hidden" }} title={client.industry}>
                      {client.industry}
                    </td>

                    {/* Tramo */}
                    <td className="px-4 py-4" style={{ overflow: "hidden" }}>
                      <span className="block truncate px-2 py-0.5 rounded text-xs font-medium whitespace-nowrap" style={{ background: "var(--badge-bg)", color: "var(--badge-text)", border: "1px solid var(--badge-border)" }} title={getTramo(client.vehicles)}>
                        {getTramo(client.vehicles)}
                      </span>
                    </td>

                    {/* Flota */}
                    <td className="px-4 py-4 text-center" style={{ overflow: "hidden" }}>
                      <span className="text-sm font-bold" style={{ color: "var(--heading-text)" }}>{client.vehicles.toLocaleString()}</span>
                      {client.totalPurchasedVehicles > 0 && (
                        <span className="block text-xs text-green-400 whitespace-nowrap">+{client.totalPurchasedVehicles}</span>
                      )}
                    </td>

                    {/* Última Adquisición */}
                    <td className="px-4 py-4" style={{ overflow: "hidden" }} title={lastAdq || ""}>
                      {lastAdq ? (
                        <div>
                          <span className="flex items-center gap-1 text-sm truncate" style={{ color: "var(--heading-text)" }}>
                            <Car className="w-3.5 h-3.5 text-corporate-blue shrink-0" />
                            <span className="truncate">{client.lastPurchasedModel}</span>
                          </span>
                          <span className="text-xs truncate block" style={{ color: "var(--muted-text)" }}>
                            {client.lastPurchaseDate ? new Date(client.lastPurchaseDate).toLocaleDateString("es-CL") : ""}
                            {client.totalPurchaseAmount > 0 ? ` · ${formatCLP(client.totalPurchaseAmount)}` : ""}
                          </span>
                        </div>
                      ) : (
                        <span className="text-sm" style={{ color: "var(--muted-text)" }}>Sin compras</span>
                      )}
                    </td>

                    {/* Estado — Switch sin texto */}
                    <td className="px-4 py-4 text-center" style={{ overflow: "hidden" }} onClick={e => e.stopPropagation()}>
                      <StatusToggle
                        active={client.status === "Activo"}
                        onChange={() => handleToggleStatus(client)}
                        disabled={togglingId === client.id || (!canBulkActions)}
                      />
                    </td>

                    {/* Último Contacto */}
                    <td className="px-4 py-4 text-sm truncate" style={{ color: "var(--muted-text)", overflow: "hidden" }}
                      title={formatLastContact(client.lastActivityDate, client.lastActivityRegisteredAt)}>
                      {formatLastContact(client.lastActivityDate, client.lastActivityRegisteredAt)}
                    </td>

                    {/* Acciones */}
                    <td className="px-2 py-4 text-right" style={{ overflow: "visible", background: "transparent" }} onClick={e => e.stopPropagation()}>
                      <div className="flex items-center justify-end gap-1">
                        {/* Botón expandir/ocultar — más notorio */}
                        <button
                          onClick={e => { e.stopPropagation(); handleRowClick(client.id); }}
                          title={isExpanded ? "Ocultar panel" : "Ver gestiones y actividad"}
                          className="flex items-center gap-0.5 px-1.5 py-1 rounded-lg transition-all"
                          style={{
                            background: isExpanded ? "rgba(255,92,0,0.12)" : "transparent",
                            border: isExpanded ? "1px solid rgba(255,92,0,0.3)" : "1px solid transparent",
                            color: isExpanded ? "#ff5c00" : "var(--muted-text)",
                          }}
                          onMouseEnter={e => { if (!isExpanded) { e.currentTarget.style.background = "var(--table-row-hover)"; e.currentTarget.style.color = "var(--heading-text)"; e.currentTarget.style.border = "1px solid var(--card-border)"; } }}
                          onMouseLeave={e => { if (!isExpanded) { e.currentTarget.style.background = "transparent"; e.currentTarget.style.color = "var(--muted-text)"; e.currentTarget.style.border = "1px solid transparent"; } }}
                        >
                          {isExpanded && <span className="text-[10px] font-semibold whitespace-nowrap">Ocultar</span>}
                          <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${isExpanded ? "rotate-180" : ""}`} />
                        </button>
                        <div className="relative inline-block" ref={activeMenu === client.id ? menuRef : null}>
                          <button onClick={e => { e.stopPropagation(); if (activeMenu === client.id) { setActiveMenu(null); } else { const spaceBelow = window.innerHeight - e.currentTarget.getBoundingClientRect().bottom; setMenuOpenUp(spaceBelow < 180); setActiveMenu(client.id); } }}
                            className="p-1 rounded transition-all" style={{ color: "var(--muted-text)" }}
                            onMouseEnter={e => { e.currentTarget.style.background = "var(--table-row-hover)"; e.currentTarget.style.color = "var(--heading-text)"; }}
                            onMouseLeave={e => { e.currentTarget.style.background = "transparent"; e.currentTarget.style.color = "var(--muted-text)"; }}>
                            <MoreVertical className="w-4 h-4" />
                          </button>
                          {activeMenu === client.id && (
                            <div className={`absolute right-0 w-52 rounded-xl shadow-2xl z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-150 ${menuOpenUp ? "bottom-full mb-1" : "top-full mt-1"}`} style={{ background: "var(--dropdown-bg)", border: "1px solid var(--card-border)" }}>
                              <div className="p-1">
                                <Link href={`/clientes/${client.id}`} className="flex items-center gap-2 px-3 py-2 text-sm rounded-lg transition-colors w-full" style={{ color: "var(--dropdown-text)" }} onMouseEnter={e => { e.currentTarget.style.background = "var(--dropdown-hover-bg)"; e.currentTarget.style.color = "#004de6"; }} onMouseLeave={e => { e.currentTarget.style.background = "transparent"; e.currentTarget.style.color = "var(--dropdown-text)"; }}>
                                  <ChevronRight className="w-4 h-4 text-corporate-blue" /> Ver Ficha Completa
                                </Link>
                                <button onClick={async () => {
                                  try {
                                    const res = await fetch(`/api/clients/${client.id}`);
                                    if (res.ok) {
                                      const fullClient = await res.json();
                                      setEditingClient(fullClient);
                                    } else {
                                      setEditingClient(client);
                                    }
                                  } catch (e) {
                                    console.error("Error al obtener datos completos del cliente:", e);
                                    setEditingClient(client);
                                  }
                                  setIsModalOpen(true);
                                  setActiveMenu(null);
                                }} className="flex items-center gap-2 px-3 py-2 text-sm rounded-lg transition-colors w-full text-left" style={{ color: "var(--dropdown-text)" }} onMouseEnter={e => { e.currentTarget.style.background = "var(--dropdown-hover-bg)"; e.currentTarget.style.color = "#ff5c00"; }} onMouseLeave={e => { e.currentTarget.style.background = "transparent"; e.currentTarget.style.color = "var(--dropdown-text)"; }}>
                                  <Edit2 className="w-4 h-4 text-corporate-orange" /> Editar Rápido
                                </button>
                                {canReassign && (
                                  <button onClick={() => { setReassignClientId(client.id); setActiveMenu(null); }} className="flex items-center gap-2 px-3 py-2 text-sm rounded-lg transition-colors w-full text-left" style={{ color: "var(--dropdown-text)" }} onMouseEnter={e => { e.currentTarget.style.background = "var(--dropdown-hover-bg)"; }} onMouseLeave={e => { e.currentTarget.style.background = "transparent"; }}>
                                    <ArrowRightLeft className="w-4 h-4 text-corporate-blue" /> Reasignar Ejecutivo
                                  </button>
                                )}
                                <div style={{ height: "1px", background: "var(--card-border)", margin: "4px 0" }} />
                                <button onClick={() => { setClientToDelete(client); setActiveMenu(null); }} className="flex items-center gap-2 px-3 py-2 text-sm rounded-lg transition-colors w-full text-left text-red-500" onMouseEnter={e => { e.currentTarget.style.background = "rgba(239,68,68,0.1)"; }} onMouseLeave={e => { e.currentTarget.style.background = "transparent"; }}>
                                  <Trash2 className="w-4 h-4" /> Eliminar Cliente
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                  </tr>
                );

                const repRow = client._matchedRep ? (
                  <tr key={`${client.id}-rep`} style={{ background: "var(--table-header-bg)" }}>
                    <td colSpan={canSelectRows ? 11 : 10} className="px-6 py-2.5 text-sm" style={{ borderBottom: "1px solid var(--card-border)" }}>
                      <div className="flex items-center gap-2 pl-6">
                        <span className="text-slate-500 font-mono">└─</span>
                        <User className="w-3.5 h-3.5 text-corporate-blue" />
                        <span className="font-semibold" style={{ color: "var(--heading-text)" }}>Representante Legal:</span>
                        <span style={{ color: "var(--heading-text)" }}>{client._matchedRep.name}</span>
                        <span className="text-slate-500">-</span>
                        <span className="text-slate-400 font-mono text-xs">{client._matchedRep.rut}</span>
                      </div>
                    </td>
                  </tr>
                ) : null;

                const contactRow = client._matchedContact ? (
                  <tr key={`${client.id}-contact`} style={{ background: "var(--table-header-bg)" }}>
                    <td colSpan={canSelectRows ? 11 : 10} className="px-6 py-2.5 text-sm" style={{ borderBottom: "1px solid var(--card-border)" }}>
                      <div className="flex items-center gap-2 pl-6">
                        <span className="text-slate-500 font-mono">└─</span>
                        <User className="w-3.5 h-3.5 text-corporate-orange" />
                        <span className="font-semibold" style={{ color: "var(--heading-text)" }}>Contacto:</span>
                        <span style={{ color: "var(--heading-text)" }}>{client._matchedContact.name}</span>
                        <span className="text-slate-500">-</span>
                        <span className="text-slate-400 text-xs">{[client._matchedContact.role, client._matchedContact.email, client._matchedContact.phone].filter(Boolean).join(" · ")}</span>
                      </div>
                    </td>
                  </tr>
                ) : null;

                const panel = isExpanded ? (
                  <RowPanel
                    key={`panel-${client.id}`}
                    client={client}
                    onClose={() => setExpandedRow(null)}
                    currentUserId={user?.id}
                    onRegistered={(act) => setClients(prev => prev.map(c => c.id === client.id ? {
                      ...c,
                      lastActivityDate: act.date ?? c.lastActivityDate,
                      lastActivityRegisteredAt: act.createdAt ?? c.lastActivityRegisteredAt,
                      lastActivityType: act.type ?? c.lastActivityType,
                      lastActivityDescription: act.description ?? c.lastActivityDescription,
                    } : c))}
                  />
                ) : null;

                const returnRows = [row];
                if (repRow) returnRows.push(repRow);
                if (contactRow) returnRows.push(contactRow);
                if (panel) returnRows.push(panel);
                return returnRows;
              })}
            </tbody>
          </table>
        </div>

        {/* Pie: paginación */}
        <div className="px-6 py-3 flex flex-wrap items-center justify-between gap-3 text-sm" style={{ borderTop: "1px solid var(--card-border)", color: "var(--muted-text)" }}>
          <div className="flex items-center gap-2 text-xs">
            <span>Filas:</span>
            <div className="flex items-center gap-1">
              {PAGE_SIZE_OPTIONS.map(n => (
                <button key={n} onClick={() => { setPageSize(n); setCurrentPage(1); }} className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${pageSize === n ? "bg-corporate-blue text-white" : "hover:text-white"}`} style={pageSize !== n ? { border: "1px solid var(--card-border)", color: "var(--muted-text)" } : {}}>
                  {n}
                </button>
              ))}
            </div>
          </div>
          <div className="flex items-center gap-3 text-xs">
            <span>
              {filtered.length === 0 ? "Sin resultados" : `${(safePage - 1) * pageSize + 1}–${Math.min(safePage * pageSize, filtered.length)} de ${filtered.length} clientes`}
              {filterSellerId ? ` · ${sellers.find(s => s.id === filterSellerId)?.name || ""}` : ""}
            </span>
            {search && <button onClick={() => setSearch("")} className="flex items-center gap-1 hover:text-white transition-colors"><X className="w-3 h-3" /> Limpiar</button>}
            <div className="flex items-center gap-1">
              <button onClick={() => setCurrentPage(p => Math.max(1, p - 1))} disabled={safePage === 1} className="p-1 rounded transition-colors disabled:opacity-30" style={{ color: "var(--muted-text)" }}>
                <ChevronLeft className="w-4 h-4" />
              </button>
              {Array.from({ length: totalPages }, (_, i) => i + 1)
                .filter(p => p === 1 || p === totalPages || Math.abs(p - safePage) <= 1)
                .reduce<(number | "…")[]>((acc, p, i, arr) => { if (i > 0 && (arr[i - 1] as number) < p - 1) acc.push("…"); acc.push(p); return acc; }, [])
                .map((p, i) =>
                  p === "…" ? <span key={`d-${i}`} className="px-1 text-xs" style={{ color: "var(--muted-text)" }}>…</span>
                  : <button key={p} onClick={() => setCurrentPage(p as number)} className={`w-7 h-7 rounded-md text-xs font-medium transition-colors ${safePage === p ? "bg-corporate-blue text-white" : "hover:text-white"}`} style={safePage !== p ? { color: "var(--muted-text)", border: "1px solid var(--card-border)" } : {}}>{p}</button>
                )}
              <button onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))} disabled={safePage === totalPages} className="p-1 rounded transition-colors disabled:opacity-30" style={{ color: "var(--muted-text)" }}>
                <ChevronRightIcon className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ── Modales ──────────────────────────────────────────────────────────── */}
      <NewClientModal
        isOpen={isModalOpen}
        onClose={() => { setIsModalOpen(false); setEditingClient(null); }}
        initialData={editingClient}
        currentUserId={user?.id}
        currentUserRole={user?.role}
        onSave={async clientData => {
          try {
            const url    = editingClient ? `/api/clients/${editingClient.id}` : "/api/clients";
            const method = editingClient ? "PATCH" : "POST";
            const payload = method === "POST" && user?.id ? { ...clientData, userId: user.id } : clientData;
            const res = await fetch(url, {
              method,
              headers: {
                "Content-Type": "application/json",
                ...(user?.id && { "x-user-id": user.id }),
              },
              body: JSON.stringify(payload)
            });
            if (res.status === 202) {
              await fetchClients();
              setIsModalOpen(false);
              const data = await res.json().catch(() => ({}));
              alert(`Solicitud enviada a jefatura. Los cambios se aplicarán cuando sean aprobados.\n\n${data.message || ""}`);
              setEditingClient(null);
            } else if (res.ok) {
              await fetchClients();
              setIsModalOpen(false);
              setSuccessClient({ name: clientData.name, rut: clientData.rut, isEdit: !!editingClient });
              setEditingClient(null);
            } else {
              const err = await res.json().catch(() => ({}));
              const detail = err.details?.length ? `\n\nDetalles:\n${err.details.join("\n")}` : "";
              alert((err.error || "Error al guardar el cliente") + detail);
            }
          } catch (e) { console.error(e); }
        }}
      />

      {successClient && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4" style={{ background: "rgba(0,0,0,0.85)" }}>
          <div className="rounded-2xl p-8 max-w-sm w-full text-center shadow-2xl animate-in zoom-in-95 duration-200" style={{ background: "var(--card-bg)", border: "1px solid var(--card-border)" }}>
            <div className="w-16 h-16 rounded-full bg-green-500/15 flex items-center justify-center mx-auto mb-4">
              <svg className="w-8 h-8 text-green-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
            </div>
            <h3 className="text-lg font-bold mb-1" style={{ color: "var(--card-text)" }}>{successClient.isEdit ? "¡Datos actualizados exitosamente!" : "¡Empresa guardada exitosamente!"}</h3>
            <p className="text-sm mb-1" style={{ color: "var(--muted-text)" }}>{successClient.name}</p>
            <p className="text-xs mb-6" style={{ color: "var(--muted-text)" }}>RUT: {successClient.rut}</p>
            <button onClick={() => setSuccessClient(null)} className="px-6 py-2.5 rounded-xl bg-corporate-blue hover:bg-corporate-blueDark text-white text-sm font-semibold transition-all cursor-pointer">Aceptar</button>
          </div>
        </div>
      )}

      <DeletionRequestModal isOpen={!!clientToDelete} onClose={() => setClientToDelete(null)} targetType="Client" targetIds={clientToDelete ? [clientToDelete.id] : []} targetLabel={clientToDelete ? `Cliente: ${clientToDelete.name}` : ""} onSuccess={() => { setClientToDelete(null); fetchClients(); }} />

      {/* Barra acciones bulk */}
      {(canBulkActions || canReassign) && selectedIds.size > 0 && (
        <div className="bulk-action-bar fixed bottom-6 left-1/2 -translate-x-1/2 z-[90] rounded-2xl px-4 py-3 flex items-center flex-nowrap gap-2 animate-in slide-in-from-bottom-4 duration-200 w-max max-w-[95vw] overflow-x-auto">
          <span className="text-sm font-semibold whitespace-nowrap" style={{ color: "var(--heading-text)" }}>{selectedIds.size} {selectedIds.size === 1 ? "cliente" : "clientes"}</span>
          <div className="h-6 w-px shrink-0" style={{ background: "var(--card-border)" }} />
          {canBulkActions && (
            <>
              <button type="button" onClick={() => handleBulkStatus("Activo")} disabled={bulkProcessing} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all disabled:opacity-50 whitespace-nowrap" style={{ background: "rgba(34,197,94,0.1)", color: "#4ade80", border: "1px solid rgba(34,197,94,0.2)" }}>
                Marcar Activos
              </button>
              <button type="button" onClick={() => handleBulkStatus("Inactivo")} disabled={bulkProcessing} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all disabled:opacity-50 whitespace-nowrap" style={{ background: "rgba(239,68,68,0.1)", color: "#f87171", border: "1px solid rgba(239,68,68,0.2)" }}>
                Marcar Inactivos
              </button>
            </>
          )}
          {canReassign && (
            <button type="button" onClick={() => setBulkReassignOpen(true)} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all whitespace-nowrap" style={{ background: "var(--badge-bg)", color: "var(--heading-text)", border: "1px solid var(--card-border)" }}>
              <ArrowRightLeft className="w-3.5 h-3.5 text-corporate-blue" /> Reasignar
            </button>
          )}
          {canBulkActions && (
            <>
              <button type="button" onClick={() => setBulkAgreementOpen(true)} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all whitespace-nowrap" style={{ background: "var(--badge-bg)", color: "var(--heading-text)", border: "1px solid var(--card-border)" }}>
                <Briefcase className="w-3.5 h-3.5 text-corporate-blue" /> Origen
              </button>
              <button type="button" onClick={() => setBulkDeleteOpen(true)} className="btn-danger whitespace-nowrap">
                <Trash2 className="w-3.5 h-3.5" /> Eliminar
              </button>
            </>
          )}
          <button type="button" onClick={clearSelection} className="px-3 py-1.5 text-xs font-medium rounded-lg border border-dark-border bg-transparent text-slate-500 hover:bg-slate-800/10 hover:text-slate-700 transition-colors cursor-pointer whitespace-nowrap ml-1">
            Cancelar
          </button>
        </div>
      )}

      <DeletionRequestModal isOpen={bulkDeleteOpen} onClose={() => setBulkDeleteOpen(false)} targetType="Client" targetIds={Array.from(selectedIds)} targetLabel={`${selectedIds.size} ${selectedIds.size === 1 ? "cliente" : "clientes"} seleccionado${selectedIds.size === 1 ? "" : "s"}`} onSuccess={() => { setBulkDeleteOpen(false); clearSelection(); fetchClients(); }} />

      <PortfolioTransferModal
        isOpen={bulkReassignOpen}
        onClose={() => setBulkReassignOpen(false)}
        clientIds={Array.from(selectedIds)}
        onSuccess={() => {
          setBulkReassignOpen(false);
          clearSelection();
          fetchClients();
        }}
      />

      <PortfolioTransferModal
        isOpen={!!reassignClientId}
        onClose={() => setReassignClientId(null)}
        clientIds={reassignClientId ? [reassignClientId] : []}
        onSuccess={() => {
          setReassignClientId(null);
          fetchClients();
        }}
      />

      <BulkAgreementModal
        isOpen={bulkAgreementOpen}
        onClose={() => setBulkAgreementOpen(false)}
        clientIds={Array.from(selectedIds)}
        onSuccess={() => {
          setBulkAgreementOpen(false);
          clearSelection();
          fetchClients();
        }}
      />
    </div>
  );
}
