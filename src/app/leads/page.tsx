"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  Inbox, Search, Filter, RefreshCw, CheckCircle, XCircle, Trash2,
  Loader2, Building2, ExternalLink, Mail, Phone, Calendar, User, Link as LinkIcon, AlertCircle
} from "lucide-react";
import NewClientModal from "@/components/NewClientModal";
import { useAuth } from "@/context/AuthContext";
import { supabase } from "@/lib/supabase";

type Lead = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  rut: string | null;
  source: string;
  campaign: string | null;
  interest: string | null;
  message: string | null;
  status: string;
  clientId: string | null;
  client?: {
    id: string;
    name: string;
    rut: string | null;
  } | null;
  createdAt: string;
  updatedAt: string;
  // Campos referidos:
  externalId?: string | null;
  vehiclePatente?: string | null;
  vehicleBrand?: string | null;
  vehicleModel?: string | null;
  vehicleYear?: number | null;
  vehicleVin?: string | null;
  vehicleColor?: string | null;
  vehicleMileage?: number | null;
  serviceNotes?: string | null;
  serviceEmployeeName?: string | null;
  serviceEmployeeEmail?: string | null;
  assignedSalespersonName?: string | null;
  assignedSalespersonEmail?: string | null;
  referralStatus?: string | null;
};

export default function LeadsPage() {
  const { user } = useAuth();
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterSource, setFilterSource] = useState("Todos");
  const [filterStatus, setFilterStatus] = useState("Todos");
  const [toast, setToast] = useState<{ type: "ok" | "err"; msg: string } | null>(null);

  // Estados para vinculación y creación de clientes
  const [isClientModalOpen, setIsClientModalOpen] = useState(false);
  const [selectedLeadForClient, setSelectedLeadForClient] = useState<Lead | null>(null);
  
  // Buscar cliente existente
  const [isLinkModalOpen, setIsLinkModalOpen] = useState(false);
  const [selectedLeadForLink, setSelectedLeadForLink] = useState<Lead | null>(null);
  const [clients, setClients] = useState<any[]>([]);
  const [clientsLoading, setClientsLoading] = useState(false);
  const [clientSearchQuery, setClientSearchQuery] = useState("");

  const showToast = (type: "ok" | "err", msg: string) => {
    setToast({ type, msg });
    setTimeout(() => setToast(null), 4000);
  };

  const fetchLeads = async () => {
    try {
      const res = await fetch("/api/leads");
      if (res.ok) {
        const data = await res.json();
        setLeads(data);
      } else {
        const err = await res.json();
        showToast("err", err.error || "Error al cargar leads");
      }
    } catch {
      showToast("err", "Error de red al cargar leads");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchLeads();
    
    // Suscribirse a cambios en tiempo real desde Supabase
    const channel = supabase
      .channel('leads-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'Lead' }, (payload) => {
        // Refetch de la lista cuando hay un cambio en la tabla
        fetchLeads();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const handleRefresh = async () => {
    setRefreshing(true);
    await fetchLeads();
  };

  const handleUpdateStatus = async (id: string, newStatus: string) => {
    try {
      const res = await fetch(`/api/leads/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      if (res.ok) {
        showToast("ok", `Lead marcado como ${newStatus}`);
        fetchLeads();
      } else {
        showToast("err", "Error al actualizar estado");
      }
    } catch {
      showToast("err", "Error al conectar con el servidor");
    }
  };

  const handleUpdateReferralStatus = async (id: string, newStatus: string) => {
    const note = prompt("Ingrese una nota opcional para esta actualización de estado:");
    if (note === null) return; // cancelado por el usuario

    try {
      const res = await fetch(`/api/referrals/${id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus, note }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.queued) {
          showToast("ok", "Estado actualizado localmente (sincronización en cola)");
        } else {
          showToast("ok", `Estado del referido actualizado a '${newStatus}'`);
        }
        fetchLeads();
      } else {
        const err = await res.json();
        showToast("err", err.error || "Error al actualizar el estado");
      }
    } catch {
      showToast("err", "Error de red al actualizar estado");
    }
  };

  const handleDeleteLead = async (id: string) => {
    if (!confirm("¿Está seguro de que desea eliminar este lead? Esta acción no se puede deshacer.")) return;
    try {
      const res = await fetch(`/api/leads/${id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        showToast("ok", "Lead eliminado correctamente");
        fetchLeads();
      } else {
        showToast("err", "Error al eliminar lead");
      }
    } catch {
      showToast("err", "Error al conectar con el servidor");
    }
  };

  // Crear cliente corporativo desde lead
  const handleOpenCreateClient = (lead: Lead) => {
    setSelectedLeadForClient(lead);
    setIsClientModalOpen(true);
  };

  const handleSaveNewClient = async (createdClient: any) => {
    if (!selectedLeadForClient) return;
    try {
      const res = await fetch(`/api/leads/${selectedLeadForClient.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: "Procesado",
          clientId: createdClient.id,
        }),
      });
      if (res.ok) {
        showToast("ok", `Cliente "${createdClient.name}" creado e indizado al lead.`);
        fetchLeads();
      } else {
        showToast("err", "Cliente creado pero falló asociar con el lead.");
      }
    } catch {
      showToast("err", "Error de comunicación tras crear cliente.");
    } finally {
      setIsClientModalOpen(false);
      setSelectedLeadForClient(null);
    }
  };

  // Vincular a cliente corporativo existente
  const handleOpenLinkClient = async (lead: Lead) => {
    setSelectedLeadForLink(lead);
    setIsLinkModalOpen(true);
    setClientsLoading(true);
    try {
      const res = await fetch("/api/clients");
      if (res.ok) {
        const data = await res.json();
        setClients(data);
      }
    } catch {
      showToast("err", "Error al cargar listado de clientes");
    } finally {
      setClientsLoading(false);
    }
  };

  const handleLinkClient = async (clientId: string, clientName: string) => {
    if (!selectedLeadForLink) return;
    try {
      const res = await fetch(`/api/leads/${selectedLeadForLink.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: "Procesado",
          clientId,
        }),
      });
      if (res.ok) {
        showToast("ok", `Lead vinculado correctamente al cliente "${clientName}"`);
        fetchLeads();
      } else {
        showToast("err", "Error al vincular cliente");
      }
    } catch {
      showToast("err", "Error al conectar con el servidor");
    } finally {
      setIsLinkModalOpen(false);
      setSelectedLeadForLink(null);
      setClientSearchQuery("");
    }
  };

  // Filtrado de Leads
  const filteredLeads = leads.filter((lead) => {
    const query = searchQuery.toLowerCase();
    const matchSearch =
      lead.name.toLowerCase().includes(query) ||
      (lead.email && lead.email.toLowerCase().includes(query)) ||
      (lead.phone && lead.phone.includes(query)) ||
      (lead.rut && lead.rut.toLowerCase().includes(query)) ||
      (lead.interest && lead.interest.toLowerCase().includes(query));

    const matchSource = filterSource === "Todos" || lead.source === filterSource;
    const matchStatus = filterStatus === "Todos" || lead.status === filterStatus;

    return matchSearch && matchSource && matchStatus;
  });

  const getSourceBadgeColor = (source: string) => {
    switch (source.toLowerCase()) {
      case "roma":
        return "bg-purple-500/10 text-purple-400 border border-purple-500/20";
      case "romia":
        return "bg-pink-500/10 text-pink-400 border border-pink-500/20";
      case "web pompeyo":
      case "www.pompeyo.cl":
        return "bg-blue-500/10 text-blue-400 border border-blue-500/20";
      case "redes sociales":
        return "bg-cyan-500/10 text-cyan-400 border border-cyan-500/20";
      case "app referidos":
      case "referidos app":
        return "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20";
      default:
        return "bg-slate-500/10 text-slate-400 border border-slate-500/20";
    }
  };

  const getStatusBadgeColor = (status: string) => {
    switch (status.toLowerCase()) {
      case "pendiente":
        return "bg-amber-500/10 text-amber-400 border border-amber-500/20";
      case "procesado":
        return "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20";
      case "rechazado":
        return "bg-red-500/10 text-red-400 border border-red-500/20";
      default:
        return "bg-slate-500/10 text-slate-400 border border-slate-500/20";
    }
  };

  // Filtrar clientes en modal de vinculación
  const filteredClients = clients.filter((c) => {
    const q = clientSearchQuery.toLowerCase();
    return (
      c.name.toLowerCase().includes(q) ||
      (c.rut && c.rut.toLowerCase().includes(q))
    );
  });

  return (
    <div className="leads-page space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-700">
      {/* Toast de notificación */}
      {toast && (
        <div className={`fixed bottom-6 right-6 z-[200] flex items-center gap-2 px-4 py-3 rounded-xl shadow-xl text-sm font-medium animate-in slide-in-from-bottom-4 ${toast.type === "ok" ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30" : "bg-red-500/20 text-red-300 border border-red-500/30"}`}>
          {toast.type === "ok" ? <CheckCircle className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
          {toast.msg}
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold text-white tracking-tight flex items-center gap-3">
            <Inbox className="text-corporate-blue w-7 h-7 sm:w-8 sm:h-8 shrink-0" />
            Bandeja de Leads
          </h1>
          <p className="text-slate-400 mt-1">Leads entrantes desde web, redes sociales, ROMA, ROMIA y app de referidos</p>
        </div>
        <button
          onClick={handleRefresh}
          disabled={refreshing}
          className="p-2.5 rounded-lg border border-dark-border bg-dark-surface text-slate-400 hover:text-white transition-colors disabled:opacity-40"
        >
          <RefreshCw className={`w-5 h-5 ${refreshing ? "animate-spin" : ""}`} />
        </button>
      </div>

      {/* Filtros */}
      <div className="bg-glass-gradient backdrop-blur-xl border border-dark-border rounded-2xl p-5 shadow-glass grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Buscador */}
        <div className="relative">
          <Search className="absolute left-3 top-3 w-4 h-4 text-slate-500" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar por nombre, correo, RUT, modelo..."
            className="w-full bg-slate-900/50 border border-dark-border rounded-xl pl-9 pr-4 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-corporate-blue focus:border-transparent transition-all"
          />
        </div>

        {/* Origen */}
        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-slate-500 shrink-0" />
          <select
            value={filterSource}
            onChange={(e) => setFilterSource(e.target.value)}
            className="w-full bg-slate-900/50 border border-dark-border rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue focus:border-transparent transition-all appearance-none"
          >
            <option value="Todos">Todos los Orígenes</option>
            <option value="ROMA">ROMA</option>
            <option value="ROMIA">ROMIA</option>
            <option value="Web Pompeyo">Web Pompeyo</option>
            <option value="www.pompeyo.cl">www.pompeyo.cl</option>
            <option value="Redes Sociales">Redes Sociales</option>
            <option value="App Referidos">App Referidos</option>
          </select>
        </div>

        {/* Estado */}
        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-slate-500 shrink-0" />
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="w-full bg-slate-900/50 border border-dark-border rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue focus:border-transparent transition-all appearance-none"
          >
            <option value="Todos">Todos los Estados</option>
            <option value="Pendiente">Pendiente</option>
            <option value="Procesado">Procesado</option>
            <option value="Rechazado">Rechazado</option>
          </select>
        </div>
      </div>

      {/* Listado de Leads */}
      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 animate-spin text-corporate-blue" />
        </div>
      ) : filteredLeads.length === 0 ? (
        <div className="bg-glass-gradient backdrop-blur-xl border border-dark-border rounded-2xl p-12 text-center shadow-glass">
          <Inbox className="w-12 h-12 text-slate-600 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-white">No se encontraron leads</h3>
          <p className="text-slate-500 text-sm mt-1">Intente cambiar los filtros o busque otros términos</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {filteredLeads.map((lead) => (
            <div
              key={lead.id}
              className="bg-glass-gradient backdrop-blur-xl border border-dark-border rounded-2xl p-5 shadow-glass hover:border-corporate-blue/30 transition-all duration-300"
            >
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-2 min-w-0 flex-1">
                  {/* Fila superior: Origen, Estado y Fecha */}
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`text-[10px] font-bold px-2 py-1 rounded-md uppercase ${getSourceBadgeColor(lead.source)}`}>
                      {lead.source}
                    </span>
                    <span className={`text-[10px] font-bold px-2 py-1 rounded-md uppercase ${getStatusBadgeColor(lead.status)}`}>
                      {lead.status}
                    </span>
                    <span className="text-xs text-slate-500 flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" />
                      {new Date(lead.createdAt).toLocaleDateString("es-CL", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>

                  {/* Nombre del lead y RUT */}
                  <h3 className="text-lg font-semibold text-white tracking-tight flex items-center gap-2">
                    <User className="w-5 h-5 text-slate-400" />
                    {lead.name}
                    {lead.rut && (
                      <span className="text-xs font-normal text-slate-500 bg-slate-900 border border-dark-border px-2 py-0.5 rounded-md">
                        RUT: {lead.rut}
                      </span>
                    )}
                  </h3>

                  {/* Datos de contacto */}
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-slate-400">
                    {lead.email && (
                      <a href={`mailto:${lead.email}`} className="flex items-center gap-1.5 hover:text-white transition-colors">
                        <Mail className="w-4 h-4 text-slate-500" />
                        {lead.email}
                      </a>
                    )}
                    {lead.phone && (
                      <a href={`tel:${lead.phone}`} className="flex items-center gap-1.5 hover:text-white transition-colors">
                        <Phone className="w-4 h-4 text-slate-500" />
                        {lead.phone}
                      </a>
                    )}
                  </div>

                  {/* Detalles de interés y mensaje */}
                  {(lead.interest || lead.campaign || lead.message || lead.externalId) && (
                    <div className="bg-slate-900/40 border border-dark-border/40 rounded-xl p-3.5 mt-3 space-y-1.5 text-xs text-slate-300">
                      {lead.interest && (
                        <p>
                          <strong className="text-slate-400 font-medium">Interés:</strong> {lead.interest}
                        </p>
                      )}
                      {lead.campaign && (
                        <p>
                          <strong className="text-slate-400 font-medium">Campaña:</strong> {lead.campaign}
                        </p>
                      )}
                      {lead.message && (
                        <p className="italic">
                          &ldquo;{lead.message}&rdquo;
                        </p>
                      )}
                      {lead.externalId && (
                        <div className="border-t border-dark-border/30 pt-2 mt-2 space-y-1.5">
                          <p className="text-[10px] text-emerald-400 font-bold tracking-wider uppercase">Datos del Referido App</p>
                          {lead.vehiclePatente && (
                            <p><strong className="text-slate-400">Vehículo:</strong> {lead.vehicleBrand} {lead.vehicleModel} ({lead.vehicleYear}) - Patente: {lead.vehiclePatente} - Color: {lead.vehicleColor} - KM: {lead.vehicleMileage?.toLocaleString("es-CL")} - VIN: {lead.vehicleVin}</p>
                          )}
                          {lead.serviceEmployeeName && (
                            <p><strong className="text-slate-400">Referido por funcionario:</strong> {lead.serviceEmployeeName} ({lead.serviceEmployeeEmail})</p>
                          )}
                          {lead.assignedSalespersonName && (
                            <p><strong className="text-slate-400">Vendedor Asignado:</strong> {lead.assignedSalespersonName} ({lead.assignedSalespersonEmail})</p>
                          )}
                          <div className="flex flex-col sm:flex-row sm:items-center gap-3 mt-2 bg-slate-950/60 p-2.5 rounded-lg border border-dark-border/20">
                            <div>
                              <span className="text-[10px] text-slate-500 block uppercase font-bold">Estado en la App:</span>
                              <span className="text-xs font-bold text-white uppercase bg-emerald-500/10 border border-emerald-500/30 px-2 py-0.5 rounded-md mt-0.5 inline-block">
                                {lead.referralStatus || "new"}
                              </span>
                            </div>
                            
                            {/* Transiciones permitidas */}
                            {(() => {
                              const currentRefStatus = lead.referralStatus || "new";
                              const nextStates: Record<string, string[]> = {
                                new: ["assigned"],
                                assigned: ["contacted_quote", "lost", "cancelled"],
                                contacted_quote: ["quoted", "contacted_buy", "lost", "cancelled"],
                                quoted: ["contacted_buy", "lost", "cancelled"],
                                contacted_buy: ["purchased", "lost", "cancelled"],
                                purchased: [],
                                lost: [],
                                cancelled: [],
                              };
                              const options = nextStates[currentRefStatus] || [];
                              if (options.length === 0) return <div className="text-[10px] text-slate-500 sm:ml-auto italic">Estado terminal</div>;

                              return (
                                <div className="sm:ml-auto flex items-center gap-1.5 flex-wrap">
                                  <span className="text-[10px] text-slate-400">Avanzar a:</span>
                                  {options.map((opt) => {
                                    let btnColor = "bg-slate-800 hover:bg-slate-700 text-slate-300";
                                    let label = opt;
                                    if (opt === "contacted_quote") { label = "Contactado (Cotiz.)"; btnColor = "bg-blue-600/20 hover:bg-blue-600/30 text-blue-300 border border-blue-500/20"; }
                                    else if (opt === "quoted") { label = "Cotizado"; btnColor = "bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-300 border border-indigo-500/20"; }
                                    else if (opt === "contacted_buy") { label = "Interesado Compra"; btnColor = "bg-purple-600/20 hover:bg-purple-600/30 text-purple-300 border border-purple-500/20"; }
                                    else if (opt === "purchased") { label = "Comprado ($50k)"; btnColor = "bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/20 font-bold"; }
                                    else if (opt === "lost") { label = "Perdido"; btnColor = "bg-red-900/20 hover:bg-red-900/30 text-red-400 border border-red-800/20"; }
                                    else if (opt === "cancelled") { label = "Cancelado"; btnColor = "bg-amber-900/20 hover:bg-amber-900/30 text-amber-400 border border-amber-800/20"; }
                                    else if (opt === "assigned") { label = "Asignado"; btnColor = "bg-teal-600/20 hover:bg-teal-600/30 text-teal-300 border border-teal-500/20"; }
                                    
                                    return (
                                      <button
                                        key={opt}
                                        onClick={() => handleUpdateReferralStatus(lead.id, opt)}
                                        className={`text-[10px] font-semibold py-1 px-2 rounded-md transition-all cursor-pointer ${btnColor}`}
                                      >
                                        {label}
                                      </button>
                                    );
                                  })}
                                </div>
                              );
                            })()}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Acciones */}
                <div className="flex flex-wrap md:flex-col items-stretch justify-end gap-2 shrink-0 md:w-56">
                  {lead.status === "Pendiente" && (
                    <>
                      <button
                        onClick={() => handleOpenCreateClient(lead)}
                        className="flex items-center justify-center gap-2 text-xs font-semibold py-2.5 px-4 rounded-xl bg-corporate-blue hover:bg-corporate-blueDark text-white shadow-lg shadow-corporate-blue/20 transition-all hover:scale-[1.02]"
                      >
                        <Building2 className="w-4 h-4" />
                        Crear Cliente Corp.
                      </button>
                      <button
                        onClick={() => handleOpenLinkClient(lead)}
                        className="flex items-center justify-center gap-2 text-xs font-semibold py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-dark-border transition-all"
                      >
                        <LinkIcon className="w-4 h-4" />
                        Vincular a Existente
                      </button>
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleUpdateStatus(lead.id, "Rechazado")}
                          className="flex-1 flex items-center justify-center gap-1.5 text-xs font-medium py-2 px-3 rounded-lg border border-red-500/20 bg-red-500/10 text-red-400 hover:bg-red-500/20 transition-colors"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          Rechazar
                        </button>
                        {user?.role === "Administrador" && (
                          <button
                            onClick={() => handleDeleteLead(lead.id)}
                            className="p-2 rounded-lg border border-red-500/20 bg-red-500/10 text-red-400 hover:bg-red-500/20 transition-colors"
                            title="Eliminar Lead"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </>
                  )}

                  {lead.status === "Procesado" && (
                    <div className="space-y-2">
                      <div className="flex items-center gap-2 text-xs font-medium text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 py-2 px-3 rounded-xl justify-center">
                        <CheckCircle className="w-4 h-4" />
                        Procesado correctamente
                      </div>
                      {lead.clientId && (
                        <Link
                          href={`/clientes/${lead.clientId}`}
                          className="flex items-center justify-center gap-2 text-xs font-semibold py-2.5 px-4 rounded-xl bg-slate-900 border border-dark-border text-slate-300 hover:text-white hover:bg-slate-800 transition-colors"
                        >
                          <ExternalLink className="w-4 h-4" />
                          Ir a ficha de Cliente
                        </Link>
                      )}
                    </div>
                  )}

                  {lead.status === "Rechazado" && (
                    <div className="flex flex-col gap-2">
                      <div className="flex items-center gap-2 text-xs font-medium text-red-400 bg-red-500/10 border border-red-500/20 py-2 px-3 rounded-xl justify-center">
                        <XCircle className="w-4 h-4" />
                        Lead Rechazado
                      </div>
                      <button
                        onClick={() => handleUpdateStatus(lead.id, "Pendiente")}
                        className="text-xs text-slate-400 hover:text-white underline text-center"
                      >
                        Reestablecer a Pendiente
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal: Crear cliente corporativo desde Lead */}
      {isClientModalOpen && selectedLeadForClient && (
        <NewClientModal
          isOpen={isClientModalOpen}
          onClose={() => {
            setIsClientModalOpen(false);
            setSelectedLeadForClient(null);
          }}
          onSave={handleSaveNewClient}
          currentUserId={user?.id}
          currentUserRole={user?.role}
          initialData={{
            name: selectedLeadForClient.name,
            rut: selectedLeadForClient.rut || "",
            contacts: [
              {
                name: selectedLeadForClient.name,
                email: selectedLeadForClient.email || "",
                phone: selectedLeadForClient.phone || "",
                isPrimary: true,
                role: "Contacto desde Lead",
              },
            ],
          }}
        />
      )}

      {/* Modal: Vincular a Cliente Corporativo Existente */}
      {isLinkModalOpen && selectedLeadForLink && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => {
              setIsLinkModalOpen(false);
              setSelectedLeadForLink(null);
              setClientSearchQuery("");
            }}
          />
          
          {/* Contenido del modal */}
          <div className="relative w-full max-w-lg bg-slate-900 border border-dark-border rounded-2xl overflow-hidden shadow-glass animate-in zoom-in-95 duration-200">
            {/* Header */}
            <div className="px-5 py-4 flex items-center justify-between border-b border-dark-border">
              <h2 className="text-lg font-semibold text-white flex items-center gap-2">
                <LinkIcon className="w-5 h-5 text-corporate-blue" />
                Vincular Lead a Cliente Existente
              </h2>
              <button
                onClick={() => {
                  setIsLinkModalOpen(false);
                  setSelectedLeadForLink(null);
                  setClientSearchQuery("");
                }}
                className="text-slate-400 hover:text-white transition-colors"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            {/* Body */}
            <div className="p-5 space-y-4">
              <p className="text-xs text-slate-400">
                Seleccione el cliente corporativo de la lista para vincular a <strong className="text-white">{selectedLeadForLink.name}</strong>.
              </p>
              
              {/* Buscador */}
              <div className="relative">
                <Search className="absolute left-3 top-3 w-4 h-4 text-slate-500" />
                <input
                  type="text"
                  value={clientSearchQuery}
                  onChange={(e) => setClientSearchQuery(e.target.value)}
                  placeholder="Buscar por nombre o RUT de empresa..."
                  className="w-full bg-slate-950 border border-dark-border rounded-xl pl-9 pr-4 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all"
                />
              </div>

              {/* Listado de Clientes */}
              <div className="max-h-60 overflow-y-auto space-y-2 pr-1 scrollbar-thin">
                {clientsLoading ? (
                  <div className="flex justify-center py-8">
                    <Loader2 className="w-6 h-6 animate-spin text-corporate-blue" />
                  </div>
                ) : filteredClients.length === 0 ? (
                  <p className="text-xs text-slate-500 text-center py-6">No se encontraron clientes corporativos.</p>
                ) : (
                  filteredClients.map((c) => (
                    <button
                      key={c.id}
                      onClick={() => handleLinkClient(c.id, c.name)}
                      className="w-full text-left p-3 rounded-xl bg-slate-950/40 border border-dark-border hover:border-corporate-blue/40 hover:bg-slate-900/50 transition-all flex items-center justify-between"
                    >
                      <div>
                        <p className="text-sm font-semibold text-white">{c.name}</p>
                        <p className="text-xs text-slate-500">RUT: {c.rut || "Sin RUT"}</p>
                      </div>
                      <Building2 className="w-4 h-4 text-slate-500" />
                    </button>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
