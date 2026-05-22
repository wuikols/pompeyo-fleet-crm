"use client";

import { useState, useEffect, use } from "react";
import Link from "next/link";
import {
  ChevronLeft, FolderKanban, Search, Building2, ArrowRightLeft, User, MapPin,
  Trash2, Edit2, AlertTriangle,
} from "lucide-react";
import PortfolioTransferModal from "@/components/PortfolioTransferModal";
import DeletionRequestModal from "@/components/DeletionRequestModal";
import { useAuth } from "@/context/AuthContext";

function getTramo(vehicles: number): string {
  if (vehicles >= 99) return "Tramo 3";
  if (vehicles >= 6) return "Tramo 2";
  if (vehicles >= 1) return "Tramo 1";
  return "—";
}

export default function CarteraDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { user } = useAuth();
  const canBulkActions = user?.role === "Administrador" || user?.role === "Jefatura";

  const [portfolio, setPortfolio] = useState<any>(null);
  const [clients, setClients] = useState<any[]>([]);
  const [portfolioOptions, setPortfolioOptions] = useState<{ name: string }[]>([]);
  const [usersList, setUsersList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);

  // Reasignación individual de cliente
  const [reassignClient, setReassignClient] = useState<any>(null);
  const [reassignTarget, setReassignTarget] = useState<"portfolio" | "user">("portfolio");
  const [reassignPortfolio, setReassignPortfolio] = useState("");
  const [reassignUser, setReassignUser] = useState("");
  const [reassignProcessing, setReassignProcessing] = useState(false);
  const [reassignError, setReassignError] = useState("");

  // Bulk state
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [bulkReassignOpen, setBulkReassignOpen] = useState(false);
  const [bulkReassignPortfolio, setBulkReassignPortfolio] = useState("");
  const [bulkProcessing, setBulkProcessing] = useState(false);

  const fetchPortfolio = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/portfolios/${id}`);
      if (res.ok) {
        const data = await res.json();
        setPortfolio(data);
        setClients(data.clients || []);
      }
    } catch (err) {
      console.error("Error al cargar cartera:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPortfolio();
    // Cargar carteras destino para reasignación (excluyendo la actual)
    fetch("/api/portfolios")
      .then((r) => r.ok ? r.json() : [])
      .then((data) => setPortfolioOptions(Array.isArray(data) ? data : []))
      .catch(() => {});
    // Cargar usuarios para reasignar a vendedor
    fetch("/api/users")
      .then((r) => r.ok ? r.json() : [])
      .then((data) => setUsersList(Array.isArray(data) ? data : []))
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const openReassign = (client: any) => {
    setReassignClient(client);
    setReassignTarget("portfolio");
    setReassignPortfolio("");
    setReassignUser("");
    setReassignError("");
  };

  const closeReassign = () => {
    setReassignClient(null);
    setReassignError("");
  };

  const handleReassignSubmit = async () => {
    if (!reassignClient) return;
    const body: Record<string, string> = {};
    if (reassignTarget === "portfolio") {
      if (!reassignPortfolio) { setReassignError("Selecciona una cartera destino"); return; }
      body.portfolioName = reassignPortfolio;
    } else {
      if (!reassignUser) { setReassignError("Selecciona un vendedor destino"); return; }
      body.userId = reassignUser;
    }
    setReassignProcessing(true);
    setReassignError("");
    try {
      const res = await fetch(`/api/clients/${reassignClient.id}/reassign`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-user-role": user?.role || "" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setReassignError(err.error || "Error al reasignar el cliente");
        return;
      }
      await fetchPortfolio();
      closeReassign();
    } catch {
      setReassignError("Error de conexión con el servidor");
    } finally {
      setReassignProcessing(false);
    }
  };

  // Filtros
  const filtered = clients.filter((c) => {
    const q = search.toLowerCase();
    return (
      (c.name || "").toLowerCase().includes(q) ||
      (c.rut || "").toLowerCase().includes(q) ||
      (c.industry || "").toLowerCase().includes(q)
    );
  });

  // Bulk helpers
  const visibleIds = filtered.map((c) => c.id);
  const allSelected = visibleIds.length > 0 && visibleIds.every((cid) => selectedIds.has(cid));
  const someSelected = visibleIds.some((cid) => selectedIds.has(cid));
  const toggleSelect = (cid: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(cid)) next.delete(cid);
      else next.add(cid);
      return next;
    });
  };
  const toggleSelectAll = () => setSelectedIds(allSelected ? new Set() : new Set(visibleIds));
  const clearSelection = () => setSelectedIds(new Set());

  const handleBulkReassign = async () => {
    if (!bulkReassignPortfolio) return;
    setBulkProcessing(true);
    try {
      const ids = Array.from(selectedIds);
      await Promise.all(
        ids.map((cid) =>
          fetch(`/api/clients/${cid}/reassign`, {
            method: "POST",
            headers: { "Content-Type": "application/json", "x-user-role": user?.role || "" },
            body: JSON.stringify({ portfolioName: bulkReassignPortfolio }),
          })
        )
      );
      await fetchPortfolio();
      clearSelection();
      setBulkReassignOpen(false);
      setBulkReassignPortfolio("");
    } catch {
      alert("Error reasignando clientes");
    } finally {
      setBulkProcessing(false);
    }
  };

  if (loading) {
    return (
      <div className="p-12 text-center text-slate-500">Cargando cartera...</div>
    );
  }

  if (!portfolio) {
    return (
      <div className="p-12 text-center text-slate-500">
        <p className="mb-4">Cartera no encontrada.</p>
        <Link href="/configuracion?tab=carteras" className="text-corporate-blue hover:underline">Volver a Administración</Link>
      </div>
    );
  }

  const totalVehicles = clients.reduce((acc, client) => acc + (client.vehicles || 0), 0);

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-700">
      {/* Header Back Navigation */}
      <Link href="/configuracion?tab=carteras" className="flex items-center gap-2 text-slate-400 hover:text-white transition-colors w-fit">
        <ChevronLeft className="w-5 h-5" />
        <span className="font-medium">Volver a Administración de Carteras</span>
      </Link>

      <div className="flex flex-col md:flex-row md:items-start justify-between gap-6">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight flex items-center gap-3" style={{ color: "var(--heading-text)" }}>
            <FolderKanban className="text-corporate-blue w-8 h-8" />
            {portfolio.name}
          </h1>
          <p className="mt-1 flex items-center gap-2" style={{ color: "var(--muted-text)" }}>
            <MapPin className="w-4 h-4" />
            {portfolio.region} • {clients.length} {clients.length === 1 ? "Cliente" : "Clientes"} • {totalVehicles} {totalVehicles === 1 ? "Vehículo" : "Vehículos"} en Flota
          </p>
        </div>

        {canBulkActions && (
          <button
            type="button"
            onClick={() => setIsTransferModalOpen(true)}
            className="px-5 py-2.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white rounded-lg font-medium transition-all flex items-center gap-2 shadow-sm cursor-pointer"
          >
            <ArrowRightLeft className="w-5 h-5 text-corporate-blue" />
            Reasignar Cartera
          </button>
        )}
      </div>

      {/* Owner Card */}
      <div className="bg-glass-gradient backdrop-blur-xl border border-dark-border rounded-2xl shadow-glass p-5 flex items-center gap-4">
        {portfolio.owner ? (
          <>
            <div className="w-14 h-14 rounded-full bg-corporate-blue/20 flex items-center justify-center text-corporate-blue font-bold text-xl border border-corporate-blue/30">
              {portfolio.owner.name.charAt(0)}
            </div>
            <div>
              <p className="text-xs font-medium uppercase tracking-wider mb-0.5" style={{ color: "var(--muted-text)" }}>Ejecutivo Asignado</p>
              <h2 className="text-xl font-semibold" style={{ color: "var(--heading-text)" }}>{portfolio.owner.name}</h2>
              <p className="text-sm" style={{ color: "var(--muted-text)" }}>
                {portfolio.owner.position || portfolio.owner.role} {portfolio.owner.email && `• ${portfolio.owner.email}`}
              </p>
            </div>
          </>
        ) : (
          <>
            <div className="w-14 h-14 rounded-full bg-corporate-orange/10 flex items-center justify-center text-corporate-orange border border-corporate-orange/20">
              <User className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-medium uppercase tracking-wider mb-0.5" style={{ color: "var(--muted-text)" }}>Ejecutivo Asignado</p>
              <p className="text-lg font-semibold text-corporate-orange">Sin asignar</p>
            </div>
          </>
        )}
      </div>

      {/* Clientes Table */}
      <div className="bg-glass-gradient backdrop-blur-xl border border-dark-border rounded-2xl shadow-glass overflow-hidden">
        <div className="p-4 border-b border-dark-border flex flex-col sm:flex-row gap-4 justify-between items-center bg-dark-surface/50">
          <div className="relative w-full sm:w-[400px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-5 h-5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar cliente por RUT o Razón Social..."
              className="w-full bg-slate-900/50 border border-dark-border rounded-lg pl-10 pr-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue focus:border-transparent transition-all placeholder:text-slate-500"
            />
          </div>
          <span className="text-sm text-slate-400 shrink-0">{filtered.length} de {clients.length} clientes</span>
        </div>

        <div className="overflow-x-auto min-h-[300px]">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-dark-border bg-slate-900/40 text-xs font-medium uppercase tracking-wider text-slate-400">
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
                <th className="px-6 py-4">Industria</th>
                <th className="px-6 py-4 text-center">Flota</th>
                <th className="px-6 py-4">Ubicación</th>
                <th className="px-6 py-4 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-dark-border text-slate-300">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={canBulkActions ? 6 : 5} className="px-6 py-16 text-center text-slate-500">
                    <Building2 className="w-10 h-10 mx-auto mb-3 opacity-30" />
                    <p className="font-medium">
                      {clients.length === 0 ? "Esta cartera no tiene clientes asignados todavía." : "Sin resultados para la búsqueda"}
                    </p>
                  </td>
                </tr>
              ) : filtered.map((client) => {
                const isSelected = selectedIds.has(client.id);
                return (
                  <tr key={client.id} className={`hover:bg-dark-surface/40 transition-colors group ${isSelected ? "bulk-row-selected" : ""}`}>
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
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-slate-800 border border-slate-700 flex items-center justify-center shrink-0">
                          <Building2 className="w-5 h-5 text-slate-400" />
                        </div>
                        <div>
                          <Link href={`/clientes/${client.id}`} className="font-bold text-white text-base hover:text-corporate-blue transition-colors">
                            {client.name}
                          </Link>
                          <p className="text-sm text-slate-500 font-mono mt-0.5">{client.rut || "Sin RUT"}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-medium bg-slate-800 text-slate-300 border border-slate-700">
                        {client.industry || "Sin especificar"}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-center">
                      <span className="text-white font-bold block">{client.vehicles} veh.</span>
                      <span className="text-[10px] uppercase font-bold text-corporate-blue bg-corporate-blue/10 px-2 py-0.5 rounded border border-corporate-blue/20 mt-1 inline-block">
                        {getTramo(client.vehicles)}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <span className="text-slate-300 block">{client.comuna || "—"}</span>
                      <span className="text-xs text-slate-500">{client.region || "—"}</span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Link
                          href={`/clientes/${client.id}`}
                          aria-label="Ver ficha"
                          data-tooltip="Ver ficha"
                          className="has-tooltip inline-flex items-center justify-center p-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 hover:border-corporate-blue/50 rounded-lg transition-all"
                        >
                          <User className="w-4 h-4 text-corporate-blue" />
                        </Link>
                        {canBulkActions && (
                          <>
                            <button
                              type="button"
                              onClick={() => openReassign(client)}
                              aria-label="Reasignar cliente"
                              data-tooltip="Reasignar cliente"
                              className="has-tooltip inline-flex items-center justify-center p-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg transition-all cursor-pointer"
                            >
                              <ArrowRightLeft className="w-4 h-4 text-corporate-blue" />
                            </button>
                            <Link
                              href={`/clientes/${client.id}`}
                              aria-label="Editar cliente"
                              data-tooltip="Editar cliente"
                              className="has-tooltip inline-flex items-center justify-center p-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg transition-all"
                            >
                              <Edit2 className="w-4 h-4 text-corporate-blue" />
                            </Link>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Transfer Cartera Modal (reasigna cartera completa a otro ejecutivo) */}
      <PortfolioTransferModal
        isOpen={isTransferModalOpen}
        onClose={() => setIsTransferModalOpen(false)}
        portfolio={{ ...portfolio, clientCount: clients.length, totalVehicles }}
        onSuccess={() => { setIsTransferModalOpen(false); fetchPortfolio(); }}
      />

      {/* Bulk: barra flotante */}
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
            Reasignar a otra cartera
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

      {/* Bulk Delete: solicitud de eliminación */}
      <DeletionRequestModal
        isOpen={bulkDeleteOpen}
        onClose={() => setBulkDeleteOpen(false)}
        targetType="Client"
        targetIds={Array.from(selectedIds)}
        targetLabel={`${selectedIds.size} ${selectedIds.size === 1 ? "cliente" : "clientes"} de la cartera ${portfolio.name}`}
        onSuccess={() => { setBulkDeleteOpen(false); clearSelection(); fetchPortfolio(); }}
      />

      {/* Reasignación individual de cliente */}
      {reassignClient && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="rounded-2xl p-6 max-w-md w-full shadow-2xl animate-in zoom-in-95 duration-200" style={{ background: "var(--dropdown-bg)", border: "1px solid var(--card-border)" }}>
            <h3 className="text-xl font-semibold mb-2 flex items-center gap-2" style={{ color: "var(--heading-text)" }}>
              <ArrowRightLeft className="w-6 h-6 text-corporate-blue" />
              Reasignar cliente
            </h3>
            <p className="mt-1 mb-4 text-sm" style={{ color: "var(--muted-text)" }}>
              <span className="font-semibold" style={{ color: "var(--heading-text)" }}>{reassignClient.name}</span>
              {reassignClient.rut && <span className="font-mono ml-2">({reassignClient.rut})</span>}
            </p>

            <div className="grid grid-cols-2 gap-2 mb-4 p-1 rounded-lg" style={{ background: "var(--input-bg)", border: "1px solid var(--card-border)" }}>
              <button
                type="button"
                onClick={() => setReassignTarget("portfolio")}
                className={`px-3 py-2 rounded-md text-sm font-medium transition-all cursor-pointer ${reassignTarget === "portfolio" ? "bg-corporate-blue text-white" : ""}`}
                style={reassignTarget === "portfolio" ? {} : { color: "var(--muted-text)" }}
              >
                A otra cartera
              </button>
              <button
                type="button"
                onClick={() => setReassignTarget("user")}
                className={`px-3 py-2 rounded-md text-sm font-medium transition-all cursor-pointer ${reassignTarget === "user" ? "bg-corporate-blue text-white" : ""}`}
                style={reassignTarget === "user" ? {} : { color: "var(--muted-text)" }}
              >
                A un vendedor
              </button>
            </div>

            {reassignTarget === "portfolio" ? (
              <div className="mb-4">
                <label className="text-xs font-medium uppercase tracking-wider mb-1.5 block" style={{ color: "var(--muted-text)" }}>Cartera destino</label>
                <select
                  title="Cartera destino"
                  value={reassignPortfolio}
                  onChange={(e) => setReassignPortfolio(e.target.value)}
                  className="w-full rounded-lg px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-corporate-blue"
                  style={{ background: "var(--input-bg)", color: "var(--input-text)", border: "1px solid var(--input-border)" }}
                >
                  <option value="">Selecciona una cartera...</option>
                  {portfolioOptions
                    .filter((p) => p.name !== portfolio.name)
                    .map((p) => (
                      <option key={p.name} value={p.name}>{p.name}</option>
                    ))}
                </select>
                <p className="text-xs mt-2" style={{ color: "var(--muted-text)" }}>
                  Las oportunidades del cliente se traspasarán al dueño de la nueva cartera.
                </p>
              </div>
            ) : (
              <div className="mb-4">
                <label className="text-xs font-medium uppercase tracking-wider mb-1.5 block" style={{ color: "var(--muted-text)" }}>Vendedor destino</label>
                <select
                  title="Vendedor destino"
                  value={reassignUser}
                  onChange={(e) => setReassignUser(e.target.value)}
                  className="w-full rounded-lg px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-corporate-blue"
                  style={{ background: "var(--input-bg)", color: "var(--input-text)", border: "1px solid var(--input-border)" }}
                >
                  <option value="">Selecciona un vendedor...</option>
                  {usersList
                    .filter((u) => u.status === "Activo")
                    .map((u) => (
                      <option key={u.id} value={u.id}>{u.name} ({u.role})</option>
                    ))}
                </select>
                <p className="text-xs mt-2" style={{ color: "var(--muted-text)" }}>
                  El cliente se moverá a la primera cartera del vendedor (prefiriendo coincidencia de región). El vendedor debe tener al menos una cartera creada.
                </p>
              </div>
            )}

            {reassignError && (
              <p className="text-sm text-red-400 font-medium mb-3">{reassignError}</p>
            )}

            <div className="flex justify-end gap-3">
              <button onClick={closeReassign} className="px-4 py-2 text-sm transition-colors cursor-pointer" style={{ color: "var(--muted-text)" }}>
                Cancelar
              </button>
              <button
                onClick={handleReassignSubmit}
                disabled={reassignProcessing}
                className="px-5 py-2 text-sm font-medium text-white bg-corporate-blue hover:bg-corporate-blueDark rounded-lg transition-all cursor-pointer disabled:opacity-50"
              >
                {reassignProcessing ? "Reasignando..." : "Reasignar"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bulk Reassign Modal */}
      {bulkReassignOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="rounded-2xl p-6 max-w-md w-full shadow-2xl animate-in zoom-in-95 duration-200" style={{ background: "var(--dropdown-bg)", border: "1px solid var(--card-border)" }}>
            <h3 className="text-xl font-semibold mb-2 flex items-center gap-2" style={{ color: "var(--heading-text)" }}>
              <ArrowRightLeft className="w-6 h-6 text-corporate-blue" />
              Reasignar {selectedIds.size} {selectedIds.size === 1 ? "cliente" : "clientes"}
            </h3>
            <p className="mt-3 mb-4" style={{ color: "var(--muted-text)" }}>
              Mover los clientes seleccionados a otra cartera. Las oportunidades se reasignarán al dueño de la nueva cartera.
            </p>
            <select
              title="Nueva cartera"
              value={bulkReassignPortfolio}
              onChange={(e) => setBulkReassignPortfolio(e.target.value)}
              className="w-full rounded-lg px-4 py-2.5 mb-6 focus:outline-none focus:ring-2 focus:ring-corporate-blue"
              style={{ background: "var(--input-bg)", color: "var(--input-text)", border: "1px solid var(--input-border)" }}
            >
              <option value="">Selecciona una cartera...</option>
              {portfolioOptions
                .filter((p) => p.name !== portfolio.name)
                .map((p) => (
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
