"use client";

import { useState } from "react";
import { Car, Search, Box, Plus, X, ChevronRight } from "lucide-react";

const initialInventory = [
  { id: "INV-001", brand: "Chevrolet", model: "Silverado 1500", year: 2026, color: "Blanco", vin: "1G1CV1E54G9123456", status: "Disponible", price: 45000000, location: "Sucursal Central" },
  { id: "INV-002", brand: "Nissan", model: "Navara", year: 2026, color: "Gris", vin: "3N6CD0KU0GK123456", status: "Reservado", price: 28500000, location: "Bodega Norte" },
  { id: "INV-003", brand: "Ford", model: "Transit Custom", year: 2025, color: "Blanco", vin: "WF0YXXGBWYGK12345", status: "Vendido", price: 32000000, location: "Entregado" },
  { id: "INV-004", brand: "Peugeot", model: "Partner", year: 2026, color: "Blanco", vin: "VF3EJ1HYYJM123456", status: "Disponible", price: 18500000, location: "Sucursal Central" },
  { id: "INV-005", brand: "Toyota", model: "Hilux GR Sport", year: 2026, color: "Negro", vin: "MROBJ8CD0G0123456", status: "Disponible", price: 38000000, location: "Bodega Norte" },
  { id: "INV-006", brand: "Ford", model: "Ranger XLT", year: 2026, color: "Azul", vin: "6FPPX8D88HG123456", status: "Reservado", price: 26500000, location: "Sucursal Sur" },
  { id: "INV-007", brand: "Mitsubishi", model: "L200 Sportero", year: 2025, color: "Blanco", vin: "JMBLYV99WFJ123456", status: "Disponible", price: 22000000, location: "Sucursal Central" },
  { id: "INV-008", brand: "Volkswagen", model: "Transporter", year: 2026, color: "Blanco", vin: "WV2ZZZ7HZ6H123456", status: "Vendido", price: 35000000, location: "Entregado" },
  { id: "INV-009", brand: "Chevrolet", model: "Tornado", year: 2026, color: "Rojo", vin: "1GCPTFE90D1123456", status: "Disponible", price: 16500000, location: "Sucursal Sur" },
  { id: "INV-010", brand: "Hyundai", model: "Staria", year: 2026, color: "Blanco", vin: "KMH7E81CDNU123456", status: "Disponible", price: 42000000, location: "Bodega Norte" },
];

const statusConfig: Record<string, string> = {
  Disponible: "bg-green-500/10 text-green-400 border-green-500/20",
  Reservado: "bg-orange-500/10 text-orange-400 border-orange-500/20",
  Vendido: "bg-slate-500/10 text-slate-400 border-slate-500/20",
};

const emptyForm = { brand: "", model: "", year: "2026", color: "", vin: "", price: "", location: "" };

const fmtCLP = (v: number) => new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 }).format(v);

export default function InventarioPage() {
  const [inventory, setInventory] = useState(initialInventory);
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("Todos");
  const [filterBrand, setFilterBrand] = useState("Todas");
  const [showModal, setShowModal] = useState(false);
  const [selectedItem, setSelectedItem] = useState<(typeof initialInventory)[0] | null>(null);
  const [form, setForm] = useState(emptyForm);

  const brands = ["Todas", ...Array.from(new Set(inventory.map((i) => i.brand))).sort()];

  const filtered = inventory.filter((item) => {
    const q = search.toLowerCase();
    const matchSearch = item.brand.toLowerCase().includes(q) || item.model.toLowerCase().includes(q) || item.vin.toLowerCase().includes(q);
    const matchStatus = filterStatus === "Todos" || item.status === filterStatus;
    const matchBrand = filterBrand === "Todas" || item.brand === filterBrand;
    return matchSearch && matchStatus && matchBrand;
  });

  const handleAdd = () => {
    if (!form.brand || !form.model || !form.vin) return;
    const newItem = {
      id: `INV-${String(inventory.length + 1).padStart(3, "0")}`,
      brand: form.brand, model: form.model, year: parseInt(form.year, 10),
      color: form.color, vin: form.vin, status: "Disponible",
      price: parseInt(form.price, 10) || 0, location: form.location || "Por asignar",
    };
    setInventory([newItem, ...inventory]);
    setShowModal(false);
    setForm(emptyForm);
  };

  const disponibles = inventory.filter((i) => i.status === "Disponible").length;
  const reservados = inventory.filter((i) => i.status === "Reservado").length;
  const vendidos = inventory.filter((i) => i.status === "Vendido").length;
  const totalValue = inventory.filter((i) => i.status !== "Vendido").reduce((a, i) => a + i.price, 0);

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold text-white tracking-tight flex items-center gap-3">
            <Box className="text-corporate-blue w-8 h-8" />
            Inventario y Stock
          </h1>
          <p className="text-slate-400 mt-1">Control en tiempo real de disponibilidad de vehículos comerciales</p>
        </div>
        <button type="button" onClick={() => setShowModal(true)} className="px-5 py-2.5 bg-corporate-blue hover:bg-corporate-blueDark text-white rounded-lg font-medium shadow-[0_0_15px_rgba(0,77,230,0.4)] transition-all flex items-center gap-2 self-start md:self-auto">
          <Plus className="w-5 h-5" />
          Agregar Vehículo
        </button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Disponibles", value: disponibles, color: "text-green-400" },
          { label: "Reservados", value: reservados, color: "text-orange-400" },
          { label: "Vendidos", value: vendidos, color: "text-slate-400" },
          { label: "Valor en Stock", value: fmtCLP(totalValue), color: "text-corporate-blue" },
        ].map((k) => (
          <div key={k.label} className="bg-dark-surface border border-dark-border rounded-xl p-4">
            <p className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-1">{k.label}</p>
            <p className={`text-xl font-semibold truncate ${k.color}`}>{k.value}</p>
          </div>
        ))}
      </div>

      <div className="bg-glass-gradient backdrop-blur-xl border border-dark-border rounded-2xl shadow-glass overflow-hidden">
        <div className="p-4 border-b border-dark-border flex flex-col sm:flex-row gap-3 justify-between items-center bg-dark-surface/50">
          <div className="relative w-full sm:w-[340px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-5 h-5" />
            <input title="Buscar inventario" type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar por VIN, Marca o Modelo..." className="w-full bg-slate-900/50 border border-dark-border rounded-lg pl-10 pr-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all placeholder:text-slate-500" />
          </div>
          <div className="flex gap-2 flex-wrap">
            <select title="Filtrar por marca" value={filterBrand} onChange={(e) => setFilterBrand(e.target.value)} className="bg-dark-bg border border-dark-border rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all">
              {brands.map((b) => <option key={b}>{b}</option>)}
            </select>
            {["Todos", "Disponible", "Reservado", "Vendido"].map((s) => (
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
                <th className="px-6 py-4">Vehículo</th>
                <th className="px-6 py-4">VIN / Chasis</th>
                <th className="px-6 py-4">Ubicación</th>
                <th className="px-6 py-4 text-right">Precio Lista</th>
                <th className="px-6 py-4">Estado</th>
                <th className="px-6 py-4"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-dark-border text-slate-300">
              {filtered.map((item) => (
                <tr key={item.id} className="hover:bg-dark-surface/40 transition-colors group">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-slate-800 flex items-center justify-center shrink-0 border border-slate-700">
                        <Car className="w-5 h-5 text-slate-400" />
                      </div>
                      <div>
                        <p className="font-bold text-white">{item.brand} {item.model}</p>
                        <p className="text-sm text-slate-500">{item.year} • {item.color}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 font-mono text-xs text-slate-400">{item.vin}</td>
                  <td className="px-6 py-4 text-sm">{item.location}</td>
                  <td className="px-6 py-4 text-right font-bold text-white">{fmtCLP(item.price)}</td>
                  <td className="px-6 py-4">
                    <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold tracking-wide border ${statusConfig[item.status] ?? ""}`}>
                      {item.status}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <button type="button" onClick={() => setSelectedItem(selectedItem?.id === item.id ? null : item)} className="p-1.5 text-slate-500 hover:text-corporate-blue hover:bg-slate-800 rounded-lg transition-colors" title="Ver detalle">
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="px-6 py-3 text-sm text-slate-500 border-t border-dark-border">
          Mostrando {filtered.length} de {inventory.length} vehículos
        </div>
      </div>

      {selectedItem && (
        <div className="bg-glass-gradient border border-corporate-blue/20 rounded-2xl p-5 shadow-glass animate-in fade-in slide-in-from-bottom-2 duration-300">
          <div className="flex items-start justify-between mb-4">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-corporate-blue/10 border border-corporate-blue/20 flex items-center justify-center">
                <Car className="w-6 h-6 text-corporate-blue" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-white">{selectedItem.brand} {selectedItem.model}</h3>
                <p className="text-sm text-slate-400">{selectedItem.id} • {selectedItem.year}</p>
              </div>
            </div>
            <button type="button" onClick={() => setSelectedItem(null)} className="text-slate-400 hover:text-white" title="Cerrar detalle"><X className="w-5 h-5" /></button>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
            {[
              { label: "Color", value: selectedItem.color },
              { label: "VIN Completo", value: selectedItem.vin },
              { label: "Ubicación", value: selectedItem.location },
              { label: "Precio Lista", value: fmtCLP(selectedItem.price) },
            ].map((f) => (
              <div key={f.label}>
                <p className="text-xs text-slate-500 uppercase tracking-wider mb-0.5">{f.label}</p>
                <p className="text-white font-medium font-mono text-xs">{f.value}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="bg-dark-surface border border-dark-border rounded-2xl p-6 w-full max-w-md shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-semibold text-white flex items-center gap-2"><Plus className="w-5 h-5 text-corporate-blue" /> Agregar Vehículo</h3>
              <button type="button" onClick={() => setShowModal(false)} className="text-slate-400 hover:text-white" title="Cerrar"><X className="w-5 h-5" /></button>
            </div>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-1.5 block">Marca *</label>
                  <input title="Marca del vehículo" type="text" value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} placeholder="Ej: Toyota" className="w-full bg-dark-bg border border-dark-border rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all" />
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-1.5 block">Modelo *</label>
                  <input title="Modelo del vehículo" type="text" value={form.model} onChange={(e) => setForm({ ...form, model: e.target.value })} placeholder="Ej: Hilux" className="w-full bg-dark-bg border border-dark-border rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all" />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-1.5 block">Año</label>
                  <input title="Año del vehículo" type="number" value={form.year} onChange={(e) => setForm({ ...form, year: e.target.value })} className="w-full bg-dark-bg border border-dark-border rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all" />
                </div>
                <div className="col-span-2">
                  <label className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-1.5 block">Color</label>
                  <input title="Color del vehículo" type="text" value={form.color} onChange={(e) => setForm({ ...form, color: e.target.value })} placeholder="Blanco" className="w-full bg-dark-bg border border-dark-border rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all" />
                </div>
              </div>
              <div>
                <label className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-1.5 block">VIN / Chasis *</label>
                <input title="VIN del vehículo" type="text" value={form.vin} onChange={(e) => setForm({ ...form, vin: e.target.value })} placeholder="17 caracteres" maxLength={17} className="w-full bg-dark-bg border border-dark-border rounded-lg px-4 py-2.5 text-white font-mono focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-1.5 block">Precio (CLP)</label>
                  <input title="Precio del vehículo" type="number" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} placeholder="0" className="w-full bg-dark-bg border border-dark-border rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all" />
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-1.5 block">Ubicación</label>
                  <select title="Ubicación del vehículo" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} className="w-full bg-dark-bg border border-dark-border rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all">
                    <option value="">Seleccionar...</option>
                    <option>Sucursal Central</option>
                    <option>Bodega Norte</option>
                    <option>Sucursal Sur</option>
                  </select>
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-3 mt-6">
              <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 text-sm text-slate-400 hover:text-white transition-colors">Cancelar</button>
              <button type="button" onClick={handleAdd} disabled={!form.brand || !form.model || !form.vin} className="px-5 py-2 bg-corporate-blue hover:bg-corporate-blueDark text-white rounded-lg font-medium transition-all disabled:opacity-50 disabled:cursor-not-allowed">
                Agregar al Stock
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
