"use client";

import Link from "next/link";
import { Plus, Search, MoreVertical, Building2, Edit2, Trash2, ChevronRight, X, AlertTriangle, ArrowRightLeft, RefreshCw } from "lucide-react";
import { useState, useRef, useEffect } from "react";
import NewClientModal from "@/components/NewClientModal";
import DeletionRequestModal from "@/components/DeletionRequestModal";
import { useAuth } from "@/context/AuthContext";

const statusConfig: Record<string, { bg: string; text: string; border: string }> = {
  Activo: { bg: "bg-green-500/10", text: "text-green-400", border: "border-green-500/20" },
  Inactivo: { bg: "bg-red-500/10", text: "text-red-400", border: "border-red-500/20" },
};

function getTramo(vehicles: number): string {
  if (vehicles >= 99) return "Tramo 3 — Grandes Cuentas";
  if (vehicles >= 6) return "Tramo 2";
  if (vehicles >= 1) return "Tramo 1";
  return "Sin especificar";
}

export default function ClientesPage() {
  const { user } = useAuth();
  const [clients, setClients] = useState<any[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingClient, setEditingClient] = useState<any>(null);
  const [successClient, setSuccessClient] = useState<{ name: string; rut: string; isEdit?: boolean } | null>(null);
  const [clientToDelete, setClientToDelete] = useState<any>(null);
  const [activeMenu, setActiveMenu] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("Todos");
  const menuRef = useRef<HTMLDivElement>(null);

  // Bulk operations — solo Jefatura y Administrador pueden usarlas
  const canBulkActions = user?.role === "Administrador" || user?.role === "Jefatura";
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [bulkReassignOpen, setBulkReassignOpen] = useState(false);
  const [bulkReassignPortfolio, setBulkReassignPortfolio] = useState("");
  const [bulkProcessing, setBulkProcessing] = useState(false);
  const [portfolioOptions, setPortfolioOptions] = useState<{ name: string }[]>([]);

  const fetchClients = async () => {
    try {
      const isAdminOrJefatura = user?.role === "Administrador" || user?.role === "Jefatura";
      const url = isAdminOrJefatura || !user ? "/api/clients" : `/api/clients?ownerId=${user.id}`;
      const response = await fetch(url);
      if (response.ok) {
        const data = await response.json();
        setClients(data);
      }
    } catch (error) {
      console.error("Error al cargar clientes:", error);
    }
  };

  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastRefresh, setLastRefresh] = useState<Date | null>(null);

  const refreshClients = async () => {
    setIsRefreshing(true);
    await fetchClients();
    setLastRefresh(new Date());
    setTimeout(() => setIsRefreshing(false), 400);
  };

  useEffect(() => {
    if (user === undefined) return;
    fetchClients().then(() => setLastRefresh(new Date()));
    // Polling cada 10s para sincronizar altas/cambios entre vendedores
    const interval = setInterval(() => {
      fetchClients().then(() => setLastRefresh(new Date()));
    }, 10000);
    return () => clearInterval(interval);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  // Cargar carteras disponibles para reasignación bulk
  useEffect(() => {
    if (!canBulkActions) return;
    fetch("/api/portfolios")
      .then((r) => r.ok ? r.json() : [])
      .then((data) => setPortfolioOptions(Array.isArray(data) ? data : []))
      .catch(() => {});
  }, [canBulkActions]);

  // Bulk: handlers
  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };
  const clearSelection = () => setSelectedIds(new Set());

  const handleBulkReassign = async () => {
    if (!bulkReassignPortfolio) return;
    setBulkProcessing(true);
    try {
      const ids = Array.from(selectedIds);
      await Promise.all(
        ids.map((id) =>
          fetch(`/api/clients/${id}/reassign`, {
            method: "POST",
            headers: { "Content-Type": "application/json", "x-user-role": user?.role || "" },
            body: JSON.stringify({ portfolioName: bulkReassignPortfolio }),
          })
        )
      );
      await fetchClients();
      clearSelection();
      setBulkReassignOpen(false);
      setBulkReassignPortfolio("");
    } catch {
      alert("Error reasignando clientes");
    } finally {
      setBulkProcessing(false);
    }
  };

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setActiveMenu(null);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const filtered = clients.filter((c) => {
    const q = search.toLowerCase();
    const matchSearch =
      (c.name || "").toLowerCase().includes(q) ||
      (c.rut || "").includes(q) ||
      (c.industry || "").toLowerCase().includes(q);
    const matchStatus = filterStatus === "Todos" || c.status === filterStatus;
    return matchSearch && matchStatus;
  });

  const visibleIds = filtered.map((c) => c.id);
  const allSelected = visibleIds.length > 0 && visibleIds.every((id) => selectedIds.has(id));
  const someSelected = visibleIds.some((id) => selectedIds.has(id));
  const toggleSelectAll = () => setSelectedIds(allSelected ? new Set() : new Set(visibleIds));

  const totalActive = clients.filter((c) => c.status === "Activo").length;
  const totalInactive = clients.filter((c) => c.status === "Inactivo").length;
  const totalVehicles = clients.reduce((acc, c) => acc + (c.vehicles || 0), 0);
  const bigCompanies = clients.filter((c) => c.size === "Gran Empresa").length;

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-3" style={{ color: "var(--heading-text)" }}>
            <Building2 className="text-corporate-blue w-8 h-8" />
            Clientes Professional
          </h1>
          <p className="mt-1" style={{ color: "var(--muted-text)" }}>Gestión integral de cartera B2B y flotas corporativas</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={refreshClients}
            disabled={isRefreshing}
            title={lastRefresh ? `Última actualización: ${lastRefresh.toLocaleTimeString("es-CL")}` : "Actualizar lista"}
            className="px-4 py-2.5 rounded-lg font-medium transition-all flex items-center gap-2 disabled:opacity-60"
            style={{ background: "var(--card-bg)", color: "var(--heading-text)", border: "1px solid var(--card-border)" }}
          >
            <RefreshCw className={`w-4 h-4 text-corporate-blue ${isRefreshing ? "animate-spin" : ""}`} />
            Actualizar
          </button>
          <button
            onClick={() => { setEditingClient(null); setIsModalOpen(true); }}
            className="px-5 py-2.5 bg-corporate-blue hover:bg-corporate-blueDark text-white rounded-lg font-medium shadow-[0_0_15px_rgba(0,77,230,0.4)] transition-all flex items-center gap-2"
          >
            <Plus className="w-5 h-5" />
            Nuevo Cliente Empresa
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Total Clientes", value: clients.length, sub: "En cartera activa", color: "text-white" },
          { label: "Activos", value: totalActive, sub: "Con contacto reciente", color: "text-green-400" },
          { label: "Inactivos", value: totalInactive, sub: "Sin actividad +30 días", color: "text-red-400" },
          { label: "Vehículos Totales", value: totalVehicles.toLocaleString(), sub: `${bigCompanies} grandes empresas`, color: "text-corporate-blue" },
        ].map((kpi) => (
          <div key={kpi.label} className="rounded-xl p-4" style={{ background: "var(--card-bg)", border: "1px solid var(--card-border)" }}>
            <p className="text-xs font-medium uppercase tracking-wider mb-1" style={{ color: "var(--muted-text)" }}>{kpi.label}</p>
            <p className={`text-2xl font-semibold ${kpi.color}`}>{kpi.value}</p>
            <p className="text-xs mt-0.5" style={{ color: "var(--muted-text)" }}>{kpi.sub}</p>
          </div>
        ))}
      </div>

      <div className="backdrop-blur-xl rounded-2xl overflow-hidden" style={{ background: "var(--card-bg)", border: "1px solid var(--card-border)" }}>
        <div className="p-4 flex flex-col sm:flex-row gap-3 justify-between items-center" style={{ borderBottom: "1px solid var(--card-border)", background: "var(--table-header-bg)" }}>
          <div className="relative w-full sm:w-[380px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5" style={{ color: "var(--muted-text)" }} />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por RUT, Razón Social o Industria..."
              className="w-full rounded-lg pl-10 pr-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all"
              style={{ background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)" }}
            />
          </div>
          <div className="flex gap-2">
            {["Todos", "Activo", "Inactivo"].map((s) => (
              <button
                key={s}
                onClick={() => setFilterStatus(s)}
                className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${filterStatus === s ? "bg-corporate-blue text-white" : "text-slate-400 hover:text-white"}`}
                style={filterStatus !== s ? { border: "1px solid var(--card-border)" } : {}}
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto min-h-[400px]">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="text-xs font-medium uppercase tracking-wider" style={{ borderBottom: "1px solid var(--card-border)", background: "var(--table-header-bg)", color: "var(--muted-text)" }}>
                {canBulkActions && (
                  <th className="px-4 py-4 w-12">
                    <input
                      type="checkbox"
                      title="Seleccionar todos"
                      checked={allSelected}
                      ref={(el) => { if (el) el.indeterminate = !allSelected && someSelected; }}
                      onChange={toggleSelectAll}
                      className="w-4 h-4 cursor-pointer accent-corporate-blue"
                    />
                  </th>
                )}
                <th className="px-6 py-4">Razón Social / RUT</th>
                <th className="px-6 py-4">Cartera Asignada</th>
                <th className="px-6 py-4">Industria</th>
                <th className="px-6 py-4">Tramo</th>
                <th className="px-6 py-4 text-center">Vehículos</th>
                <th className="px-6 py-4">Estado</th>
                <th className="px-6 py-4">Último Contacto</th>
                <th className="px-6 py-4 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody style={{ color: "var(--table-text)" }}>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={canBulkActions ? 9 : 8} className="px-6 py-16 text-center" style={{ color: "var(--muted-text)" }}>
                    <Search className="w-10 h-10 mx-auto mb-3 opacity-30" />
                    <p className="font-medium">Sin resultados para &ldquo;{search}&rdquo;</p>
                  </td>
                </tr>
              ) : filtered.map((client) => {
                const sc = statusConfig[client.status];
                const isSelected = selectedIds.has(client.id);
                return (
                  <tr
                    key={client.id}
                    className={`transition-colors group ${isSelected ? "bulk-row-selected" : ""}`}
                    style={{ borderBottom: "1px solid var(--card-border)" }}
                    onMouseEnter={(e) => { if (!isSelected) e.currentTarget.style.background = "var(--table-row-hover)"; }}
                    onMouseLeave={(e) => { if (!isSelected) e.currentTarget.style.background = "transparent"; }}
                  >
                    {canBulkActions && (
                      <td className="px-4 py-4 w-12">
                        <input
                          type="checkbox"
                          title={`Seleccionar ${client.name}`}
                          checked={isSelected}
                          onChange={() => toggleSelect(client.id)}
                          className="w-4 h-4 cursor-pointer accent-corporate-blue"
                        />
                      </td>
                    )}
                    <td className="px-6 py-4">
                      <Link href={`/clientes/${client.id}`} className="block">
                        <p
                          className="font-bold text-base transition-colors cursor-pointer"
                          style={{ color: "var(--heading-text)" }}
                          onMouseEnter={(e) => { e.currentTarget.style.color = "#ff5c00"; }}
                          onMouseLeave={(e) => { e.currentTarget.style.color = "var(--heading-text)"; }}
                        >
                          {client.name}
                        </p>
                        <p className="text-sm mt-0.5" style={{ color: "var(--muted-text)" }}>{client.rut}</p>
                      </Link>
                    </td>
                    <td className="px-6 py-4">
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium bg-blue-500/10 text-blue-400 border border-blue-500/20">
                        {client.portfolio}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm">{client.industry}</td>
                    <td className="px-6 py-4">
                      <span className="px-3 py-1.5 text-xs font-medium rounded-md" style={{ background: "var(--badge-bg)", color: "var(--badge-text)", border: "1px solid var(--badge-border)" }}>
                        {getTramo(client.vehicles)}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-center font-bold" style={{ color: "var(--heading-text)" }}>
                      {client.vehicles.toLocaleString()}
                    </td>
                    <td className="px-6 py-4">
                      <span className={`px-2.5 py-1 rounded-md text-[10px] font-medium uppercase tracking-wider border ${sc.bg} ${sc.text} ${sc.border}`}>
                        {client.status}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm">{client.lastContact}</td>
                    <td className="px-6 py-4 text-right">
                      <div className="relative inline-block" ref={activeMenu === client.id ? menuRef : null}>
                        <button
                          onClick={() => setActiveMenu(activeMenu === client.id ? null : client.id)}
                          className="p-2 rounded-lg hover:bg-slate-800/60 text-slate-400 hover:text-white border border-transparent hover:border-slate-800 transition-all"
                        >
                          <MoreVertical className="w-5 h-5" />
                        </button>
                        {activeMenu === client.id && (
                          <div className="absolute right-0 mt-2 w-48 rounded-xl shadow-2xl z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-150" style={{ background: "var(--dropdown-bg)", border: "1px solid var(--card-border)" }}>
                            <div className="p-1">
                              <Link
                                href={`/clientes/${client.id}`}
                                className="flex items-center gap-2 px-3 py-2 text-sm rounded-lg transition-colors w-full"
                                style={{ color: "var(--dropdown-text)" }}
                                onMouseEnter={(e) => { e.currentTarget.style.background = "var(--dropdown-hover-bg)"; e.currentTarget.style.color = "#004de6"; }}
                                onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; e.currentTarget.style.color = "var(--dropdown-text)"; }}
                              >
                                <ChevronRight className="w-4 h-4 text-corporate-blue" />
                                Ver Ficha Completa
                              </Link>
                              <button
                                onClick={() => { setEditingClient(client); setIsModalOpen(true); setActiveMenu(null); }}
                                className="flex items-center gap-2 px-3 py-2 text-sm rounded-lg transition-colors w-full text-left"
                                style={{ color: "var(--dropdown-text)" }}
                                onMouseEnter={(e) => { e.currentTarget.style.background = "var(--dropdown-hover-bg)"; e.currentTarget.style.color = "#ff5c00"; }}
                                onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; e.currentTarget.style.color = "var(--dropdown-text)"; }}
                              >
                                <Edit2 className="w-4 h-4 text-corporate-orange" />
                                Editar Rápido
                              </button>
                              <div style={{ height: "1px", background: "var(--card-border)", margin: "4px 0" }} />
                              <button
                                onClick={() => { setClientToDelete(client); setActiveMenu(null); }}
                                className="flex items-center gap-2 px-3 py-2 text-sm rounded-lg transition-colors w-full text-left text-red-500"
                                onMouseEnter={(e) => { e.currentTarget.style.background = "rgba(239,68,68,0.1)"; }}
                                onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
                              >
                                <Trash2 className="w-4 h-4" />
                                Eliminar Cliente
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

        <div className="px-6 py-3 flex items-center justify-between text-sm" style={{ borderTop: "1px solid var(--card-border)", color: "var(--muted-text)" }}>
          <span>Mostrando {filtered.length} de {clients.length} clientes</span>
          {search && (
            <button onClick={() => setSearch("")} className="flex items-center gap-1 text-xs hover:text-white transition-colors">
              <X className="w-3 h-3" /> Limpiar búsqueda
            </button>
          )}
        </div>
      </div>

      <NewClientModal
        isOpen={isModalOpen}
        onClose={() => { setIsModalOpen(false); setEditingClient(null); }}
        initialData={editingClient}
        currentUserId={user?.id}
        currentUserRole={user?.role}
        onSave={async (clientData) => {
          try {
            const url = editingClient ? `/api/clients/${editingClient.id}` : "/api/clients";
            const method = editingClient ? "PATCH" : "POST";
            // Al crear (no al editar), pasar userId para auto-asignar cartera del usuario logueado
            const payload = method === "POST" && user?.id
              ? { ...clientData, userId: user.id }
              : clientData;
            const response = await fetch(url, {
              method,
              headers: {
                "Content-Type": "application/json",
              },
              body: JSON.stringify(payload),
            });
            if (response.ok) {
              await fetchClients();
              setIsModalOpen(false);
              setSuccessClient({ name: clientData.name, rut: clientData.rut, isEdit: !!editingClient });
              setEditingClient(null);
            } else {
              const err = await response.json();
              alert(err.error || "Error al guardar el cliente");
            }
          } catch (error) {
            console.error("Error al guardar cliente:", error);
          }
        }} 
      />

      {/* Modal éxito empresa guardada */}
      {successClient && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4" style={{ background: "rgba(0,0,0,0.85)" }}>
          <div className="rounded-2xl p-8 max-w-sm w-full text-center shadow-2xl animate-in zoom-in-95 duration-200"
            style={{ background: "var(--card-bg)", border: "1px solid var(--card-border)" }}>
            <div className="w-16 h-16 rounded-full bg-green-500/15 flex items-center justify-center mx-auto mb-4">
              <svg className="w-8 h-8 text-green-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <h3 className="text-lg font-bold mb-1" style={{ color: "var(--card-text)" }}>
              {successClient.isEdit ? "¡Datos actualizados exitosamente!" : "¡Empresa guardada exitosamente!"}
            </h3>
            <p className="text-sm mb-1" style={{ color: "var(--muted-text)" }}>{successClient.name}</p>
            <p className="text-xs mb-6" style={{ color: "var(--muted-text)" }}>RUT: {successClient.rut}</p>
            <button
              onClick={() => setSuccessClient(null)}
              className="px-6 py-2.5 rounded-xl bg-corporate-blue hover:bg-corporate-blueDark text-white text-sm font-semibold transition-all cursor-pointer"
            >
              Aceptar
            </button>
          </div>
        </div>
      )}

      {/* Solicitud de eliminación individual */}
      <DeletionRequestModal
        isOpen={!!clientToDelete}
        onClose={() => setClientToDelete(null)}
        targetType="Client"
        targetIds={clientToDelete ? [clientToDelete.id] : []}
        targetLabel={clientToDelete ? `Cliente: ${clientToDelete.name}` : ""}
        onSuccess={() => { setClientToDelete(null); fetchClients(); }}
      />

      {/* Bulk: barra flotante de acciones */}
      {canBulkActions && selectedIds.size > 0 && (
        <div className="bulk-action-bar fixed bottom-6 left-1/2 -translate-x-1/2 z-[90] rounded-2xl px-5 py-3 flex items-center gap-4 animate-in slide-in-from-bottom-4 duration-200">
          <span className="text-sm font-semibold" style={{ color: "var(--heading-text)" }}>
            {selectedIds.size} {selectedIds.size === 1 ? "cliente seleccionado" : "clientes seleccionados"}
          </span>
          <div className="h-6 w-px" style={{ background: "var(--card-border)" }} />
          <button
            type="button"
            onClick={() => setBulkReassignOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer"
            style={{ background: "var(--badge-bg)", color: "var(--heading-text)", border: "1px solid var(--card-border)" }}
          >
            <ArrowRightLeft className="w-3.5 h-3.5 text-corporate-blue" />
            Reasignar a cartera
          </button>
          <button
            type="button"
            onClick={() => setBulkDeleteOpen(true)}
            className="btn-danger"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Eliminar
          </button>
          <button
            type="button"
            onClick={clearSelection}
            className="text-xs transition-colors cursor-pointer ml-2"
            style={{ color: "var(--muted-text)" }}
          >
            Cancelar
          </button>
        </div>
      )}

      {/* Bulk Delete: solicitud de eliminación masiva */}
      <DeletionRequestModal
        isOpen={bulkDeleteOpen}
        onClose={() => setBulkDeleteOpen(false)}
        targetType="Client"
        targetIds={Array.from(selectedIds)}
        targetLabel={`${selectedIds.size} ${selectedIds.size === 1 ? "cliente" : "clientes"} seleccionado${selectedIds.size === 1 ? "" : "s"}`}
        onSuccess={() => { setBulkDeleteOpen(false); clearSelection(); fetchClients(); }}
      />

      {/* Bulk Reassign Modal */}
      {bulkReassignOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="rounded-2xl p-6 max-w-md w-full shadow-2xl animate-in zoom-in-95 duration-200" style={{ background: "var(--dropdown-bg)", border: "1px solid var(--card-border)" }}>
            <h3 className="text-xl font-semibold mb-2 flex items-center gap-2" style={{ color: "var(--heading-text)" }}>
              <ArrowRightLeft className="w-6 h-6 text-corporate-blue" />
              Reasignar {selectedIds.size} {selectedIds.size === 1 ? "cliente" : "clientes"}
            </h3>
            <p className="mt-3 mb-4" style={{ color: "var(--muted-text)" }}>
              Selecciona la nueva cartera. Las oportunidades activas se reasignarán al dueño de esa cartera.
            </p>
            <select
              title="Nueva cartera"
              value={bulkReassignPortfolio}
              onChange={(e) => setBulkReassignPortfolio(e.target.value)}
              className="w-full rounded-lg px-4 py-2.5 mb-6 focus:outline-none focus:ring-2 focus:ring-corporate-blue"
              style={{ background: "var(--input-bg)", color: "var(--input-text)", border: "1px solid var(--input-border)" }}
            >
              <option value="">Selecciona una cartera...</option>
              {portfolioOptions.map((p) => (
                <option key={p.name} value={p.name}>{p.name}</option>
              ))}
            </select>
            <div className="flex justify-end gap-3">
              <button onClick={() => { setBulkReassignOpen(false); setBulkReassignPortfolio(""); }} className="px-4 py-2 text-sm transition-colors cursor-pointer" style={{ color: "var(--muted-text)" }}>
                Cancelar
              </button>
              <button
                onClick={handleBulkReassign}
                disabled={bulkProcessing || !bulkReassignPortfolio}
                className="px-5 py-2 text-sm font-medium text-white bg-corporate-blue hover:bg-corporate-blueDark rounded-lg transition-all cursor-pointer disabled:opacity-50"
              >
                {bulkProcessing ? "Reasignando..." : "Reasignar"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
