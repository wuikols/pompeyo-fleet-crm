"use client";

import { useState, useEffect } from "react";
import {
  FolderKanban, Plus, Search, Users, ArrowRightLeft, Building2,
  X, Target, Edit2, Trash2, AlertTriangle, Calendar, History,
  CheckCircle2, Info
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import DeletionRequestModal from "@/components/DeletionRequestModal";

export default function CarterasTab() {
  const { user: authUser } = useAuth();
  const [activeSubTab, setActiveSubTab] = useState<"agreements" | "batches">("agreements");
  
  // Data lists
  const [agreements, setAgreements] = useState<any[]>([]);
  const [batches, setBatches] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  
  // Agreements Form Modal
  const [showAgreementModal, setShowAgreementModal] = useState(false);
  const [editingAgreement, setEditingAgreement] = useState<any>(null);
  const [agreementForm, setAgreementForm] = useState({
    name: "",
    code: "",
    description: "",
    status: "Activo",
    userIds: [] as string[]
  });
  const [formSaving, setFormSaving] = useState(false);
  const [formError, setFormError] = useState("");

  // Deletion state
  const [agreementToDelete, setAgreementToDelete] = useState<any>(null);

  // Batch reversion state
  const [revertingBatchId, setRevertingBatchId] = useState<string | null>(null);

  const fetchAgreements = async () => {
    try {
      const res = await fetch("/api/agreements");
      if (res.ok) setAgreements(await res.json());
    } catch (error) {
      console.error("Error al cargar convenios:", error);
    }
  };

  const fetchBatches = async () => {
    try {
      const res = await fetch("/api/assignments/batches");
      if (res.ok) setBatches(await res.json());
    } catch (error) {
      console.error("Error al cargar lotes de asignación:", error);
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

  const loadData = async () => {
    setLoading(true);
    await Promise.all([fetchAgreements(), fetchBatches(), fetchUsers()]);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  // Filter agreements
  const filteredAgreements = agreements.filter((a) => {
    const q = searchQuery.toLowerCase();
    return (
      a.name.toLowerCase().includes(q) ||
      (a.code || "").toLowerCase().includes(q) ||
      (a.description || "").toLowerCase().includes(q)
    );
  });

  // Filter batches
  const filteredBatches = batches.filter((b) => {
    const q = searchQuery.toLowerCase();
    return (
      b.name.toLowerCase().includes(q) ||
      b.reason.toLowerCase().includes(q) ||
      (b.createdBy?.name || "").toLowerCase().includes(q)
    );
  });

  // Open Create Agreement
  const openCreateAgreement = () => {
    setEditingAgreement(null);
    setAgreementForm({
      name: "",
      code: "",
      description: "",
      status: "Activo",
      userIds: []
    });
    setFormError("");
    setShowAgreementModal(true);
  };

  // Open Edit Agreement
  const openEditAgreement = (agg: any) => {
    setEditingAgreement(agg);
    setAgreementForm({
      name: agg.name,
      code: agg.code || "",
      description: agg.description || "",
      status: agg.status,
      userIds: agg.visibilities ? agg.visibilities.map((u: any) => u.id) : []
    });
    setFormError("");
    setShowAgreementModal(true);
  };

  // Submit Agreement Form
  const handleSubmitAgreement = async () => {
    if (!agreementForm.name.trim()) {
      setFormError("El nombre del convenio es requerido");
      return;
    }

    setFormSaving(true);
    setFormError("");
    try {
      const url = editingAgreement ? `/api/agreements/${editingAgreement.id}` : "/api/agreements";
      const method = editingAgreement ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: agreementForm.name.trim(),
          code: agreementForm.code.trim() || null,
          description: agreementForm.description.trim() || null,
          status: agreementForm.status,
          userIds: agreementForm.userIds
        }),
      });

      if (res.ok) {
        await fetchAgreements();
        setShowAgreementModal(false);
      } else {
        const err = await res.json();
        setFormError(err.error || "Error al guardar el convenio");
      }
    } catch (error) {
      setFormError("Error de conexión con el servidor");
    } finally {
      setFormSaving(false);
    }
  };

  // Revert Batch
  const handleRevertBatch = async (batchId: string, reason: string) => {
    if (!confirm(`¿Estás seguro de que deseas revertir el lote de asignación: "${reason}"?\nEsta acción devolverá todos los clientes de este lote a sus ejecutivos anteriores.`)) {
      return;
    }

    setRevertingBatchId(batchId);
    try {
      const res = await fetch(`/api/assignments/batches/${batchId}/revert`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(authUser?.id && { "x-user-id": authUser.id })
        }
      });

      if (res.ok) {
        await Promise.all([fetchBatches(), fetchAgreements()]);
        alert("Lote revertido exitosamente.");
      } else {
        const err = await res.json().catch(() => ({}));
        alert(err.error || "Error al revertir el lote");
      }
    } catch {
      alert("Error al conectar con el servidor.");
    } finally {
      setRevertingBatchId(null);
    }
  };

  // Toggle user visibility selections
  const toggleUserSelection = (userId: string) => {
    setAgreementForm(prev => {
      const exists = prev.userIds.includes(userId);
      const nextUserIds = exists 
        ? prev.userIds.filter(id => id !== userId)
        : [...prev.userIds, userId];
      return { ...prev, userIds: nextUserIds };
    });
  };

  // Stats calculation
  const totalClientsInAgreements = agreements.reduce((a, b) => a + (b.clientCount || 0), 0);
  const activeAgreementsCount = agreements.filter(a => a.status === "Activo").length;
  const activeBatchesCount = batches.filter(b => b.status === "active").length;

  return (
    <div className="space-y-6 animate-in fade-in">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold text-white tracking-tight flex items-center gap-3">
            <Building2 className="text-corporate-blue w-7 h-7" />
            Convenios y Asignaciones
          </h2>
          <p className="text-slate-400 mt-1">Gestiona acuerdos comerciales compartidos y traspasos de ejecutivos</p>
        </div>
        {activeSubTab === "agreements" && (
          <button
            type="button"
            onClick={openCreateAgreement}
            className="px-5 py-2.5 bg-corporate-blue hover:bg-corporate-blueDark text-white rounded-lg font-medium shadow-[0_0_15px_rgba(0,77,230,0.4)] transition-all flex items-center gap-2 self-start md:self-auto cursor-pointer"
          >
            <Plus className="w-5 h-5" />
            Nuevo Convenio
          </button>
        )}
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-slate-900/50 backdrop-blur-xl border border-dark-border rounded-xl p-5">
          <span className="text-slate-400 text-xs font-medium uppercase tracking-wider block mb-1">
            Clientes en Convenios
          </span>
          <span className="text-3xl font-bold text-corporate-blue">{totalClientsInAgreements.toLocaleString()}</span>
        </div>
        <div className="bg-slate-900/50 backdrop-blur-xl border border-dark-border rounded-xl p-5">
          <span className="text-slate-400 text-xs font-medium uppercase tracking-wider block mb-1">
            Convenios Activos
          </span>
          <span className="text-3xl font-semibold text-white">
            {activeAgreementsCount} <span className="text-xs text-slate-500 font-normal">de {agreements.length}</span>
          </span>
        </div>
        <div className="bg-slate-900/50 backdrop-blur-xl border border-dark-border rounded-xl p-5 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-12 h-12 bg-corporate-orange/10 rounded-bl-full" />
          <span className="text-corporate-orange text-xs font-medium uppercase tracking-wider block mb-1">
            Lotes Temporales Activos
          </span>
          <span className="text-3xl font-semibold text-white">{activeBatchesCount}</span>
        </div>
      </div>

      {/* Sub-Tab Navigation */}
      <div className="flex border-b border-dark-border gap-2">
        <button
          onClick={() => { setActiveSubTab("agreements"); setSearchQuery(""); }}
          className={`px-4 py-2.5 font-semibold text-sm transition-all border-b-2 cursor-pointer ${
            activeSubTab === "agreements"
              ? "border-corporate-blue text-corporate-blue"
              : "border-transparent text-slate-400 hover:text-slate-200"
          }`}
        >
          Convenios Comerciales
        </button>
        <button
          onClick={() => { setActiveSubTab("batches"); setSearchQuery(""); }}
          className={`px-4 py-2.5 font-semibold text-sm transition-all border-b-2 cursor-pointer ${
            activeSubTab === "batches"
              ? "border-corporate-blue text-corporate-blue"
              : "border-transparent text-slate-400 hover:text-slate-200"
          }`}
        >
          Auditoría de Reasignaciones (Lotes)
        </button>
      </div>

      {/* Search and Filters */}
      <div className="bg-glass-gradient backdrop-blur-xl border border-dark-border rounded-2xl shadow-glass overflow-hidden">
        <div className="p-4 border-b border-dark-border flex flex-col sm:flex-row gap-3 justify-between items-center bg-dark-surface/50">
          <div className="relative w-full sm:w-[380px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-5 h-5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={activeSubTab === "agreements" ? "Buscar convenio, código..." : "Buscar lote, motivo, creador..."}
              className="w-full bg-slate-900/50 border border-dark-border rounded-lg pl-10 pr-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all placeholder:text-slate-500 text-sm"
            />
          </div>
          <span className="text-sm text-slate-400 shrink-0">
            {activeSubTab === "agreements"
              ? `${filteredAgreements.length} de ${agreements.length} convenios`
              : `${filteredBatches.length} de ${batches.length} lotes`}
          </span>
        </div>

        {/* Tab 1: Agreements Content */}
        {activeSubTab === "agreements" && (
          <div className="overflow-x-auto min-h-[300px]">
            {loading ? (
              <div className="p-12 text-center text-slate-500">Cargando convenios...</div>
            ) : filteredAgreements.length === 0 ? (
              <div className="py-16 text-center text-slate-500">
                <Building2 className="w-10 h-10 mx-auto mb-2 opacity-30 text-corporate-blue" />
                <p className="font-semibold text-sm">Sin convenios para mostrar</p>
                {searchQuery && <p className="text-xs mt-1">Prueba redefiniendo los términos de búsqueda</p>}
              </div>
            ) : (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-dark-border bg-slate-900/40 text-xs font-medium uppercase tracking-wider text-slate-400">
                    <th className="px-6 py-4">Nombre de Convenio</th>
                    <th className="px-6 py-4">Código</th>
                    <th className="px-6 py-4">Descripción</th>
                    <th className="px-6 py-4 text-center">Estado</th>
                    <th className="px-6 py-4 text-center">Clientes</th>
                    <th className="px-6 py-4">Ejecutivos con Acceso</th>
                    <th className="px-6 py-4 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-dark-border text-slate-300 text-sm">
                  {filteredAgreements.map((agg) => (
                    <tr key={agg.id} className="hover:bg-dark-surface/40 transition-colors group">
                      <td className="px-6 py-4 font-bold text-white">{agg.name}</td>
                      <td className="px-6 py-4 font-mono text-xs text-corporate-blue font-bold">{agg.code || "—"}</td>
                      <td className="px-6 py-4 text-slate-400 max-w-[200px] truncate" title={agg.description}>{agg.description || "—"}</td>
                      <td className="px-6 py-4 text-center">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold border ${
                          agg.status === "Activo"
                            ? "bg-green-500/10 text-green-400 border-green-500/20"
                            : "bg-slate-800 text-slate-400 border-slate-700"
                        }`}>
                          {agg.status}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-center font-semibold text-white">{agg.clientCount}</td>
                      <td className="px-6 py-4">
                        <div className="flex flex-wrap gap-1 max-w-[250px]">
                          {agg.visibilities && agg.visibilities.length > 0 ? (
                            agg.visibilities.map((u: any) => (
                              <span key={u.id} className="px-2 py-0.5 rounded bg-slate-850 border border-dark-border text-[11px] text-slate-300" title={`${u.name} (${u.role})`}>
                                {u.name.split(" ")[0]}
                              </span>
                            ))
                          ) : (
                            <span className="text-xs text-corporate-orange font-semibold flex items-center gap-1">
                              <AlertTriangle className="w-3 h-3" /> Privado de Jefaturas
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => openEditAgreement(agg)}
                            className="p-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg transition-all cursor-pointer text-corporate-blue"
                            title="Editar convenio"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setAgreementToDelete(agg)}
                            className="p-2 bg-slate-800 hover:bg-red-500/15 border border-slate-700 hover:border-red-500/30 rounded-lg transition-all cursor-pointer text-red-400"
                            title="Eliminar convenio"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* Tab 2: Batches Content */}
        {activeSubTab === "batches" && (
          <div className="overflow-x-auto min-h-[300px]">
            {loading ? (
              <div className="p-12 text-center text-slate-500">Cargando lotes...</div>
            ) : filteredBatches.length === 0 ? (
              <div className="py-16 text-center text-slate-500">
                <History className="w-10 h-10 mx-auto mb-2 opacity-30 text-corporate-blue" />
                <p className="font-semibold text-sm">Sin registros de reasignación</p>
                {searchQuery && <p className="text-xs mt-1">Prueba redefiniendo los términos de búsqueda</p>}
              </div>
            ) : (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-dark-border bg-slate-900/40 text-xs font-medium uppercase tracking-wider text-slate-400">
                    <th className="px-6 py-4">Fecha</th>
                    <th className="px-6 py-4">Lote / Motivo</th>
                    <th className="px-6 py-4">Autor</th>
                    <th className="px-6 py-4 text-center">Clientes</th>
                    <th className="px-6 py-4 text-center">Estado</th>
                    <th className="px-6 py-4">Expiración</th>
                    <th className="px-6 py-4 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-dark-border text-slate-300 text-sm">
                  {filteredBatches.map((batch) => {
                    const isReverted = batch.status === "reverted";
                    const isTemporary = !!batch.expiresAt;
                    const isExpired = isTemporary && new Date(batch.expiresAt) < new Date();
                    
                    return (
                      <tr key={batch.id} className="hover:bg-dark-surface/40 transition-colors">
                        <td className="px-6 py-4 text-xs text-slate-400">
                          {new Date(batch.createdAt).toLocaleString("es-CL", {
                            day: "2-digit",
                            month: "2-digit",
                            year: "numeric",
                            hour: "2-digit",
                            minute: "2-digit"
                          })}
                        </td>
                        <td className="px-6 py-4">
                          <p className="font-bold text-white truncate max-w-[250px]">{batch.name}</p>
                          <p className="text-xs text-slate-500 mt-0.5 truncate max-w-[250px]">{batch.reason}</p>
                        </td>
                        <td className="px-6 py-4">
                          <p className="font-medium text-white">{batch.createdBy?.name || "Sistema"}</p>
                          <p className="text-xs text-slate-500">{batch.createdBy?.email || ""}</p>
                        </td>
                        <td className="px-6 py-4 text-center font-bold text-white">{batch.clientCount}</td>
                        <td className="px-6 py-4 text-center">
                          <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold border ${
                            isReverted
                              ? "bg-red-500/10 text-red-400 border-red-500/20"
                              : "bg-green-500/10 text-green-400 border-green-500/20"
                          }`}>
                            {isReverted ? "Revertido" : "Activo"}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          {isTemporary ? (
                            <div className="flex flex-col gap-0.5">
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold uppercase bg-corporate-blue/15 text-corporate-blue border border-corporate-blue/30 w-fit">
                                Temporal
                              </span>
                              <span className={`text-xs font-medium ${isExpired && !isReverted ? "text-corporate-orange" : "text-slate-400"}`}>
                                Vence: {new Date(batch.expiresAt).toLocaleDateString("es-CL")}
                              </span>
                              {isExpired && !isReverted && (
                                <span className="text-[10px] text-corporate-orange flex items-center gap-1 font-semibold">
                                  <AlertTriangle className="w-3 h-3 shrink-0" /> Expirado (Pendiente revertir)
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-xs text-slate-500">Definitivo</span>
                          )}
                        </td>
                        <td className="px-6 py-4 text-right">
                          {!isReverted ? (
                            <button
                              type="button"
                              onClick={() => handleRevertBatch(batch.id, batch.reason)}
                              disabled={revertingBatchId === batch.id}
                              className="px-3 py-1.5 bg-slate-800 hover:bg-red-500/15 border border-slate-700 hover:border-red-500/30 text-xs font-semibold text-red-400 hover:text-red-300 rounded-lg transition-all flex items-center gap-1.5 ml-auto cursor-pointer disabled:opacity-50"
                            >
                              <ArrowRightLeft className="w-3.5 h-3.5" />
                              {revertingBatchId === batch.id ? "Revirtiendo..." : "Revertir"}
                            </button>
                          ) : (
                            <span className="text-xs text-slate-500 flex items-center justify-end gap-1.5">
                              <CheckCircle2 className="w-3.5 h-3.5 text-slate-600" /> Reversión registrada
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        )}
      </div>

      {/* Create / Edit Agreement Modal */}
      {showAgreementModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="bg-dark-surface border border-dark-border rounded-2xl p-6 w-full max-w-xl shadow-2xl animate-in zoom-in-95 duration-200 overflow-hidden flex flex-col max-h-[90vh]">
            <div className="flex items-center justify-between mb-6 shrink-0">
              <h3 className="text-xl font-semibold text-white flex items-center gap-2">
                <Building2 className="w-5 h-5 text-corporate-blue" />
                {editingAgreement ? "Editar Convenio Comercial" : "Nuevo Convenio Comercial"}
              </h3>
              <button type="button" onClick={() => setShowAgreementModal(false)} className="text-slate-400 hover:text-white transition-colors cursor-pointer" title="Cerrar">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4 overflow-y-auto custom-scrollbar flex-1 pr-1">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-1.5 block">Nombre del Convenio *</label>
                  <input
                    type="text"
                    value={agreementForm.name}
                    onChange={(e) => setAgreementForm({ ...agreementForm, name: e.target.value })}
                    placeholder="Ej: Convenio Caja Los Andes"
                    className="w-full bg-dark-bg border border-dark-border rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all text-sm"
                  />
                </div>

                <div>
                  <label className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-1.5 block">Código de Convenio (opcional)</label>
                  <input
                    type="text"
                    value={agreementForm.code}
                    onChange={(e) => setAgreementForm({ ...agreementForm, code: e.target.value.toUpperCase() })}
                    placeholder="Ej: CLA-2026"
                    className="w-full bg-dark-bg border border-dark-border rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all text-sm font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-1.5 block">Descripción</label>
                <textarea
                  value={agreementForm.description}
                  onChange={(e) => setAgreementForm({ ...agreementForm, description: e.target.value })}
                  placeholder="Detalles sobre tasas especiales, coberturas o restricciones..."
                  rows={2}
                  className="w-full bg-dark-bg border border-dark-border rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all text-sm"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-1.5 block">Estado *</label>
                <select
                  value={agreementForm.status}
                  onChange={(e) => setAgreementForm({ ...agreementForm, status: e.target.value })}
                  className="w-full bg-dark-bg border border-dark-border rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all text-sm"
                >
                  <option value="Activo">Activo</option>
                  <option value="Inactivo">Inactivo</option>
                </select>
              </div>

              {/* Visibilities Checklist */}
              <div className="space-y-2">
                <label className="text-xs font-medium text-slate-400 uppercase tracking-wider block flex items-center gap-1.5">
                  Ejecutivos con Acceso Autorizado (Visibilidad)
                </label>
                <p className="text-[11px] text-slate-500">
                  Selecciona qué ejecutivos y KAMs podrán ver y registrar clientes bajo este convenio. Si no se selecciona ninguno, el convenio quedará restringido a Jefaturas y Administradores.
                </p>
                <div className="border border-dark-border rounded-xl p-3 grid grid-cols-1 sm:grid-cols-2 gap-2 bg-dark-bg max-h-[180px] overflow-y-auto custom-scrollbar">
                  {users
                    .filter((u) => u.status === "Activo")
                    .map((u) => {
                      const isSelected = agreementForm.userIds.includes(u.id);
                      return (
                        <label
                          key={u.id}
                          className="flex items-center gap-2.5 p-2 rounded-lg hover:bg-slate-800/40 cursor-pointer transition-colors text-slate-300 hover:text-white"
                        >
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleUserSelection(u.id)}
                            className="w-4 h-4 accent-corporate-blue cursor-pointer"
                          />
                          <div className="text-xs min-w-0">
                            <p className="font-semibold truncate">{u.name}</p>
                            <p className="text-[10px] text-slate-500 truncate">{u.role}{u.branch ? ` · ${u.branch}` : ""}</p>
                          </div>
                        </label>
                      );
                    })}
                </div>
              </div>

              {formError && <p className="text-sm text-red-400 font-medium">{formError}</p>}
            </div>

            <div className="flex justify-end gap-3 mt-6 shrink-0 pt-4 border-t border-dark-border">
              <button type="button" onClick={() => setShowAgreementModal(false)} className="px-4 py-2 text-sm text-slate-400 hover:text-white transition-colors cursor-pointer">
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleSubmitAgreement}
                disabled={formSaving}
                className="px-5 py-2 bg-corporate-blue hover:bg-corporate-blueDark text-white rounded-lg font-medium transition-all disabled:opacity-50 cursor-pointer text-sm"
              >
                {formSaving ? "Guardando..." : editingAgreement ? "Guardar Cambios" : "Crear Convenio"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Agreement Modal */}
      <DeletionRequestModal
        isOpen={!!agreementToDelete}
        onClose={() => setAgreementToDelete(null)}
        targetType="Agreement"
        targetIds={agreementToDelete ? [agreementToDelete.id] : []}
        targetLabel={agreementToDelete ? `Convenio: ${agreementToDelete.name}` : ""}
        onSuccess={() => { setAgreementToDelete(null); fetchAgreements(); }}
      />
    </div>
  );
}
