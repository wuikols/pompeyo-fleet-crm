"use client";

import { useState } from "react";
import { Wrench, Search, AlertTriangle, CheckCircle, Clock, Plus, X, Flame } from "lucide-react";

const initialServices = [
  { id: "SVC-001", client: "Constructora Andes S.A.", vehicle: "Chevrolet Silverado", vin: "1G1CV1E...", type: "Mantención 10.000km", date: "16 May 2026", taller: "Taller Central", status: "Agendado", urgent: false, assigned: "Taller Central" },
  { id: "SVC-002", client: "Rent-a-Car Pacífico", vehicle: "Nissan Navara", vin: "3N6CD0...", type: "Garantía - Motor", date: "14 May 2026", taller: "Taller Norte", status: "En Taller", urgent: true, assigned: "Taller Norte" },
  { id: "SVC-003", client: "Logística del Sur", vehicle: "Ford Transit", vin: "WF0YX...", type: "Mantención 50.000km", date: "10 May 2026", taller: "Taller Central", status: "Completado", urgent: false, assigned: "Taller Central" },
  { id: "SVC-004", client: "Minera Express", vehicle: "Peugeot Partner", vin: "VF3EJ...", type: "Revisión Frenos", date: "15 May 2026", taller: "Taller Norte", status: "En Taller", urgent: false, assigned: "Taller Norte" },
  { id: "SVC-005", client: "Grupo Salud Clínicas", vehicle: "Toyota Hilux", vin: "MROBJ...", type: "Cambio Aceite", date: "20 May 2026", taller: "Taller Central", status: "Agendado", urgent: false, assigned: "Taller Central" },
  { id: "SVC-006", client: "TeleCom Andina S.A.", vehicle: "Mitsubishi L200", vin: "JMBLY...", type: "Garantía - Eléctrico", date: "13 May 2026", taller: "Taller Sur", status: "Completado", urgent: false, assigned: "Taller Sur" },
  { id: "SVC-007", client: "Agrícola Los Pinos", vehicle: "Ford Ranger", vin: "6FPPX...", type: "Revisión Suspensión", date: "22 May 2026", taller: "Taller Sur", status: "Agendado", urgent: true, assigned: "Taller Sur" },
];

const statusConfig: Record<string, { bg: string; text: string; border: string; icon: React.ElementType }> = {
  Completado: { bg: "bg-green-500/10", text: "text-green-400", border: "border-green-500/20", icon: CheckCircle },
  "En Taller": { bg: "bg-orange-500/10", text: "text-orange-400", border: "border-orange-500/20", icon: Wrench },
  Agendado: { bg: "bg-corporate-blue/10", text: "text-corporate-blue", border: "border-corporate-blue/20", icon: Clock },
};

const emptyForm = { client: "", vehicle: "", vin: "", type: "", date: "", taller: "", urgent: false };

export default function PostventaPage() {
  const [services, setServices] = useState(initialServices);
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("Todos");
  const [filterTaller, setFilterTaller] = useState("Todos");
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState(emptyForm);

  const talleres = ["Todos", ...Array.from(new Set(services.map((s) => s.taller))).sort()];

  const filtered = services.filter((s) => {
    const q = search.toLowerCase();
    const matchSearch = s.client.toLowerCase().includes(q) || s.id.toLowerCase().includes(q) || s.vehicle.toLowerCase().includes(q);
    const matchStatus = filterStatus === "Todos" || s.status === filterStatus;
    const matchTaller = filterTaller === "Todos" || s.taller === filterTaller;
    return matchSearch && matchStatus && matchTaller;
  });

  const handleAdd = () => {
    if (!form.client || !form.vehicle || !form.type) return;
    const id = `SVC-${String(services.length + 1).padStart(3, "0")}`;
    setServices([...services, { id, ...form, status: "Agendado", assigned: form.taller || "Por asignar" }]);
    setShowModal(false);
    setForm(emptyForm);
  };

  const stats = {
    enTaller: services.filter((s) => s.status === "En Taller").length,
    agendados: services.filter((s) => s.status === "Agendado").length,
    completados: services.filter((s) => s.status === "Completado").length,
    urgentes: services.filter((s) => s.urgent).length,
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold text-white tracking-tight flex items-center gap-3">
            <Wrench className="text-corporate-blue w-8 h-8" />
            Servicio y Postventa
          </h1>
          <p className="text-slate-400 mt-1">Seguimiento de mantenciones, garantías y reparaciones de flotas</p>
        </div>
        <button type="button" onClick={() => setShowModal(true)} className="px-5 py-2.5 bg-corporate-blue hover:bg-corporate-blueDark text-white rounded-lg font-medium shadow-[0_0_15px_rgba(0,77,230,0.4)] transition-all flex items-center gap-2 self-start md:self-auto">
          <Plus className="w-5 h-5" />
          Nuevo Ticket
        </button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "En Taller", value: stats.enTaller, color: "text-orange-400", border: "border-orange-500/20" },
          { label: "Agendados", value: stats.agendados, color: "text-corporate-blue", border: "border-corporate-blue/20" },
          { label: "Completados", value: stats.completados, color: "text-green-400", border: "border-green-500/20" },
          { label: "Casos Urgentes", value: stats.urgentes, color: "text-red-400", border: "border-red-500/20" },
        ].map((k) => (
          <div key={k.label} className={`bg-dark-surface rounded-xl p-4 border ${k.border}`}>
            <p className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-1">{k.label}</p>
            <p className={`text-2xl font-semibold ${k.color}`}>{k.value}</p>
          </div>
        ))}
      </div>

      <div className="bg-glass-gradient backdrop-blur-xl border border-dark-border rounded-2xl shadow-glass overflow-hidden">
        <div className="p-4 border-b border-dark-border flex flex-col sm:flex-row gap-3 justify-between items-center bg-dark-surface/50">
          <div className="relative w-full sm:w-[340px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-5 h-5" />
            <input title="Buscar tickets" type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar por cliente, vehículo o ticket..." className="w-full bg-slate-900/50 border border-dark-border rounded-lg pl-10 pr-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all placeholder:text-slate-500" />
          </div>
          <div className="flex gap-2 flex-wrap">
            <select title="Filtrar por taller" value={filterTaller} onChange={(e) => setFilterTaller(e.target.value)} className="bg-dark-bg border border-dark-border rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all">
              {talleres.map((t) => <option key={t}>{t}</option>)}
            </select>
            {["Todos", "Agendado", "En Taller", "Completado"].map((s) => (
              <button key={s} type="button" onClick={() => setFilterStatus(s)} className={`px-3 py-2 rounded-lg text-xs font-bold transition-colors border ${filterStatus === s ? "bg-corporate-blue text-white border-transparent" : "border-dark-border text-slate-400 hover:text-white"}`}>
                {s}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto min-h-[300px]">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-dark-border bg-slate-900/40 text-xs font-medium uppercase tracking-wider text-slate-400">
                <th className="px-6 py-4">Ticket</th>
                <th className="px-6 py-4">Cliente / Vehículo</th>
                <th className="px-6 py-4">Tipo Servicio</th>
                <th className="px-6 py-4">Taller</th>
                <th className="px-6 py-4">Fecha</th>
                <th className="px-6 py-4">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-dark-border text-slate-300">
              {filtered.map((svc) => {
                const sc = statusConfig[svc.status];
                const Icon = sc.icon;
                return (
                  <tr key={svc.id} className={`hover:bg-dark-surface/40 transition-colors group ${svc.urgent ? "bg-red-950/5" : ""}`}>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-white group-hover:text-corporate-blue transition-colors font-mono text-sm cursor-pointer">{svc.id}</span>
                        {svc.urgent && (
                          <span className="flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-red-500/10 text-red-400 border border-red-500/20">
                            <Flame className="w-3 h-3" /> Urgente
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <p className="font-bold text-white">{svc.client}</p>
                      <p className="text-sm text-slate-500">{svc.vehicle} • VIN: {svc.vin}</p>
                    </td>
                    <td className="px-6 py-4 font-medium">{svc.type}</td>
                    <td className="px-6 py-4 text-sm text-slate-400">{svc.taller}</td>
                    <td className="px-6 py-4 text-sm">{svc.date}</td>
                    <td className="px-6 py-4">
                      <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold tracking-wide flex items-center gap-1.5 w-max border ${sc.bg} ${sc.text} ${sc.border}`}>
                        <Icon className="w-3.5 h-3.5" />
                        {svc.status}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="px-6 py-3 text-sm text-slate-500 border-t border-dark-border flex justify-between items-center">
          <span>Mostrando {filtered.length} de {services.length} tickets</span>
          {stats.urgentes > 0 && (
            <span className="flex items-center gap-1.5 text-red-400 text-xs font-medium">
              <AlertTriangle className="w-3.5 h-3.5" /> {stats.urgentes} casos urgentes
            </span>
          )}
        </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="bg-dark-surface border border-dark-border rounded-2xl p-6 w-full max-w-md shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-semibold text-white flex items-center gap-2"><Wrench className="w-5 h-5 text-corporate-blue" /> Nuevo Ticket Postventa</h3>
              <button type="button" onClick={() => setShowModal(false)} className="text-slate-400 hover:text-white" title="Cerrar"><X className="w-5 h-5" /></button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-1.5 block">Cliente *</label>
                <input title="Cliente" type="text" value={form.client} onChange={(e) => setForm({ ...form, client: e.target.value })} placeholder="Nombre del cliente" className="w-full bg-dark-bg border border-dark-border rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-1.5 block">Vehículo *</label>
                  <input title="Vehículo" type="text" value={form.vehicle} onChange={(e) => setForm({ ...form, vehicle: e.target.value })} placeholder="Marca y modelo" className="w-full bg-dark-bg border border-dark-border rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all" />
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-1.5 block">VIN</label>
                  <input title="VIN del vehículo" type="text" value={form.vin} onChange={(e) => setForm({ ...form, vin: e.target.value })} placeholder="Parcial o completo" className="w-full bg-dark-bg border border-dark-border rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all" />
                </div>
              </div>
              <div>
                <label className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-1.5 block">Tipo de Servicio *</label>
                <select title="Tipo de servicio" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} className="w-full bg-dark-bg border border-dark-border rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all">
                  <option value="">Seleccionar tipo...</option>
                  <option>Mantención 5.000km</option>
                  <option>Mantención 10.000km</option>
                  <option>Mantención 50.000km</option>
                  <option>Garantía - Motor</option>
                  <option>Garantía - Eléctrico</option>
                  <option>Revisión Frenos</option>
                  <option>Revisión Suspensión</option>
                  <option>Cambio Aceite</option>
                  <option>Otro</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-1.5 block">Fecha</label>
                  <input title="Fecha del servicio" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className="w-full bg-dark-bg border border-dark-border rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all" />
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-1.5 block">Taller</label>
                  <select title="Taller asignado" value={form.taller} onChange={(e) => setForm({ ...form, taller: e.target.value })} className="w-full bg-dark-bg border border-dark-border rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all">
                    <option value="">Seleccionar...</option>
                    <option>Taller Central</option>
                    <option>Taller Norte</option>
                    <option>Taller Sur</option>
                  </select>
                </div>
              </div>
              <label className="flex items-center gap-3 cursor-pointer">
                <input type="checkbox" checked={form.urgent} onChange={(e) => setForm({ ...form, urgent: e.target.checked })} className="w-4 h-4 rounded border-slate-700 bg-slate-900 text-red-500 focus:ring-red-500" />
                <span className="text-sm font-medium text-red-400 flex items-center gap-1.5"><Flame className="w-4 h-4" /> Marcar como urgente</span>
              </label>
            </div>
            <div className="flex justify-end gap-3 mt-6">
              <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 text-sm text-slate-400 hover:text-white transition-colors">Cancelar</button>
              <button type="button" onClick={handleAdd} disabled={!form.client || !form.vehicle || !form.type} className="px-5 py-2 bg-corporate-blue hover:bg-corporate-blueDark text-white rounded-lg font-medium transition-all disabled:opacity-50 disabled:cursor-not-allowed">
                Crear Ticket
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
