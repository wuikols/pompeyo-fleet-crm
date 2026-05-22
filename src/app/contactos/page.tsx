"use client";

import { useState } from "react";
import { Users, Search, Filter, Mail, Phone, MoreVertical, Plus, X, Star, MessageSquare } from "lucide-react";

const initialContacts = [
  { id: "CTC-001", name: "Carlos Mendoza", role: "Gerente de Operaciones", type: "Decisor", company: "Constructora Andes S.A.", email: "cmendoza@andes.cl", phone: "+56 9 8765 4321", lastActive: "Hace 2 horas", starred: true },
  { id: "CTC-002", name: "Ana Silva", role: "Jefa de Flota", type: "Operativo", company: "Rent-a-Car Pacífico", email: "asilva@pacifico.cl", phone: "+56 9 1234 5678", lastActive: "Ayer", starred: false },
  { id: "CTC-003", name: "Roberto Pizarro", role: "Director Financiero", type: "Decisor", company: "Minera Express", email: "rpizarro@minera.cl", phone: "+56 9 9988 7766", lastActive: "Hace 3 días", starred: true },
  { id: "CTC-004", name: "Claudia Gómez", role: "Compradora Senior", type: "Técnico", company: "Logística del Sur", email: "cgomez@logsur.cl", phone: "+56 9 4455 6677", lastActive: "Hoy", starred: false },
  { id: "CTC-005", name: "Felipe Torres", role: "Gerente de Flota", type: "Decisor", company: "Grupo Salud Clínicas", email: "ftorres@salud.cl", phone: "+56 9 7766 5544", lastActive: "Hoy", starred: false },
  { id: "CTC-006", name: "Patricia Reyes", role: "Coordinadora Logística", type: "Operativo", company: "Agrícola Los Pinos", email: "preyes@lospinos.cl", phone: "+56 9 3344 5566", lastActive: "Hace 1 semana", starred: false },
  { id: "CTC-007", name: "Tomás Villanueva", role: "Jefe de Compras", type: "Decisor", company: "TeleCom Andina S.A.", email: "tvillanueva@telecom.cl", phone: "+56 9 2233 4455", lastActive: "Hace 2 días", starred: true },
];

const typeColors: Record<string, string> = {
  Decisor: "bg-corporate-orange/10 text-corporate-orange border-corporate-orange/20",
  Operativo: "bg-corporate-blue/10 text-corporate-blue border-corporate-blue/20",
  Técnico: "bg-green-500/10 text-green-400 border-green-500/20",
};

const emptyForm = { name: "", role: "", type: "Decisor", company: "", email: "", phone: "" };

export default function ContactosPage() {
  const [contacts, setContacts] = useState(initialContacts);
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState("Todos");
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [activeMenu, setActiveMenu] = useState<string | null>(null);

  const filtered = contacts.filter((c) => {
    const q = search.toLowerCase();
    const matchSearch = c.name.toLowerCase().includes(q) || c.company.toLowerCase().includes(q) || c.role.toLowerCase().includes(q);
    const matchType = filterType === "Todos" || c.type === filterType;
    return matchSearch && matchType;
  });

  const handleAdd = () => {
    if (!form.name || !form.company) return;
    const newContact = { id: `CTC-${String(contacts.length + 1).padStart(3, "0")}`, ...form, lastActive: "Ahora mismo", starred: false };
    setContacts([newContact, ...contacts]);
    setShowModal(false);
    setForm(emptyForm);
  };

  const toggleStar = (id: string) => {
    setContacts(contacts.map((c) => c.id === id ? { ...c, starred: !c.starred } : c));
  };

  const decisores = contacts.filter((c) => c.type === "Decisor").length;
  const operativos = contacts.filter((c) => c.type === "Operativo").length;
  const tecnicos = contacts.filter((c) => c.type === "Técnico").length;

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold text-white tracking-tight flex items-center gap-3">
            <Users className="text-corporate-blue w-8 h-8" />
            Directorio de Contactos
          </h1>
          <p className="text-slate-400 mt-1">Personas clave de decisión y operación en tus clientes B2B</p>
        </div>
        <button type="button" onClick={() => setShowModal(true)} className="px-5 py-2.5 bg-corporate-blue hover:bg-corporate-blueDark text-white rounded-lg font-medium shadow-[0_0_15px_rgba(0,77,230,0.4)] transition-all flex items-center gap-2 self-start md:self-auto">
          <Plus className="w-5 h-5" />
          Nuevo Contacto
        </button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Total Contactos", value: contacts.length, color: "text-white" },
          { label: "Decisores", value: decisores, color: "text-corporate-orange" },
          { label: "Operativos", value: operativos, color: "text-corporate-blue" },
          { label: "Técnicos", value: tecnicos, color: "text-green-400" },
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
            <input
              title="Buscar contactos"
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por nombre, empresa o cargo..."
              className="w-full bg-slate-900/50 border border-dark-border rounded-lg pl-10 pr-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all placeholder:text-slate-500"
            />
          </div>
          <div className="flex gap-2 w-full sm:w-auto">
            {["Todos", "Decisor", "Operativo", "Técnico"].map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setFilterType(t)}
                className={`flex-1 sm:flex-none px-3 py-2 rounded-lg text-xs font-bold transition-colors border ${filterType === t ? "bg-corporate-blue text-white border-transparent" : "border-dark-border text-slate-400 hover:text-white"}`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto min-h-[300px]">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-dark-border bg-slate-900/40 text-xs font-medium uppercase tracking-wider text-slate-400">
                <th className="px-6 py-4">Nombre y Cargo</th>
                <th className="px-6 py-4">Tipo</th>
                <th className="px-6 py-4">Empresa</th>
                <th className="px-6 py-4">Datos de Contacto</th>
                <th className="px-6 py-4">Última Actividad</th>
                <th className="px-6 py-4 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-dark-border text-slate-300">
              {filtered.map((contact) => (
                <tr key={contact.id} className="hover:bg-dark-surface/40 transition-colors group">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-corporate-blue/20 flex items-center justify-center border border-corporate-blue/30 text-corporate-blue font-bold shrink-0">
                        {contact.name.split(" ").map((n) => n[0]).join("").substring(0, 2)}
                      </div>
                      <div>
                        <p className="font-bold text-white text-base group-hover:text-corporate-blue transition-colors">{contact.name}</p>
                        <p className="text-sm text-slate-500">{contact.role}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span className={`px-2.5 py-1 rounded-md text-[10px] font-medium uppercase tracking-wider border ${typeColors[contact.type] ?? ""}`}>
                      {contact.type}
                    </span>
                  </td>
                  <td className="px-6 py-4 font-medium">{contact.company}</td>
                  <td className="px-6 py-4">
                    <div className="flex flex-col gap-1 text-sm">
                      <span className="flex items-center gap-2 text-slate-300"><Mail className="w-4 h-4 text-slate-500" /> {contact.email}</span>
                      <span className="flex items-center gap-2 text-slate-300"><Phone className="w-4 h-4 text-slate-500" /> {contact.phone}</span>
                    </div>
                  </td>
                  <td className="px-6 py-4 text-sm text-slate-400">{contact.lastActive}</td>
                  <td className="px-6 py-4">
                    <div className="flex justify-end gap-2">
                      <button type="button" onClick={() => toggleStar(contact.id)} className={`p-2 rounded-lg transition-colors ${contact.starred ? "text-yellow-400 hover:bg-yellow-500/10" : "text-slate-500 hover:text-yellow-400 hover:bg-slate-800"}`} title="Destacar contacto">
                        <Star className="w-4 h-4" fill={contact.starred ? "currentColor" : "none"} />
                      </button>
                      <button type="button" className="p-2 text-slate-400 hover:text-corporate-blue hover:bg-slate-800 rounded-lg transition-colors" title="Enviar Email">
                        <Mail className="w-4 h-4" />
                      </button>
                      <button type="button" className="p-2 text-slate-400 hover:text-green-400 hover:bg-slate-800 rounded-lg transition-colors" title="Registrar Interacción">
                        <MessageSquare className="w-4 h-4" />
                      </button>
                      <button type="button" className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors" title="Más opciones" onClick={() => setActiveMenu(activeMenu === contact.id ? null : contact.id)}>
                        <MoreVertical className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="px-6 py-3 flex items-center justify-between text-sm border-t border-dark-border text-slate-500">
          <span>Mostrando {filtered.length} de {contacts.length} contactos</span>
          {search && (
            <button type="button" onClick={() => setSearch("")} className="flex items-center gap-1 text-xs hover:text-white transition-colors">
              <X className="w-3 h-3" /> Limpiar
            </button>
          )}
        </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="bg-dark-surface border border-dark-border rounded-2xl p-6 w-full max-w-md shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-semibold text-white flex items-center gap-2"><Plus className="w-5 h-5 text-corporate-blue" /> Nuevo Contacto</h3>
              <button type="button" onClick={() => setShowModal(false)} className="text-slate-400 hover:text-white transition-colors" title="Cerrar"><X className="w-5 h-5" /></button>
            </div>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-1.5 block">Nombre *</label>
                  <input title="Nombre del contacto" type="text" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Nombre completo" className="w-full bg-dark-bg border border-dark-border rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all" />
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-1.5 block">Tipo</label>
                  <select title="Tipo de contacto" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} className="w-full bg-dark-bg border border-dark-border rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all">
                    <option>Decisor</option>
                    <option>Operativo</option>
                    <option>Técnico</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-1.5 block">Empresa *</label>
                <input title="Empresa del contacto" type="text" value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} placeholder="Nombre de la empresa" className="w-full bg-dark-bg border border-dark-border rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all" />
              </div>
              <div>
                <label className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-1.5 block">Cargo</label>
                <input title="Cargo del contacto" type="text" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} placeholder="Cargo o posición" className="w-full bg-dark-bg border border-dark-border rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-1.5 block">Email</label>
                  <input title="Email del contacto" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="correo@empresa.cl" className="w-full bg-dark-bg border border-dark-border rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all" />
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-1.5 block">Teléfono</label>
                  <input title="Teléfono del contacto" type="text" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+56 9 0000 0000" className="w-full bg-dark-bg border border-dark-border rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all" />
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-3 mt-6">
              <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 text-sm text-slate-400 hover:text-white transition-colors">Cancelar</button>
              <button type="button" onClick={handleAdd} disabled={!form.name || !form.company} className="px-5 py-2 bg-corporate-blue hover:bg-corporate-blueDark text-white rounded-lg font-medium transition-all disabled:opacity-50 disabled:cursor-not-allowed">
                Guardar Contacto
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
