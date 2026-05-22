"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  FolderKanban, Plus, Search, Users, ArrowRightLeft, Building2, TrendingUp,
  Trophy, X, Target, Edit2, Trash2, AlertTriangle,
} from "lucide-react";
import PortfolioTransferModal from "@/components/PortfolioTransferModal";
import DeletionRequestModal from "@/components/DeletionRequestModal";

const REGIONS = [
  "Metropolitana", "Antofagasta", "Atacama", "Valparaíso", "O'Higgins",
  "Maule", "Biobío", "La Araucanía", "Los Lagos", "Magallanes", "Tarapacá",
  "Arica y Parinacota", "Coquimbo", "Los Ríos", "Aysén",
];

const fmtCLP = (v: number) =>
  new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", notation: "compact", maximumFractionDigits: 1 }).format(v);

const emptyForm = { name: "", region: "", ownerId: "", targetRevenue: "" };

export default function CarterasTab() {
  const [portfolios, setPortfolios] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  const [showFormModal, setShowFormModal] = useState(false);
  const [editingPortfolio, setEditingPortfolio] = useState<any>(null);
  const [form, setForm] = useState(emptyForm);
  const [formSaving, setFormSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const [portfolioToDelete, setPortfolioToDelete] = useState<any>(null);

  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [selectedPortfolio, setSelectedPortfolio] = useState<any>(null);

  // Bulk selection
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [bulkReassignOpen, setBulkReassignOpen] = useState(false);
  const [bulkReassignTo, setBulkReassignTo] = useState("");
  const [bulkProcessing, setBulkProcessing] = useState(false);

  const fetchPortfolios = async () => {
    try {
      const res = await fetch("/api/portfolios");
      if (res.ok) setPortfolios(await res.json());
    } catch (error) {
      console.error("Error al cargar carteras:", error);
    } finally {
      setLoading(false);
    }
  };

  const fetchUsers = async () => {
    try {
      const res = await fetch("/api/users");
      if (res.ok) setUsers(await res.json());
    } catch (error) {
      console.error("Error al cargar usuarios:", error);
    }
  };

  useEffect(() => {
    fetchPortfolios();
    fetchUsers();
  }, []);

  const filtered = portfolios.filter((p) => {
    const q = search.toLowerCase();
    return (
      p.name.toLowerCase().includes(q) ||
      p.region.toLowerCase().includes(q) ||
      (p.owner?.name?.toLowerCase().includes(q) ?? false)
    );
  });

  const totalVehicles = portfolios.reduce((a, p) => a + p.totalVehicles, 0);
  const totalClients = portfolios.reduce((a, p) => a + p.clientCount, 0);
  const unassigned = portfolios.filter((p) => !p.owner).length;
  const topPerformer = portfolios
    .filter((p) => p.owner && p.targetRevenue > 0)
    .sort((a, b) => b.achievedRevenue / b.targetRevenue - a.achievedRevenue / a.targetRevenue)[0];

  const openCreate = () => {
    setEditingPortfolio(null);
    setForm(emptyForm);
    setFormError("");
    setShowFormModal(true);
  };

  const openEdit = (portfolio: any) => {
    setEditingPortfolio(portfolio);
    setForm({
      name: portfolio.name,
      region: portfolio.region,
      ownerId: portfolio.ownerId || "",
      targetRevenue: String(portfolio.targetRevenue || ""),
    });
    setFormError("");
    setShowFormModal(true);
  };

  const handleSubmitForm = async () => {
    if (!form.name.trim()) { setFormError("El nombre es requerido"); return; }
    if (!form.region) { setFormError("La región es requerida"); return; }

    setFormSaving(true);
    setFormError("");
    try {
      const url = editingPortfolio ? `/api/portfolios/${editingPortfolio.id}` : "/api/portfolios";
      const method = editingPortfolio ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name.trim(),
          region: form.region,
          ownerId: form.ownerId || null,
          targetRevenue: parseFloat(form.targetRevenue) || 0,
        }),
      });

      if (res.ok) {
        await fetchPortfolios();
        setShowFormModal(false);
      } else {
        const err = await res.json();
        setFormError(err.error || "Error al guardar la cartera");
      }
    } catch (error) {
      setFormError("Error de conexión con el servidor");
    } finally {
      setFormSaving(false);
    }
  };

  // Bulk: selección
  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };
  const visibleIds = filtered.map((p) => p.id);
  const allSelected = visibleIds.length > 0 && visibleIds.every((id) => selectedIds.has(id));
  const someSelected = visibleIds.some((id) => selectedIds.has(id));
  const toggleSelectAll = () => {
    setSelectedIds(allSelected ? new Set() : new Set(visibleIds));
  };
  const clearSelection = () => setSelectedIds(new Set());

  const handleBulkReassign = async () => {
    if (!bulkReassignTo) return;
    setBulkProcessing(true);
    try {
      const ids = Array.from(selectedIds);
      await Promise.all(
        ids.map((id) =>
          fetch(`/api/portfolios/${id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ownerId: bulkReassignTo }),
          })
        )
      );
      await fetchPortfolios();
      clearSelection();
      setBulkReassignOpen(false);
      setBulkReassignTo("");
    } catch {
      alert("Error reasignando carteras");
    } finally {
      setBulkProcessing(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold text-white tracking-tight flex items-center gap-3">
            <FolderKanban className="text-corporate-blue w-7 h-7" />
            Administración de Carteras
          </h2>
          <p className="text-slate-400 mt-1">Gestiona, distribuye y reasigna los clientes entre los ejecutivos</p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="px-5 py-2.5 bg-corporate-blue hover:bg-corporate-blueDark text-white rounded-lg font-medium shadow-[0_0_15px_rgba(0,77,230,0.4)] transition-all flex items-center gap-2 self-start md:self-auto cursor-pointer"
        >
          <Plus className="w-5 h-5" />
          Nueva Cartera
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-slate-900/50 backdrop-blur-xl border border-dark-border rounded-xl p-5">
          <span className="text-slate-400 text-xs font-medium uppercase tracking-wider flex items-center gap-1 mb-1">
            <FolderKanban className="w-3.5 h-3.5" /> Vehículos Totales
          </span>
          <span className="text-3xl font-bold text-corporate-blue">{totalVehicles.toLocaleString()}</span>
        </div>
        <div className="bg-slate-900/50 backdrop-blur-xl border border-dark-border rounded-xl p-5">
          <span className="text-slate-400 text-xs font-medium uppercase tracking-wider flex items-center gap-1 mb-1">
            <Users className="w-3.5 h-3.5" /> Clientes Totales
          </span>
          <span className="text-3xl font-semibold text-white">{totalClients.toLocaleString()}</span>
        </div>
        <div className="bg-slate-900/50 backdrop-blur-xl border border-dark-border rounded-xl p-5 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-12 h-12 bg-green-500/10 rounded-bl-full" />
          <span className="text-green-400 text-xs font-medium uppercase tracking-wider flex items-center gap-1 mb-1">
            <Trophy className="w-3.5 h-3.5" /> Top Performance
          </span>
          <span className="text-lg font-semibold text-white">{topPerformer?.owner?.name ?? "—"}</span>
          {topPerformer && (
            <span className="text-xs text-slate-400 block mt-0.5">
              {Math.round((topPerformer.achievedRevenue / topPerformer.targetRevenue) * 100)}% del objetivo
            </span>
          )}
        </div>
        <div className="bg-slate-900/50 backdrop-blur-xl border border-corporate-orange/30 rounded-xl p-5 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-12 h-12 bg-corporate-orange/10 rounded-bl-full" />
          <span className="text-corporate-orange text-xs font-medium uppercase tracking-wider mb-1 block">Sin Asignar</span>
          <span className="text-3xl font-semibold text-white">{unassigned}</span>
          <span className="text-xs text-slate-400 block mt-0.5">carteras sin ejecutivo</span>
        </div>
      </div>

      {/* Table */}
      <div className="bg-glass-gradient backdrop-blur-xl border border-dark-border rounded-2xl shadow-glass overflow-hidden">
        <div className="p-4 border-b border-dark-border flex flex-col sm:flex-row gap-3 justify-between items-center bg-dark-surface/50">
          <div className="relative w-full sm:w-[380px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-5 h-5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar cartera, región o propietario..."
              className="w-full bg-slate-900/50 border border-dark-border rounded-lg pl-10 pr-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all placeholder:text-slate-500"
            />
          </div>
          <span className="text-sm text-slate-400 shrink-0">{filtered.length} de {portfolios.length} carteras</span>
        </div>

        <div className="overflow-x-auto min-h-[300px]">
          {loading ? (
            <div className="p-12 text-center text-slate-500">Cargando carteras...</div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-dark-border bg-slate-900/40 text-xs font-medium uppercase tracking-wider text-slate-400">
                  <th className="px-4 py-4 w-12">
                    <input
                      type="checkbox"
                      title="Seleccionar todas"
                      checked={allSelected}
                      ref={(el) => { if (el) el.indeterminate = !allSelected && someSelected; }}
                      onChange={toggleSelectAll}
                      className="w-4 h-4 cursor-pointer accent-corporate-blue"
                    />
                  </th>
                  <th className="px-6 py-4">Nombre de Cartera</th>
                  <th className="px-6 py-4">Propietario</th>
                  <th className="px-6 py-4 text-center">Clientes</th>
                  <th className="px-6 py-4 text-center">Flota</th>
                  <th className="px-6 py-4">Avance Objetivo</th>
                  <th className="px-6 py-4 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-dark-border text-slate-300">
                {filtered.map((portfolio) => {
                  const pct =
                    portfolio.targetRevenue > 0
                      ? Math.min(100, Math.round((portfolio.achievedRevenue / portfolio.targetRevenue) * 100))
                      : 0;
                  return (
                    <tr key={portfolio.id} className={`hover:bg-dark-surface/40 transition-colors group ${selectedIds.has(portfolio.id) ? "bulk-row-selected" : ""}`}>
                      <td className="px-4 py-4 w-12">
                        <input
                          type="checkbox"
                          title={`Seleccionar ${portfolio.name}`}
                          checked={selectedIds.has(portfolio.id)}
                          onChange={() => toggleSelect(portfolio.id)}
                          className="w-4 h-4 cursor-pointer accent-corporate-blue"
                        />
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-corporate-blue/10 border border-corporate-blue/20 flex items-center justify-center shrink-0">
                            <FolderKanban className="w-5 h-5 text-corporate-blue" />
                          </div>
                          <div>
                            <Link
                              href={`/carteras/${portfolio.id}`}
                              className="font-bold text-white group-hover:text-corporate-blue transition-colors"
                            >
                              {portfolio.name}
                            </Link>
                            <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                              <Building2 className="w-3 h-3" /> {portfolio.region}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        {portfolio.owner ? (
                          <div className="flex items-center gap-2">
                            <div className="w-8 h-8 rounded-full bg-corporate-blue/20 flex items-center justify-center text-corporate-blue font-bold text-xs border border-corporate-blue/30 shrink-0">
                              {portfolio.owner.name.charAt(0)}
                            </div>
                            <div>
                              <p className="text-white font-medium text-sm">{portfolio.owner.name}</p>
                              <p className="text-xs text-slate-500">{portfolio.owner.role}</p>
                            </div>
                          </div>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold bg-corporate-orange/10 text-corporate-orange border border-corporate-orange/20">
                            <Users className="w-3 h-3" /> Sin Asignar
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-4 text-center">
                        <span className="text-white font-bold">{portfolio.clientCount.toLocaleString()}</span>
                      </td>
                      <td className="px-6 py-4 text-center">
                        <span className="text-white font-bold">{portfolio.totalVehicles.toLocaleString()}</span>
                        <span className="text-xs text-slate-500 block">vehículos</span>
                      </td>
                      <td className="px-6 py-4">
                        {portfolio.targetRevenue > 0 ? (
                          <div className="min-w-[120px]">
                            <div className="flex justify-between text-xs mb-1">
                              <span className="text-slate-400">{fmtCLP(portfolio.achievedRevenue)}</span>
                              <span className={`font-bold ${pct >= 80 ? "text-green-400" : pct >= 50 ? "text-orange-400" : "text-red-400"}`}>{pct}%</span>
                            </div>
                            <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all ${pct >= 80 ? "bg-green-500" : pct >= 50 ? "bg-orange-500" : "bg-red-500"}`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                            <p className="text-[10px] text-slate-500 mt-0.5">Meta: {fmtCLP(portfolio.targetRevenue)}</p>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-600">Sin objetivo</span>
                        )}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Link
                            href={`/carteras/${portfolio.id}`}
                            aria-label="Ver detalle"
                            data-tooltip="Ver detalle"
                            className="has-tooltip inline-flex items-center justify-center p-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 hover:border-corporate-blue/50 rounded-lg transition-all"
                          >
                            <TrendingUp className="w-4 h-4 text-corporate-blue" />
                          </Link>
                          <button
                            type="button"
                            aria-label="Editar cartera"
                            onClick={() => openEdit(portfolio)}
                            data-tooltip="Editar cartera"
                            className="has-tooltip inline-flex items-center justify-center p-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg transition-all cursor-pointer"
                          >
                            <Edit2 className="w-4 h-4 text-corporate-blue" />
                          </button>
                          <button
                            type="button"
                            aria-label="Reasignar cartera"
                            onClick={() => { setSelectedPortfolio(portfolio); setIsTransferModalOpen(true); }}
                            data-tooltip="Reasignar cartera"
                            className="has-tooltip inline-flex items-center justify-center p-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg transition-all cursor-pointer"
                          >
                            <ArrowRightLeft className="w-4 h-4 text-corporate-blue" />
                          </button>
                          <button
                            type="button"
                            aria-label="Eliminar cartera"
                            onClick={() => setPortfolioToDelete(portfolio)}
                            data-tooltip="Eliminar cartera"
                            className="has-tooltip btn-danger-icon"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
          {!loading && search && filtered.length === 0 && (
            <div className="py-12 text-center text-slate-500">
              <Search className="w-8 h-8 mx-auto mb-2 opacity-30" />
              <p>Sin resultados para &ldquo;{search}&rdquo;</p>
            </div>
          )}
        </div>
      </div>

      {/* Transfer Modal */}
      <PortfolioTransferModal
        isOpen={isTransferModalOpen}
        onClose={() => setIsTransferModalOpen(false)}
        portfolio={selectedPortfolio}
        onSuccess={() => { setIsTransferModalOpen(false); fetchPortfolios(); }}
      />

      {/* Create / Edit Modal */}
      {showFormModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="bg-dark-surface border border-dark-border rounded-2xl p-6 w-full max-w-md shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-semibold text-white flex items-center gap-2">
                <FolderKanban className="w-5 h-5 text-corporate-blue" />
                {editingPortfolio ? "Editar Cartera" : "Nueva Cartera"}
              </h3>
              <button type="button" onClick={() => setShowFormModal(false)} className="text-slate-400 hover:text-white transition-colors cursor-pointer" title="Cerrar">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-1.5 block">Nombre de la Cartera *</label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Ej: Cartera Minería Norte"
                  className="w-full bg-dark-bg border border-dark-border rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-1.5 block">Región *</label>
                <select
                  value={form.region}
                  onChange={(e) => setForm({ ...form, region: e.target.value })}
                  className="w-full bg-dark-bg border border-dark-border rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all"
                >
                  <option value="">Seleccionar región...</option>
                  {REGIONS.map((r) => <option key={r}>{r}</option>)}
                </select>
              </div>

              <div>
                <label className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-1.5 block">Ejecutivo Asignado (opcional)</label>
                <select
                  value={form.ownerId}
                  onChange={(e) => setForm({ ...form, ownerId: e.target.value })}
                  className="w-full bg-dark-bg border border-dark-border rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all"
                >
                  <option value="">Sin asignar</option>
                  {users
                    .filter((u) => u.status === "Activo")
                    .map((u) => (
                      <option key={u.id} value={u.id}>{u.name} ({u.role})</option>
                    ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-1.5 block flex items-center gap-1">
                  <Target className="w-3.5 h-3.5" /> Objetivo de Ingresos (CLP)
                </label>
                <input
                  type="number"
                  value={form.targetRevenue}
                  onChange={(e) => setForm({ ...form, targetRevenue: e.target.value })}
                  placeholder="0"
                  className="w-full bg-dark-bg border border-dark-border rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all"
                />
              </div>

              {formError && <p className="text-sm text-red-400 font-medium">{formError}</p>}
            </div>

            <div className="flex justify-end gap-3 mt-6">
              <button type="button" onClick={() => setShowFormModal(false)} className="px-4 py-2 text-sm text-slate-400 hover:text-white transition-colors cursor-pointer">
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleSubmitForm}
                disabled={formSaving}
                className="px-5 py-2 bg-corporate-blue hover:bg-corporate-blueDark text-white rounded-lg font-medium transition-all disabled:opacity-50 cursor-pointer"
              >
                {formSaving ? "Guardando..." : editingPortfolio ? "Guardar Cambios" : "Crear Cartera"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete: solicitud de eliminación individual */}
      <DeletionRequestModal
        isOpen={!!portfolioToDelete}
        onClose={() => setPortfolioToDelete(null)}
        targetType="Portfolio"
        targetIds={portfolioToDelete ? [portfolioToDelete.id] : []}
        targetLabel={portfolioToDelete ? `Cartera: ${portfolioToDelete.name}` : ""}
        onSuccess={() => { setPortfolioToDelete(null); fetchPortfolios(); }}
      />

      {/* Bulk: barra flotante de acciones */}
      {selectedIds.size > 0 && (
        <div className="bulk-action-bar fixed bottom-6 left-1/2 -translate-x-1/2 z-[90] rounded-2xl px-5 py-3 flex items-center gap-4 animate-in slide-in-from-bottom-4 duration-200">
          <span className="text-sm font-semibold" style={{ color: "var(--heading-text)" }}>
            {selectedIds.size} {selectedIds.size === 1 ? "cartera seleccionada" : "carteras seleccionadas"}
          </span>
          <div className="h-6 w-px" style={{ background: "var(--card-border)" }} />
          <button
            type="button"
            onClick={() => setBulkReassignOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer"
            style={{ background: "var(--badge-bg)", color: "var(--heading-text)", border: "1px solid var(--card-border)" }}
          >
            <ArrowRightLeft className="w-3.5 h-3.5 text-corporate-blue" />
            Reasignar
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
        targetType="Portfolio"
        targetIds={Array.from(selectedIds)}
        targetLabel={`${selectedIds.size} ${selectedIds.size === 1 ? "cartera" : "carteras"} seleccionada${selectedIds.size === 1 ? "" : "s"}`}
        onSuccess={() => { setBulkDeleteOpen(false); clearSelection(); fetchPortfolios(); }}
      />

      {/* Bulk Reassign Modal */}
      {bulkReassignOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="bg-dark-surface border border-dark-border rounded-2xl p-6 max-w-md w-full shadow-2xl animate-in zoom-in-95 duration-200">
            <h3 className="text-xl font-semibold text-white mb-2 flex items-center gap-2">
              <ArrowRightLeft className="w-6 h-6 text-corporate-blue" />
              Reasignar {selectedIds.size} {selectedIds.size === 1 ? "cartera" : "carteras"}
            </h3>
            <p className="text-slate-400 mt-3 mb-4">
              Selecciona el nuevo ejecutivo. Las oportunidades de los clientes en estas carteras se traspasarán automáticamente.
            </p>
            <select
              title="Nuevo ejecutivo"
              value={bulkReassignTo}
              onChange={(e) => setBulkReassignTo(e.target.value)}
              className="w-full bg-slate-800/50 border border-dark-border rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue mb-6"
            >
              <option value="">Selecciona un ejecutivo...</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>{u.name} ({u.role})</option>
              ))}
            </select>
            <div className="flex justify-end gap-3">
              <button onClick={() => { setBulkReassignOpen(false); setBulkReassignTo(""); }} className="px-4 py-2 text-sm text-slate-400 hover:text-white transition-colors cursor-pointer">
                Cancelar
              </button>
              <button
                onClick={handleBulkReassign}
                disabled={bulkProcessing || !bulkReassignTo}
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
