"use client";

import { useState } from "react";
import { Truck, Search, Filter, MapPin, CalendarCheck, CheckCircle2, Clock, PackageCheck, Plus, X, AlertCircle } from "lucide-react";

const initialDeliveries = [
  { id: "ENT-2026-001", client: "Minera Express", vehicle: "Chevrolet Silverado", units: 3, date: "16 May 2026", time: "10:00", location: "Sucursal Norte", status: "Confirmada", assigned: "Juan Pérez" },
  { id: "ENT-2026-002", client: "Rent-a-Car Pacífico", vehicle: "Nissan Navara", units: 1, date: "15 May 2026", time: "15:30", location: "Bodega Central", status: "En Preparación", assigned: "María González" },
  { id: "ENT-2026-003", client: "Logística del Sur", vehicle: "Peugeot Partner", units: 5, date: "12 May 2026", time: "11:00", location: "Oficinas Cliente", status: "Entregado", assigned: "Juan Pérez" },
  { id: "ENT-2026-004", client: "Constructora Andes S.A.", vehicle: "Ford Ranger", units: 2, date: "18 May 2026", time: "09:00", location: "Obra Norte III", status: "Programada", assigned: "Maykol Ardiles" },
  { id: "ENT-2026-005", client: "Grupo Salud Clínicas", vehicle: "Volkswagen Transporter", units: 4, date: "20 May 2026", time: "14:00", location: "Clínica Las Condes", status: "Programada", assigned: "Valentina Mora" },
  { id: "ENT-2026-006", client: "Agrícola Los Pinos", vehicle: "Toyota Hilux", units: 2, date: "10 May 2026", time: "08:30", location: "Campo Los Pinos", status: "Entregado", assigned: "Juan Pérez" },
  { id: "ENT-2026-007", client: "TeleCom Andina S.A.", vehicle: "Mitsubishi L200", units: 8, date: "22 May 2026", time: "10:00", location: "Casa Matriz Telecom", status: "Confirmada", assigned: "Rodrigo Herrera" },
];

const statusConfig: Record<string, { color: string; icon: React.ElementType; bg: string }> = {
  Entregado: { color: "text-green-400 border-green-500/20", bg: "bg-green-500/10", icon: CheckCircle2 },
  Confirmada: { color: "text-corporate-blue border-corporate-blue/20", bg: "bg-corporate-blue/10", icon: CalendarCheck },
  "En Preparación": { color: "text-orange-400 border-orange-500/20", bg: "bg-orange-500/10", icon: Clock },
  Programada: { color: "text-slate-300 border-slate-500/20", bg: "bg-slate-500/10", icon: PackageCheck },
};

const emptyForm = { client: "", vehicle: "", units: "1", date: "", time: "", location: "", assigned: "" };

export default function EntregasPage() {
  const [deliveries, setDeliveries] = useState(initialDeliveries);
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("Todos");
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState(emptyForm);

  const filtered = deliveries.filter((d) => {
    const q = search.toLowerCase();
    const matchSearch = d.client.toLowerCase().includes(q) || d.id.toLowerCase().includes(q) || d.vehicle.toLowerCase().includes(q);
    const matchStatus = filterStatus === "Todos" || d.status === filterStatus;
    return matchSearch && matchStatus;
  });

  const handleAdd = () => {
    if (!form.client || !form.vehicle || !form.date) return;
    const id = `ENT-2026-${String(deliveries.length + 1).padStart(3, "0")}`;
    setDeliveries([...deliveries, { id, ...form, units: parseInt(form.units, 10) || 1, status: "Programada", assigned: form.assigned || "Sin asignar" }]);
    setShowModal(false);
    setForm(emptyForm);
  };

  const stats = {
    total: deliveries.length,
    entregadas: deliveries.filter((d) => d.status === "Entregado").length,
    confirmadas: deliveries.filter((d) => d.status === "Confirmada").length,
    preparacion: deliveries.filter((d) => d.status === "En Preparación").length,
    programadas: deliveries.filter((d) => d.status === "Programada").length,
    unidades: deliveries.reduce((a, d) => a + d.units, 0),
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold text-white tracking-tight flex items-center gap-3">
            <Truck className="text-corporate-blue w-8 h-8" />
            Entregas de Flota
          </h1>
          <p className="text-slate-400 mt-1">Coordinación y logística de entrega de vehículos vendidos</p>
        </div>
        <button type="button" onClick={() => setShowModal(true)} className="px-5 py-2.5 bg-corporate-blue hover:bg-corporate-blueDark text-white rounded-lg font-medium shadow-[0_0_15px_rgba(0,77,230,0.4)] transition-all flex items-center gap-2 self-start md:self-auto">
          <Plus className="w-5 h-5" />
          Programar Entrega
        </button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Total Entregas", value: stats.total, color: "text-white" },
          { label: "Entregadas", value: stats.entregadas, color: "text-green-400" },
          { label: "Confirmadas", value: stats.confirmadas, color: "text-corporate-blue" },
          { label: "Unidades Totales", value: stats.unidades, color: "text-corporate-orange" },
        ].map((k) => (
          <div key={k.label} className="bg-dark-surface border border-dark-border rounded-xl p-4">
            <p className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-1">{k.label}</p>
            <p className={`text-2xl font-semibold ${k.color}`}>{k.value}</p>
          </div>
        ))}
      </div>

      <div className="bg-glass-gradient backdrop-blur-xl border border-dark-border rounded-2xl shadow-glass overflow-hidden">
        <div className="p-4 border-b border-dark-border flex flex-col sm:flex-row gap-3 justify-between items-center bg-dark-surface/50">
          <div className="relative w-full sm:w-[380px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-5 h-5" />
            <input title="Buscar entregas" type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar por N° Entrega, cliente o vehículo..." className="w-full bg-slate-900/50 border border-dark-border rounded-lg pl-10 pr-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all placeholder:text-slate-500" />
          </div>
          <div className="flex gap-2 flex-wrap">
            {["Todos", "Programada", "Confirmada", "En Preparación", "Entregado"].map((s) => (
              <button key={s} type="button" onClick={() => setFilterStatus(s)} className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors border ${filterStatus === s ? "bg-corporate-blue text-white border-transparent" : "border-dark-border text-slate-400 hover:text-white"}`}>
                {s}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto min-h-[300px]">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-dark-border bg-slate-900/40 text-xs font-medium uppercase tracking-wider text-slate-400">
                <th className="px-6 py-4">N° Entrega</th>
                <th className="px-6 py-4">Cliente / Vehículo</th>
                <th className="px-6 py-4 text-center">Uds.</th>
                <th className="px-6 py-4">Fecha y Hora</th>
                <th className="px-6 py-4">Ubicación</th>
                <th className="px-6 py-4">Ejecutivo</th>
                <th className="px-6 py-4">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-dark-border text-slate-300">
              {filtered.map((d) => {
                const sc = statusConfig[d.status];
                const Icon = sc.icon;
                return (
                  <tr key={d.id} className="hover:bg-dark-surface/40 transition-colors group">
                    <td className="px-6 py-4">
                      <span className="font-bold text-white group-hover:text-corporate-blue transition-colors cursor-pointer font-mono text-sm">{d.id}</span>
                    </td>
                    <td className="px-6 py-4">
                      <p className="font-bold text-white">{d.client}</p>
                      <p className="text-sm text-slate-500">{d.vehicle}</p>
                    </td>
                    <td className="px-6 py-4 text-center">
                      <span className="font-bold text-white">{d.units}</span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2 text-slate-300">
                        <CalendarCheck className="w-4 h-4 text-corporate-blue shrink-0" />
                        <div>
                          <p className="font-medium">{d.date}</p>
                          <p className="text-xs text-slate-500">{d.time} hrs.</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-1.5 text-sm text-slate-300">
                        <MapPin className="w-4 h-4 text-slate-500 shrink-0" />
                        {d.location}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-sm text-slate-400">{d.assigned}</td>
                    <td className="px-6 py-4">
                      <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold tracking-wide flex items-center gap-1.5 w-max border ${sc.bg} ${sc.color}`}>
                        <Icon className="w-3.5 h-3.5" />
                        {d.status}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="px-6 py-3 text-sm text-slate-500 border-t border-dark-border flex justify-between">
          <span>Mostrando {filtered.length} de {deliveries.length} entregas</span>
          {stats.preparacion > 0 && (
            <span className="flex items-center gap-1.5 text-orange-400 text-xs font-medium">
              <AlertCircle className="w-3.5 h-3.5" /> {stats.preparacion} en preparación
            </span>
          )}
        </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="bg-dark-surface border border-dark-border rounded-2xl p-6 w-full max-w-md shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-semibold text-white flex items-center gap-2"><Truck className="w-5 h-5 text-corporate-blue" /> Programar Entrega</h3>
              <button type="button" onClick={() => setShowModal(false)} className="text-slate-400 hover:text-white" title="Cerrar"><X className="w-5 h-5" /></button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-1.5 block">Cliente *</label>
                <input title="Cliente" type="text" value={form.client} onChange={(e) => setForm({ ...form, client: e.target.value })} placeholder="Nombre del cliente" className="w-full bg-dark-bg border border-dark-border rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-1.5 block">Vehículo *</label>
                  <input title="Vehículo" type="text" value={form.vehicle} onChange={(e) => setForm({ ...form, vehicle: e.target.value })} placeholder="Modelo" className="w-full bg-dark-bg border border-dark-border rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all" />
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-1.5 block">Unidades</label>
                  <input title="Cantidad de unidades" type="number" min={1} value={form.units} onChange={(e) => setForm({ ...form, units: e.target.value })} className="w-full bg-dark-bg border border-dark-border rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-1.5 block">Fecha *</label>
                  <input title="Fecha de entrega" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className="w-full bg-dark-bg border border-dark-border rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all" />
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-1.5 block">Hora</label>
                  <input title="Hora de entrega" type="time" value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} className="w-full bg-dark-bg border border-dark-border rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all" />
                </div>
              </div>
              <div>
                <label className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-1.5 block">Lugar de Entrega</label>
                <input title="Lugar de entrega" type="text" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} placeholder="Dirección o sucursal" className="w-full bg-dark-bg border border-dark-border rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all" />
              </div>
              <div>
                <label className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-1.5 block">Ejecutivo Responsable</label>
                <select title="Ejecutivo responsable" value={form.assigned} onChange={(e) => setForm({ ...form, assigned: e.target.value })} className="w-full bg-dark-bg border border-dark-border rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all">
                  <option value="">Seleccionar...</option>
                  <option>Juan Pérez</option>
                  <option>María González</option>
                  <option>Maykol Ardiles</option>
                  <option>Valentina Mora</option>
                  <option>Rodrigo Herrera</option>
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-3 mt-6">
              <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 text-sm text-slate-400 hover:text-white transition-colors">Cancelar</button>
              <button type="button" onClick={handleAdd} disabled={!form.client || !form.vehicle || !form.date} className="px-5 py-2 bg-corporate-blue hover:bg-corporate-blueDark text-white rounded-lg font-medium transition-all disabled:opacity-50 disabled:cursor-not-allowed">
                Programar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
