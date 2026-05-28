"use client";

import Link from "next/link";
import {
  Plus, Search, MoreVertical, Building2, Edit2, Trash2,
  ChevronRight, X, ArrowRightLeft, RefreshCw, Download,
  ToggleLeft, ToggleRight, User, Filter, ShoppingCart, Car,
  ChevronLeft, ChevronRight as ChevronRightIcon,
} from "lucide-react";
import { useState, useRef, useEffect } from "react";
import NewClientModal from "@/components/NewClientModal";
import DeletionRequestModal from "@/components/DeletionRequestModal";
import { useAuth } from "@/context/AuthContext";

const statusConfig: Record<string, { bg: string; text: string; border: string }> = {
  Activo:   { bg: "bg-green-500/10",  text: "text-green-400",  border: "border-green-500/20"  },
  Inactivo: { bg: "bg-red-500/10",    text: "text-red-400",    border: "border-red-500/20"    },
};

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
  const eventStr  = eventDate.toLocaleDateString("es-CL", { day: "2-digit", month: "2-digit", year: "numeric" });
  const regStr    = regDate.toLocaleDateString("es-CL",   { day: "2-digit", month: "2-digit", year: "numeric" });
  if (eventStr !== regStr) return `${eventStr} (reg. ${regStr})`;
  return eventStr;
}

function formatCLP(n: number): string {
  return new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 }).format(n);
}

const PAGE_SIZE_OPTIONS = [5, 10, 15, 20, 50];

export default function ClientesPage() {
  const { user } = useAuth();
  const isAdminOrJefatura = user?.role === "Administrador" || user?.role === "Jefatura";
  const canBulkActions = isAdminOrJefatura;

  const [clients,          setClients]          = useState<any[]>([]);
  const [sellers,          setSellers]          = useState<any[]>([]);
  const [filterSellerId,   setFilterSellerId]   = useState<string>("");
  const [isModalOpen,      setIsModalOpen]      = useState(false);
  const [editingClient,    setEditingClient]    = useState<any>(null);
  const [successClient,    setSuccessClient]    = useState<{ name: string; rut: string; isEdit?: boolean } | null>(null);
  const [clientToDelete,   setClientToDelete]   = useState<any>(null);
  const [activeMenu,       setActiveMenu]       = useState<string | null>(null);
  const [search,           setSearch]           = useState("");
  const [filterStatus,     setFilterStatus]     = useState("Todos");
  const [isRefreshing,     setIsRefreshing]     = useState(false);
  const [lastRefresh,      setLastRefresh]      = useState<Date | null>(null);
  const [bulkProcessing,   setBulkProcessing]   = useState(false);
  const [selectedIds,      setSelectedIds]      = useState<Set<string>>(new Set());
  const [bulkDeleteOpen,   setBulkDeleteOpen]   = useState(false);
  const [bulkReassignOpen, setBulkReassignOpen] = useState(false);
  const [bulkReassignPortfolio, setBulkReassignPortfolio] = useState("");
  const [portfolioOptions, setPortfolioOptions] = useState<{ name: string }[]>([]);

  // Paginación
  const [pageSize,    setPageSize]    = useState(10);
  const [currentPage, setCurrentPage] = useState(1);

  const menuRef = useRef<HTMLDivElement>(null);

  // ── Carga de clientes ──────────────────────────────────────────────────────
  const fetchClients = async () => {
    try {
      let url = "/api/clients";
      if (isAdminOrJefatura && filterSellerId) {
        url = `/api/clients?sellerId=${filterSellerId}`;
      } else if (!isAdminOrJefatura && user?.id) {
        url = `/api/clients?ownerId=${user.id}`;
      }
      const res = await fetch(url);
      if (res.ok) setClients(await res.json());
    } catch (e) { console.error("Error al cargar clientes:", e); }
  };

  const refreshClients = async () => {
    setIsRefreshing(true);
    await fetchClients();
    setLastRefresh(new Date());
    setTimeout(() => setIsRefreshing(false), 400);
  };

  useEffect(() => {
    if (user === undefined) return;
    fetchClients().then(() => setLastRefresh(new Date()));
    const interval = setInterval(() => fetchClients().then(() => setLastRefresh(new Date())), 10000);
    return () => clearInterval(interval);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, filterSellerId]);

  useEffect(() => { setCurrentPage(1); }, [search, filterStatus, filterSellerId]);

  // ── Carga vendedores ───────────────────────────────────────────────────────
  useEffect(() => {
    if (!isAdminOrJefatura) return;
    fetch("/api/users").then((r) => r.ok ? r.json() : []).then((data: any[]) => setSellers(data.filter((u) => u.status === "Activo"))).catch(() => {});
  }, [isAdminOrJefatura]);

  // ── Carteras ───────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!canBulkActions) return;
    fetch("/api/portfolios").then((r) => r.ok ? r.json() : []).then((data) => setPortfolioOptions(Array.isArray(data) ? data : [])).catch(() => {});
  }, [canBulkActions]);

  // ── Click fuera ────────────────────────────────────────────────────────────
  useEffect(() => {
    const handler = (e: MouseEvent) => { if (menuRef.current && !menuRef.current.contains(e.target as Node)) setActiveMenu(null); };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  // ── Selección ─────────────────────────────────────────────────────────────
  const toggleSelect   = (id: string) => setSelectedIds((prev) => { const s = new Set(prev); s.has(id) ? s.delete(id) : s.add(id); return s; });
  const clearSelection = () => setSelectedIds(new Set());

  // ── Filtrado + paginación ──────────────────────────────────────────────────
  const filtered = clients.filter((c) => {
    const q = search.toLowerCase();
    const matchSearch = (c.name || "").toLowerCase().includes(q) || (c.rut || "").includes(q) || (c.industry || "").toLowerCase().includes(q) || (c.creator?.name || "").toLowerCase().includes(q);
    const matchStatus = filterStatus === "Todos" || c.status === filterStatus;
    return matchSearch && matchStatus;
  });

  const totalPages  = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage    = Math.min(currentPage, totalPages);
  const paginated   = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const visibleIds   = paginated.map((c) => c.id);
  const allSelected  = visibleIds.length > 0 && visibleIds.every((id) => selectedIds.has(id));
  const someSelected = visibleIds.some((id) => selectedIds.has(id));
  const toggleSelectAll = () => setSelectedIds(allSelected ? new Set() : new Set(visibleIds));

  // ── KPIs ──────────────────────────────────────────────────────────────────
  const totalActive   = clients.filter((c) => c.status === "Activo").length;
  const totalInactive = clients.filter((c) => c.status === "Inactivo").length;
  const totalVehicles = clients.reduce((acc, c) => acc + (c.vehicles || 0), 0);
  const bigCompanies  = clients.filter((c) => c.size === "Gran Empresa").length;

  // ── Acciones ──────────────────────────────────────────────────────────────
  const handleBulkReassign = async () => {
    if (!bulkReassignPortfolio) return;
    setBulkProcessing(true);
    try {
      await Promise.all(Array.from(selectedIds).map((id) =>
        fetch(`/api/clients/${id}/reassign`, { method: "POST", headers: { "Content-Type": "application/json", "x-user-role": user?.role || "" }, body: JSON.stringify({ portfolioName: bulkReassignPortfolio }) })
      ));
      await fetchClients(); clearSelection(); setBulkReassignOpen(false); setBulkReassignPortfolio("");
    } catch { alert("Error reasignando clientes"); } finally { setBulkProcessing(false); }
  };

  const handleBulkStatus = async (status: "Activo" | "Inactivo") => {
    setBulkProcessing(true);
    try {
      await fetch("/api/clients/bulk-status", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids: Array.from(selectedIds), status }) });
      await fetchClients(); clearSelection();
    } catch { alert("Error cambiando estado"); } finally { setBulkProcessing(false); }
  };

  const handleToggleStatus = async (client: any) => {
    const next = client.status === "Activo" ? "Inactivo" : "Activo";
    await fetch("/api/clients/bulk-status", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids: [client.id], status: next }) });
    await fetchClients(); setActiveMenu(null);
  };

  const downloadExcel = (sellerId?: string) => {
    const url = sellerId ? `/api/clients/export?sellerId=${sellerId}` : "/api/clients/export";
    const a = document.createElement("a"); a.href = url; a.click();
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-700">

      {/* ── Encabezado ──────────────────────────────────────────────────── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-3" style={{ color: "var(--heading-text)" }}>
            <Building2 className="text-corporate-blue w-8 h-8" />
            Clientes Corporativos
          </h1>
          <p className="mt-1" style={{ color: "var(--muted-text)" }}>Gestión integral de cartera B2B y flotas corporativas</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button onClick={refreshClients} disabled={isRefreshing} title={lastRefresh ? `Última actualización: ${lastRefresh.toLocaleTimeString("es-CL")}` : "Actualizar lista"} className="px-4 py-2.5 rounded-lg font-medium transition-all flex items-center gap-2 disabled:opacity-60" style={{ background: "var(--card-bg)", color: "var(--heading-text)", border: "1px solid var(--card-border)" }}>
            <RefreshCw className={`w-4 h-4 text-corporate-blue ${isRefreshing ? "animate-spin" : ""}`} />
            Actualizar
          </button>
          {isAdminOrJefatura ? (
            <button onClick={() => downloadExcel(filterSellerId || undefined)} className="px-4 py-2.5 rounded-lg font-medium transition-all flex items-center gap-2" style={{ background: "var(--card-bg)", color: "var(--heading-text)", border: "1px solid var(--card-border)" }}>
              <Download className="w-4 h-4 text-green-400" />
              {filterSellerId ? "Descargar cartera vendedor" : "Descargar cartera completa"}
            </button>
          ) : (
            <button onClick={() => downloadExcel(user?.id)} className="px-4 py-2.5 rounded-lg font-medium transition-all flex items-center gap-2" style={{ background: "var(--card-bg)", color: "var(--heading-text)", border: "1px solid var(--card-border)" }}>
              <Download className="w-4 h-4 text-green-400" />
              Descargar mi cartera
            </button>
          )}
          <button onClick={() => { setEditingClient(null); setIsModalOpen(true); }} className="px-5 py-2.5 bg-corporate-blue hover:bg-corporate-blueDark text-white rounded-lg font-medium shadow-[0_0_15px_rgba(0,77,230,0.4)] transition-all flex items-center gap-2">
            <Plus className="w-5 h-5" />
            Nuevo Cliente
          </button>
        </div>
      </div>

      {/* ── KPIs ─────────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Total Clientes",    value: clients.length,                 sub: "En cartera activa",         color: "text-white"           },
          { label: "Activos",           value: totalActive,                    sub: "Con contacto reciente",     color: "text-green-400"       },
          { label: "Inactivos",         value: totalInactive,                  sub: "Sin actividad +30 días",    color: "text-red-400"         },
          { label: "Vehículos Totales", value: totalVehicles.toLocaleString(), sub: `${bigCompanies} grandes empresas`, color: "text-corporate-blue" },
        ].map((kpi) => (
          <div key={kpi.label} className="rounded-xl p-4" style={{ background: "var(--card-bg)", border: "1px solid var(--card-border)" }}>
            <p className="text-xs font-medium uppercase tracking-wider mb-1" style={{ color: "var(--muted-text)" }}>{kpi.label}</p>
            <p className={`text-2xl font-semibold ${kpi.color}`}>{kpi.value}</p>
            <p className="text-xs mt-0.5" style={{ color: "var(--muted-text)" }}>{kpi.sub}</p>
          </div>
        ))}
      </div>

      {/* ── Tabla ────────────────────────────────────────────────────────── */}
      <div className="backdrop-blur-xl rounded-2xl overflow-hidden" style={{ background: "var(--card-bg)", border: "1px solid var(--card-border)" }}>

        {/* Barra de filtros */}
        <div className="p-4 flex flex-col gap-3" style={{ borderBottom: "1px solid var(--card-border)", background: "var(--table-header-bg)" }}>
          <div className="flex flex-col sm:flex-row gap-3 items-center">
            {/* Buscador */}
            <div className="relative flex-1 min-w-0">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5" style={{ color: "var(--muted-text)" }} />
              <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar por RUT, Razón Social, Industria o Vendedor..." className="w-full rounded-lg pl-10 pr-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all" style={{ background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)" }} />
            </div>

            {/* Filtro vendedor (admin) + botones estado — misma fila */}
            <div className="flex items-center gap-2 flex-wrap shrink-0">
              {isAdminOrJefatura && (
                <div className="flex items-center gap-1.5">
                  <Filter className="w-3.5 h-3.5 shrink-0" style={{ color: "var(--muted-text)" }} />
                  <select
                    value={filterSellerId}
                    onChange={(e) => setFilterSellerId(e.target.value)}
                    className="rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all"
                    style={{ background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)", minWidth: 170 }}
                  >
                    <option value="">Todos los vendedores</option>
                    {sellers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </div>
              )}
              {["Todos", "Activo", "Inactivo"].map((s) => (
                <button key={s} onClick={() => setFilterStatus(s)} className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${filterStatus === s ? "bg-corporate-blue text-white" : "hover:text-white"}`} style={filterStatus !== s ? { color: "var(--muted-text)", border: "1px solid var(--card-border)" } : {}}>
                  {s}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Tabla — layout fijo, celdas compactas, sin scroll horizontal */}
        <div className="w-full overflow-hidden">
          <table className="w-full text-left" style={{ tableLayout: "fixed", borderCollapse: "collapse" }}>
            {/* colgroup: anchos fijos para columnas cortas, auto para las largas */}
            <colgroup>
              {canBulkActions && <col style={{ width: 36 }} />}
              <col style={{ width: "22%" }} />{/* Razón Social */}
              <col style={{ width: "11%" }} />{/* Vendedor */}
              <col style={{ width: "10%" }} />{/* Cartera */}
              <col style={{ width: "9%"  }} />{/* Industria */}
              <col style={{ width: 96    }} />{/* Tramo */}
              <col style={{ width: 64    }} />{/* Flota */}
              <col style={{ width: "14%" }} />{/* Última Adquisición */}
              <col style={{ width: 90    }} />{/* Estado */}
              <col style={{ width: "13%" }} />{/* Último Contacto */}
              <col style={{ width: 44    }} />{/* Acciones */}
            </colgroup>
            <thead>
              <tr className="text-[11px] font-semibold uppercase tracking-wider" style={{ borderBottom: "1px solid var(--card-border)", background: "var(--table-header-bg)", color: "var(--muted-text)" }}>
                {canBulkActions && (
                  <th className="px-2 py-2.5">
                    <input type="checkbox" title="Seleccionar todos" checked={allSelected} ref={(el) => { if (el) el.indeterminate = !allSelected && someSelected; }} onChange={toggleSelectAll} className="w-3.5 h-3.5 cursor-pointer accent-corporate-blue" />
                  </th>
                )}
                <th className="px-3 py-2.5">Razón Social / RUT</th>
                <th className="px-3 py-2.5">Vendedor</th>
                <th className="px-3 py-2.5">Cartera</th>
                <th className="px-3 py-2.5">Industria</th>
                <th className="px-3 py-2.5">Tramo</th>
                <th className="px-3 py-2.5 text-center">Flota</th>
                <th className="px-3 py-2.5">Última Adquisición</th>
                <th className="px-3 py-2.5">Estado</th>
                <th className="px-3 py-2.5">Último Contacto</th>
                <th className="px-3 py-2.5" />
              </tr>
            </thead>
            <tbody style={{ color: "var(--table-text)" }}>
              {paginated.length === 0 ? (
                <tr>
                  <td colSpan={canBulkActions ? 11 : 10} className="px-6 py-12 text-center" style={{ color: "var(--muted-text)" }}>
                    <Search className="w-8 h-8 mx-auto mb-2 opacity-30" />
                    <p className="text-sm font-medium">Sin resultados</p>
                  </td>
                </tr>
              ) : paginated.map((client) => {
                const sc = statusConfig[client.status] ?? statusConfig["Activo"];
                const isSelected = selectedIds.has(client.id);
                const lastAdq = client.lastPurchasedModel
                  ? [client.lastPurchasedModel, client.lastPurchaseDate ? new Date(client.lastPurchaseDate).toLocaleDateString("es-CL") : null].filter(Boolean).join(" · ")
                  : null;
                return (
                  <tr key={client.id} className={`transition-colors ${isSelected ? "bulk-row-selected" : ""}`}
                    style={{ borderBottom: "1px solid var(--card-border)", height: 38 }}
                    onMouseEnter={(e) => { if (!isSelected) e.currentTarget.style.background = "var(--table-row-hover)"; }}
                    onMouseLeave={(e) => { if (!isSelected) e.currentTarget.style.background = "transparent"; }}>

                    {canBulkActions && (
                      <td className="px-2 py-0">
                        <input type="checkbox" title={`Seleccionar ${client.name}`} checked={isSelected} onChange={() => toggleSelect(client.id)} className="w-3.5 h-3.5 cursor-pointer accent-corporate-blue" />
                      </td>
                    )}

                    {/* Razón Social — truncado con tooltip */}
                    <td className="px-3 py-0" style={{ overflow: "hidden" }}>
                      <Link href={`/clientes/${client.id}`} className="block" title={`${client.name}${client.rut ? ` · ${client.rut}` : ""}`}>
                        <p className="text-xs font-semibold truncate transition-colors" style={{ color: "var(--heading-text)" }}
                          onMouseEnter={(e) => { e.currentTarget.style.color = "#ff5c00"; }}
                          onMouseLeave={(e) => { e.currentTarget.style.color = "var(--heading-text)"; }}>
                          {client.name}
                        </p>
                        <p className="text-[10px] truncate" style={{ color: "var(--muted-text)" }}>{client.rut}</p>
                      </Link>
                    </td>

                    {/* Vendedor */}
                    <td className="px-3 py-0" style={{ overflow: "hidden" }}>
                      <span className="flex items-center gap-1 text-[11px] truncate" title={client.creator?.name || "Sin asignar"}>
                        <User className="w-3 h-3 text-slate-400 shrink-0" />
                        <span className="truncate" style={{ color: "var(--heading-text)" }}>{client.creator?.name || <span style={{ color: "var(--muted-text)" }}>—</span>}</span>
                      </span>
                    </td>

                    {/* Cartera */}
                    <td className="px-3 py-0" style={{ overflow: "hidden" }}>
                      <span className="block truncate px-1.5 py-0.5 rounded text-[10px] font-medium bg-blue-500/10 text-blue-400 border border-blue-500/20" title={client.portfolio}>
                        {client.portfolio}
                      </span>
                    </td>

                    {/* Industria */}
                    <td className="px-3 py-0 text-[11px] truncate" style={{ color: "var(--muted-text)", overflow: "hidden" }} title={client.industry}>
                      {client.industry}
                    </td>

                    {/* Tramo */}
                    <td className="px-3 py-0" style={{ overflow: "hidden" }}>
                      <span className="block truncate px-1.5 py-0.5 rounded text-[10px] font-medium whitespace-nowrap" style={{ background: "var(--badge-bg)", color: "var(--badge-text)", border: "1px solid var(--badge-border)" }} title={getTramo(client.vehicles)}>
                        {getTramo(client.vehicles)}
                      </span>
                    </td>

                    {/* Flota */}
                    <td className="px-3 py-0 text-center" style={{ overflow: "hidden" }}>
                      <span className="text-xs font-bold" style={{ color: "var(--heading-text)" }}>{client.vehicles.toLocaleString()}</span>
                      {client.totalPurchasedVehicles > 0 && (
                        <span className="block text-[9px] text-green-400 whitespace-nowrap">+{client.totalPurchasedVehicles}</span>
                      )}
                    </td>

                    {/* Última Adquisición */}
                    <td className="px-3 py-0" style={{ overflow: "hidden" }} title={lastAdq || ""}>
                      {lastAdq ? (
                        <div>
                          <span className="flex items-center gap-0.5 text-[11px] truncate" style={{ color: "var(--heading-text)" }}>
                            <Car className="w-3 h-3 text-corporate-blue shrink-0" />
                            <span className="truncate">{client.lastPurchasedModel}</span>
                          </span>
                          <span className="text-[10px] truncate block" style={{ color: "var(--muted-text)" }}>
                            {client.lastPurchaseDate ? new Date(client.lastPurchaseDate).toLocaleDateString("es-CL") : ""}
                            {client.totalPurchaseAmount > 0 ? ` · ${formatCLP(client.totalPurchaseAmount)}` : ""}
                          </span>
                        </div>
                      ) : (
                        <span className="text-[11px]" style={{ color: "var(--muted-text)" }}>Sin compras</span>
                      )}
                    </td>

                    {/* Estado */}
                    <td className="px-3 py-0" style={{ overflow: "hidden" }}>
                      {canBulkActions ? (
                        <button onClick={() => handleToggleStatus(client)} title={`Cambiar a ${client.status === "Activo" ? "Inactivo" : "Activo"}`}
                          className={`flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium uppercase tracking-wider border transition-opacity hover:opacity-70 ${sc.bg} ${sc.text} ${sc.border}`}>
                          {client.status === "Activo" ? <ToggleRight className="w-3 h-3" /> : <ToggleLeft className="w-3 h-3" />}
                          {client.status}
                        </button>
                      ) : (
                        <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium uppercase tracking-wider border ${sc.bg} ${sc.text} ${sc.border}`}>
                          {client.status}
                        </span>
                      )}
                    </td>

                    {/* Último Contacto */}
                    <td className="px-3 py-0 text-[11px] truncate" style={{ color: "var(--muted-text)", overflow: "hidden" }}
                      title={formatLastContact(client.lastActivityDate, client.lastActivityRegisteredAt)}>
                      {formatLastContact(client.lastActivityDate, client.lastActivityRegisteredAt)}
                    </td>

                    {/* Acciones */}
                    <td className="px-1 py-0 text-right" style={{ overflow: "visible" }}>
                      <div className="relative inline-block" ref={activeMenu === client.id ? menuRef : null}>
                        <button onClick={() => setActiveMenu(activeMenu === client.id ? null : client.id)}
                          className="p-1 rounded transition-all" style={{ color: "var(--muted-text)" }}
                          onMouseEnter={(e) => { e.currentTarget.style.background = "var(--table-row-hover)"; e.currentTarget.style.color = "var(--heading-text)"; }}
                          onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; e.currentTarget.style.color = "var(--muted-text)"; }}>
                          <MoreVertical className="w-4 h-4" />
                        </button>
                        {activeMenu === client.id && (
                          <div className="absolute right-0 mt-1 w-52 rounded-xl shadow-2xl z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-150" style={{ background: "var(--dropdown-bg)", border: "1px solid var(--card-border)" }}>
                            <div className="p-1">
                              <Link href={`/clientes/${client.id}`} className="flex items-center gap-2 px-3 py-2 text-sm rounded-lg transition-colors w-full" style={{ color: "var(--dropdown-text)" }} onMouseEnter={(e) => { e.currentTarget.style.background = "var(--dropdown-hover-bg)"; e.currentTarget.style.color = "#004de6"; }} onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; e.currentTarget.style.color = "var(--dropdown-text)"; }}>
                                <ChevronRight className="w-4 h-4 text-corporate-blue" /> Ver Ficha Completa
                              </Link>
                              <button onClick={() => { setEditingClient(client); setIsModalOpen(true); setActiveMenu(null); }} className="flex items-center gap-2 px-3 py-2 text-sm rounded-lg transition-colors w-full text-left" style={{ color: "var(--dropdown-text)" }} onMouseEnter={(e) => { e.currentTarget.style.background = "var(--dropdown-hover-bg)"; e.currentTarget.style.color = "#ff5c00"; }} onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; e.currentTarget.style.color = "var(--dropdown-text)"; }}>
                                <Edit2 className="w-4 h-4 text-corporate-orange" /> Editar Rápido
                              </button>
                              {canBulkActions && (
                                <button onClick={() => handleToggleStatus(client)} className="flex items-center gap-2 px-3 py-2 text-sm rounded-lg transition-colors w-full text-left" style={{ color: "var(--dropdown-text)" }} onMouseEnter={(e) => { e.currentTarget.style.background = "var(--dropdown-hover-bg)"; }} onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}>
                                  {client.status === "Activo" ? <ToggleLeft className="w-4 h-4 text-red-400" /> : <ToggleRight className="w-4 h-4 text-green-400" />}
                                  Cambiar a {client.status === "Activo" ? "Inactivo" : "Activo"}
                                </button>
                              )}
                              <div style={{ height: "1px", background: "var(--card-border)", margin: "4px 0" }} />
                              <button onClick={() => { setClientToDelete(client); setActiveMenu(null); }} className="flex items-center gap-2 px-3 py-2 text-sm rounded-lg transition-colors w-full text-left text-red-500" onMouseEnter={(e) => { e.currentTarget.style.background = "rgba(239,68,68,0.1)"; }} onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}>
                                <Trash2 className="w-4 h-4" /> Eliminar Cliente
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* ── Pie: paginación + contador ───────────────────────────────── */}
        <div className="px-6 py-3 flex flex-wrap items-center justify-between gap-3 text-sm" style={{ borderTop: "1px solid var(--card-border)", color: "var(--muted-text)" }}>
          {/* Registros por página */}
          <div className="flex items-center gap-2 text-xs">
            <span>Filas:</span>
            <div className="flex items-center gap-1">
              {PAGE_SIZE_OPTIONS.map((n) => (
                <button key={n} onClick={() => { setPageSize(n); setCurrentPage(1); }} className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${pageSize === n ? "bg-corporate-blue text-white" : "hover:text-white"}`} style={pageSize !== n ? { border: "1px solid var(--card-border)", color: "var(--muted-text)" } : {}}>
                  {n}
                </button>
              ))}
            </div>
          </div>

          {/* Navegación */}
          <div className="flex items-center gap-3 text-xs">
            <span>
              {filtered.length === 0 ? "Sin resultados" : `${(safePage - 1) * pageSize + 1}–${Math.min(safePage * pageSize, filtered.length)} de ${filtered.length} clientes`}
              {filterSellerId ? ` · ${sellers.find(s => s.id === filterSellerId)?.name || ""}` : ""}
            </span>
            {search && <button onClick={() => setSearch("")} className="flex items-center gap-1 hover:text-white transition-colors"><X className="w-3 h-3" /> Limpiar</button>}
            <div className="flex items-center gap-1">
              <button onClick={() => setCurrentPage((p) => Math.max(1, p - 1))} disabled={safePage === 1} className="p-1 rounded transition-colors disabled:opacity-30" style={{ color: "var(--muted-text)" }} onMouseEnter={(e) => { if (safePage > 1) e.currentTarget.style.color = "var(--heading-text)"; }} onMouseLeave={(e) => { e.currentTarget.style.color = "var(--muted-text)"; }}>
                <ChevronLeft className="w-4 h-4" />
              </button>
              {Array.from({ length: totalPages }, (_, i) => i + 1)
                .filter((p) => p === 1 || p === totalPages || Math.abs(p - safePage) <= 1)
                .reduce<(number | "…")[]>((acc, p, i, arr) => {
                  if (i > 0 && (arr[i - 1] as number) < p - 1) acc.push("…");
                  acc.push(p);
                  return acc;
                }, [])
                .map((p, i) =>
                  p === "…" ? (
                    <span key={`dots-${i}`} className="px-1 text-xs" style={{ color: "var(--muted-text)" }}>…</span>
                  ) : (
                    <button key={p} onClick={() => setCurrentPage(p as number)} className={`w-7 h-7 rounded-md text-xs font-medium transition-colors ${safePage === p ? "bg-corporate-blue text-white" : "hover:text-white"}`} style={safePage !== p ? { color: "var(--muted-text)", border: "1px solid var(--card-border)" } : {}}>
                      {p}
                    </button>
                  )
                )}
              <button onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))} disabled={safePage === totalPages} className="p-1 rounded transition-colors disabled:opacity-30" style={{ color: "var(--muted-text)" }} onMouseEnter={(e) => { if (safePage < totalPages) e.currentTarget.style.color = "var(--heading-text)"; }} onMouseLeave={(e) => { e.currentTarget.style.color = "var(--muted-text)"; }}>
                <ChevronRightIcon className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ── Modales ──────────────────────────────────────────────────────── */}
      <NewClientModal
        isOpen={isModalOpen}
        onClose={() => { setIsModalOpen(false); setEditingClient(null); }}
        initialData={editingClient}
        currentUserId={user?.id}
        currentUserRole={user?.role}
        onSave={async (clientData) => {
          try {
            const url    = editingClient ? `/api/clients/${editingClient.id}` : "/api/clients";
            const method = editingClient ? "PATCH" : "POST";
            const payload = method === "POST" && user?.id ? { ...clientData, userId: user.id } : clientData;
            const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
            if (res.ok) {
              await fetchClients(); setIsModalOpen(false);
              setSuccessClient({ name: clientData.name, rut: clientData.rut, isEdit: !!editingClient });
              setEditingClient(null);
            } else {
              const err = await res.json();
              alert(err.error || "Error al guardar el cliente");
            }
          } catch (e) { console.error("Error al guardar cliente:", e); }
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

      {/* ── Barra acciones bulk ──────────────────────────────────────────── */}
      {canBulkActions && selectedIds.size > 0 && (
        <div className="bulk-action-bar fixed bottom-6 left-1/2 -translate-x-1/2 z-[90] rounded-2xl px-5 py-3 flex items-center gap-4 animate-in slide-in-from-bottom-4 duration-200 flex-wrap">
          <span className="text-sm font-semibold" style={{ color: "var(--heading-text)" }}>{selectedIds.size} {selectedIds.size === 1 ? "cliente seleccionado" : "clientes seleccionados"}</span>
          <div className="h-6 w-px" style={{ background: "var(--card-border)" }} />
          <button type="button" onClick={() => handleBulkStatus("Activo")} disabled={bulkProcessing} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all disabled:opacity-50" style={{ background: "rgba(34,197,94,0.1)", color: "#4ade80", border: "1px solid rgba(34,197,94,0.2)" }}>
            <ToggleRight className="w-3.5 h-3.5" /> Marcar Activos
          </button>
          <button type="button" onClick={() => handleBulkStatus("Inactivo")} disabled={bulkProcessing} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all disabled:opacity-50" style={{ background: "rgba(239,68,68,0.1)", color: "#f87171", border: "1px solid rgba(239,68,68,0.2)" }}>
            <ToggleLeft className="w-3.5 h-3.5" /> Marcar Inactivos
          </button>
          <button type="button" onClick={() => setBulkReassignOpen(true)} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all" style={{ background: "var(--badge-bg)", color: "var(--heading-text)", border: "1px solid var(--card-border)" }}>
            <ArrowRightLeft className="w-3.5 h-3.5 text-corporate-blue" /> Reasignar cartera
          </button>
          <button type="button" onClick={() => setBulkDeleteOpen(true)} className="btn-danger">
            <Trash2 className="w-3.5 h-3.5" /> Eliminar
          </button>
          <button type="button" onClick={clearSelection} className="text-xs transition-colors ml-2" style={{ color: "var(--muted-text)" }}>Cancelar</button>
        </div>
      )}

      <DeletionRequestModal isOpen={bulkDeleteOpen} onClose={() => setBulkDeleteOpen(false)} targetType="Client" targetIds={Array.from(selectedIds)} targetLabel={`${selectedIds.size} ${selectedIds.size === 1 ? "cliente" : "clientes"} seleccionado${selectedIds.size === 1 ? "" : "s"}`} onSuccess={() => { setBulkDeleteOpen(false); clearSelection(); fetchClients(); }} />

      {bulkReassignOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="rounded-2xl p-6 max-w-md w-full shadow-2xl animate-in zoom-in-95 duration-200" style={{ background: "var(--dropdown-bg)", border: "1px solid var(--card-border)" }}>
            <h3 className="text-xl font-semibold mb-2 flex items-center gap-2" style={{ color: "var(--heading-text)" }}>
              <ArrowRightLeft className="w-6 h-6 text-corporate-blue" />
              Reasignar {selectedIds.size} {selectedIds.size === 1 ? "cliente" : "clientes"}
            </h3>
            <p className="mt-3 mb-4" style={{ color: "var(--muted-text)" }}>Selecciona la nueva cartera.</p>
            <select title="Nueva cartera" value={bulkReassignPortfolio} onChange={(e) => setBulkReassignPortfolio(e.target.value)} className="w-full rounded-lg px-4 py-2.5 mb-6 focus:outline-none focus:ring-2 focus:ring-corporate-blue" style={{ background: "var(--input-bg)", color: "var(--input-text)", border: "1px solid var(--input-border)" }}>
              <option value="">Selecciona una cartera...</option>
              {portfolioOptions.map((p) => <option key={p.name} value={p.name}>{p.name}</option>)}
            </select>
            <div className="flex justify-end gap-3">
              <button onClick={() => { setBulkReassignOpen(false); setBulkReassignPortfolio(""); }} className="px-4 py-2 text-sm transition-colors" style={{ color: "var(--muted-text)" }}>Cancelar</button>
              <button onClick={handleBulkReassign} disabled={bulkProcessing || !bulkReassignPortfolio} className="px-5 py-2 text-sm font-medium text-white bg-corporate-blue hover:bg-corporate-blueDark rounded-lg transition-all disabled:opacity-50">
                {bulkProcessing ? "Reasignando..." : "Reasignar"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
