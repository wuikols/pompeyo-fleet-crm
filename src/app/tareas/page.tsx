"use client";

import { useState } from "react";
import { CheckSquare, Plus, Clock, AlertCircle, CheckCircle2, User, Search, X, Flame, Flag } from "lucide-react";

interface Task {
  id: number;
  title: string;
  client: string;
  due: string;
  priority: "Alta" | "Media" | "Baja";
  status: "Pendiente" | "Vencida" | "Completada";
}

const initialTasks: Task[] = [
  { id: 1, title: "Enviar cotización final Minera Express", client: "Minera Express", due: "Hoy", priority: "Alta", status: "Pendiente" },
  { id: 2, title: "Revisar stock de Silverado con Logística", client: "Interno", due: "Mañana", priority: "Media", status: "Pendiente" },
  { id: 3, title: "Llamada de seguimiento Postventa", client: "Constructora Andes S.A.", due: "16 May 2026", priority: "Baja", status: "Pendiente" },
  { id: 4, title: "Aprobar crédito Rent-a-Car Pacífico", client: "Rent-a-Car Pacífico", due: "Ayer", priority: "Alta", status: "Vencida" },
  { id: 5, title: "Reunión de alineación equipo B2B", client: "Interno", due: "Hoy", priority: "Media", status: "Completada" },
  { id: 6, title: "Actualizar ficha cliente TeleCom Andina", client: "TeleCom Andina S.A.", due: "Hoy", priority: "Baja", status: "Pendiente" },
  { id: 7, title: "Preparar presentación licitación 2027", client: "Grupo Salud Clínicas", due: "22 May 2026", priority: "Alta", status: "Pendiente" },
];

const priorityConfig: Record<Task["priority"], { color: string; bg: string; icon: React.ElementType }> = {
  Alta: { color: "text-red-400", bg: "bg-red-500/10 border-red-500/20", icon: Flame },
  Media: { color: "text-orange-400", bg: "bg-orange-500/10 border-orange-500/20", icon: Flag },
  Baja: { color: "text-slate-400", bg: "bg-slate-500/10 border-slate-500/20", icon: Flag },
};

const emptyForm = { title: "", client: "", due: "", priority: "Media" as Task["priority"] };

export default function TareasPage() {
  const [tasks, setTasks] = useState<Task[]>(initialTasks);
  const [search, setSearch] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState(emptyForm);

  const toggleComplete = (id: number) => {
    setTasks(tasks.map((t) =>
      t.id === id ? { ...t, status: t.status === "Completada" ? "Pendiente" : "Completada" } : t
    ));
  };

  const handleAdd = () => {
    if (!form.title || !form.client) return;
    const newTask: Task = {
      id: Date.now(),
      title: form.title,
      client: form.client,
      due: form.due || "Sin fecha",
      priority: form.priority,
      status: "Pendiente",
    };
    setTasks([newTask, ...tasks]);
    setShowModal(false);
    setForm(emptyForm);
  };

  const filtered = tasks.filter((t) => {
    const q = search.toLowerCase();
    return t.title.toLowerCase().includes(q) || t.client.toLowerCase().includes(q);
  });

  const vencidas = filtered.filter((t) => t.status === "Vencida");
  const pendientes = filtered.filter((t) => t.status === "Pendiente");
  const completadas = filtered.filter((t) => t.status === "Completada");

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold text-white tracking-tight flex items-center gap-3">
            <CheckSquare className="text-corporate-blue w-8 h-8" />
            Tareas y Recordatorios
          </h1>
          <p className="text-slate-400 mt-1">Organiza y prioriza tu flujo de trabajo diario</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 w-4 h-4" />
            <input title="Buscar tareas" type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar tarea..." className="bg-dark-surface border border-dark-border rounded-lg pl-9 pr-4 py-2 text-white text-sm focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all w-48" />
          </div>
          <button type="button" onClick={() => setShowModal(true)} className="px-5 py-2.5 bg-corporate-blue hover:bg-corporate-blueDark text-white rounded-lg font-medium shadow-[0_0_15px_rgba(0,77,230,0.4)] transition-all flex items-center gap-2">
            <Plus className="w-5 h-5" />
            Nueva Tarea
          </button>
        </div>
      </div>

      {/* Resumen */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          { label: "Vencidas", value: tasks.filter((t) => t.status === "Vencida").length, color: "text-red-400", border: "border-red-500/20" },
          { label: "Pendientes", value: tasks.filter((t) => t.status === "Pendiente").length, color: "text-orange-400", border: "border-orange-500/20" },
          { label: "Completadas Hoy", value: tasks.filter((t) => t.status === "Completada").length, color: "text-green-400", border: "border-green-500/20" },
        ].map((k) => (
          <div key={k.label} className={`bg-dark-surface rounded-xl p-4 border ${k.border}`}>
            <p className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-1">{k.label}</p>
            <p className={`text-2xl font-semibold ${k.color}`}>{k.value}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Vencidas */}
        <div className="bg-glass-gradient backdrop-blur-xl border border-red-500/20 rounded-2xl p-5 shadow-glass">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 bg-red-500/10 rounded-lg"><AlertCircle className="w-5 h-5 text-red-400" /></div>
            <h3 className="text-base font-semibold text-white flex-1">Vencidas</h3>
            <span className="bg-red-500/20 text-red-400 px-2 py-0.5 rounded text-sm font-semibold">{vencidas.length}</span>
          </div>
          <div className="space-y-3">
            {vencidas.length === 0 ? (
              <p className="text-xs text-slate-600 text-center py-4">Sin tareas vencidas</p>
            ) : vencidas.map((task) => {
              const pc = priorityConfig[task.priority];
              const PIcon = pc.icon;
              return (
                <div key={task.id} className="p-4 bg-dark-surface/50 border border-red-500/30 rounded-xl hover:border-red-500 transition-colors duration-200">
                  <div className="flex items-start gap-2 mb-2">
                    <span className={`flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold border shrink-0 ${pc.bg} ${pc.color}`}>
                      <PIcon className="w-3 h-3" /> {task.priority}
                    </span>
                  </div>
                  <h4 className="text-base font-semibold text-white mb-1.5">{task.title}</h4>
                  <div className="flex items-center justify-between text-sm text-slate-400">
                    <span className="flex items-center gap-1"><User className="w-3.5 h-3.5" /> {task.client}</span>
                    <span className="text-red-400 font-medium">{task.due}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Pendientes */}
        <div className="bg-glass-gradient backdrop-blur-xl border border-orange-500/20 rounded-2xl p-5 shadow-glass">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 bg-orange-500/10 rounded-lg"><Clock className="w-5 h-5 text-orange-400" /></div>
            <h3 className="text-base font-semibold text-white flex-1">Pendientes</h3>
            <span className="bg-orange-500/20 text-orange-400 px-2 py-0.5 rounded text-sm font-semibold">{pendientes.length}</span>
          </div>
          <div className="space-y-3">
            {pendientes.length === 0 ? (
              <p className="text-xs text-slate-600 text-center py-4">Sin tareas pendientes</p>
            ) : pendientes.map((task) => {
              const pc = priorityConfig[task.priority];
              const PIcon = pc.icon;
              return (
                <div key={task.id} className="p-4 bg-dark-surface/50 border border-dark-border rounded-xl hover:border-orange-500/50 transition-colors duration-200">
                  <div className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      title={`Completar: ${task.title}`}
                      checked={false}
                      onChange={() => toggleComplete(task.id)}
                      className="mt-1.5 w-4 h-4 rounded border-slate-700 bg-slate-900 text-corporate-blue focus:ring-corporate-blue cursor-pointer shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 mb-1.5">
                        <span className={`flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold border ${pc.bg} ${pc.color}`}>
                          <PIcon className="w-3 h-3" /> {task.priority}
                        </span>
                      </div>
                      <h4 className="text-base font-semibold text-white mb-1.5 truncate">{task.title}</h4>
                      <div className="flex items-center justify-between text-sm text-slate-400">
                        <span className="flex items-center gap-1 truncate"><User className="w-3.5 h-3.5 shrink-0" /> {task.client}</span>
                        <span className={`font-medium shrink-0 ml-1 ${task.due === "Hoy" ? "text-orange-400" : ""}`}>{task.due}</span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Completadas */}
        <div className="bg-glass-gradient backdrop-blur-xl border border-green-500/20 rounded-2xl p-5 shadow-glass opacity-80 hover:opacity-100 transition-opacity">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 bg-green-500/10 rounded-lg"><CheckCircle2 className="w-5 h-5 text-green-400" /></div>
            <h3 className="text-base font-semibold text-white flex-1">Completadas</h3>
            <span className="bg-green-500/20 text-green-400 px-2 py-0.5 rounded text-sm font-semibold">{completadas.length}</span>
          </div>
          <div className="space-y-3">
            {completadas.length === 0 ? (
              <p className="text-xs text-slate-600 text-center py-4">Sin tareas completadas</p>
            ) : completadas.map((task) => (
              <div key={task.id} className="p-4 bg-dark-surface/30 border border-green-500/20 rounded-xl">
                <div className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    title={`Desmarcar: ${task.title}`}
                    checked
                    onChange={() => toggleComplete(task.id)}
                    className="mt-0.5 w-4 h-4 rounded border-slate-700 bg-slate-900 text-corporate-blue cursor-pointer shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <h4 className="text-sm font-medium text-slate-400 line-through truncate">{task.title}</h4>
                    <div className="flex items-center justify-between text-sm text-slate-500 mt-0.5">
                      <span className="flex items-center gap-1 truncate"><User className="w-3 h-3 shrink-0" /> {task.client}</span>
                      <span className="shrink-0 ml-1">{task.due}</span>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="bg-dark-surface border border-dark-border rounded-2xl p-6 w-full max-w-md shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-semibold text-white flex items-center gap-2"><CheckSquare className="w-5 h-5 text-corporate-blue" /> Nueva Tarea</h3>
              <button type="button" onClick={() => setShowModal(false)} className="text-slate-400 hover:text-white" title="Cerrar"><X className="w-5 h-5" /></button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-1.5 block">Tarea *</label>
                <input title="Título de la tarea" type="text" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Descripción de la tarea" className="w-full bg-dark-bg border border-dark-border rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-1.5 block">Cliente *</label>
                  <input title="Cliente relacionado" type="text" value={form.client} onChange={(e) => setForm({ ...form, client: e.target.value })} placeholder="Cliente o Interno" className="w-full bg-dark-bg border border-dark-border rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all" />
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-1.5 block">Prioridad</label>
                  <select title="Prioridad de la tarea" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value as Task["priority"] })} className="w-full bg-dark-bg border border-dark-border rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all">
                    <option value="Alta">Alta</option>
                    <option value="Media">Media</option>
                    <option value="Baja">Baja</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-1.5 block">Fecha Límite</label>
                <input title="Fecha límite de la tarea" type="date" value={form.due} onChange={(e) => setForm({ ...form, due: e.target.value })} className="w-full bg-dark-bg border border-dark-border rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all" />
              </div>
            </div>
            <div className="flex justify-end gap-3 mt-6">
              <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 text-sm text-slate-400 hover:text-white transition-colors">Cancelar</button>
              <button type="button" onClick={handleAdd} disabled={!form.title || !form.client} className="px-5 py-2 bg-corporate-blue hover:bg-corporate-blueDark text-white rounded-lg font-medium transition-all disabled:opacity-50 disabled:cursor-not-allowed">
                Crear Tarea
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
