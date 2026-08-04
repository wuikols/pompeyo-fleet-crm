"use client";

import { useState, useEffect } from "react";
import { Target, Save, CheckCircle, RefreshCw, User, ChevronDown } from "lucide-react";

const METRICS = [
  // Relacionales
  { key: "nuevos_clientes",       label: "Nuevos Clientes (Prospectos)",   group: "relacional",    color: "corporate-blue" },
  { key: "reuniones",             label: "Reuniones Realizadas",           group: "relacional",    color: "green-400" },
  { key: "contactabilidad",       label: "Contactabilidad (%)",            group: "relacional",    color: "purple-400" },
  // Transaccionales
  { key: "cotizaciones",          label: "Cotizaciones Generadas",         group: "transaccional", color: "blue-400" },
  { key: "cierres",               label: "Negocios Cerrados (Unidades)",   group: "transaccional", color: "emerald-400" },
  { key: "cumplimiento_cadencia", label: "Cumplimiento Cadencia (%)",      group: "transaccional", color: "orange-400" },
];

type GoalValues = Record<string, number>;

const emptyGoals = (): GoalValues =>
  Object.fromEntries(METRICS.map((m) => [m.key, 0]));

export default function MetasTab() {
  const currentMonth = new Date().getMonth() + 1;
  const currentYear = new Date().getFullYear();

  const [sellers, setSellers] = useState<any[]>([]);
  const [selectedUserId, setSelectedUserId] = useState<string>(""); // "" = todos/sucursal (suma)
  const [goals, setGoals] = useState<GoalValues>(emptyGoals());
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState(false);

  // Cargar lista de vendedores
  useEffect(() => {
    fetch("/api/users")
      .then((r) => r.ok ? r.json() : [])
      .then((data) => {
        if (Array.isArray(data)) {
          const vendedores = data.filter((u: any) =>
            u.role === "Vendedor" || u.role === "Jefatura" || u.role === "Administrador"
          );
          setSellers(vendedores);
        }
      });
  }, []);

  // Cargar metas cuando cambia el ejecutivo seleccionado
  useEffect(() => {
    fetchGoals();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedUserId]);

  const fetchGoals = async () => {
    setLoading(true);
    try {
      const url = selectedUserId
        ? `/api/goals?month=${currentMonth}&year=${currentYear}&userId=${selectedUserId}`
        : `/api/goals?month=${currentMonth}&year=${currentYear}&userId=null`;
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        const next = emptyGoals();
        data.forEach((g: any) => {
          if (g.metric in next) next[g.metric] = g.targetValue;
        });
        setGoals(next);
      }
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  };

  const handleSave = async () => {
    setSaving(true);
    setSuccess(false);
    try {
      const payload = {
        month: currentMonth,
        year: currentYear,
        userId: selectedUserId || null,
        goals: Object.entries(goals).map(([metric, targetValue]) => ({
          metric,
          targetValue: Number(targetValue),
        })),
      };

      const res = await fetch("/api/goals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        setSuccess(true);
        setTimeout(() => setSuccess(false), 3000);
      } else {
        alert("Error al guardar metas");
      }
    } catch (e) {
      console.error(e);
      alert("Error de red");
    }
    setSaving(false);
  };

  const selectedSeller = sellers.find((s) => s.id === selectedUserId);
  const relacional    = METRICS.filter((m) => m.group === "relacional");
  const transaccional = METRICS.filter((m) => m.group === "transaccional");

  return (
    <div className="bg-glass-gradient backdrop-blur-xl border border-dark-border rounded-2xl shadow-glass p-6 animate-in fade-in space-y-8">

      {/* Header */}
      <div className="flex items-center justify-between pb-4 border-b border-dark-border">
        <div>
          <h2 className="text-xl font-semibold text-white flex items-center gap-2">
            <Target className="w-5 h-5 text-corporate-blue" />
            Metas Mensuales — {currentMonth}/{currentYear}
          </h2>
          <p className="text-slate-400 text-sm mt-1">
            {selectedUserId
              ? `Configurando metas individuales de ${selectedSeller?.name || "ejecutivo"}`
              : "Sin ejecutivo seleccionado — asigna las metas a un ejecutivo usando el selector de abajo"}
          </p>
        </div>
        <button
          onClick={fetchGoals}
          disabled={loading}
          className="p-2 bg-dark-surface hover:bg-slate-800 border border-dark-border rounded-lg text-slate-300 transition-colors"
          title="Recargar"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
        </button>
      </div>

      {/* Selector de ejecutivo */}
      <div>
        <label className="block text-sm font-medium text-slate-300 mb-2 flex items-center gap-2">
          <User className="w-4 h-4" /> Ejecutivo
        </label>
        <div className="relative w-full max-w-xs">
          <select
            value={selectedUserId}
            onChange={(e) => setSelectedUserId(e.target.value)}
            className="w-full appearance-none bg-slate-900/50 border border-dark-border rounded-lg px-4 py-2.5 pr-10 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue text-sm"
          >
            <option value="">— Selecciona un ejecutivo —</option>
            {sellers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.role})
              </option>
            ))}
          </select>
          <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
        </div>
      </div>

      {selectedUserId ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {/* Metas Relacionales */}
          <div className="space-y-6">
            <h3 className="text-base font-semibold text-white border-b border-dark-border pb-2 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-corporate-blue inline-block" />
              Metas Relacionales
            </h3>
            {relacional.map((m) => (
              <div key={m.key} className="space-y-1.5">
                <label className="text-sm font-medium text-slate-300">{m.label}</label>
                <input
                  type="number"
                  min="0"
                  step={m.key.includes("idad") || m.key.includes("cadencia") ? "0.1" : "1"}
                  value={goals[m.key]}
                  onChange={(e) =>
                    setGoals({ ...goals, [m.key]: parseFloat(e.target.value) || 0 })
                  }
                  className={`w-full bg-slate-900/50 border border-dark-border rounded-lg px-4 py-2 text-white focus:outline-none focus:ring-2 focus:ring-${m.color}`}
                />
              </div>
            ))}
          </div>

          {/* Metas Transaccionales */}
          <div className="space-y-6">
            <h3 className="text-base font-semibold text-white border-b border-dark-border pb-2 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400 inline-block" />
              Metas Transaccionales
            </h3>
            {transaccional.map((m) => (
              <div key={m.key} className="space-y-1.5">
                <label className="text-sm font-medium text-slate-300">{m.label}</label>
                <input
                  type="number"
                  min="0"
                  step={m.key.includes("idad") || m.key.includes("cadencia") ? "0.1" : "1"}
                  value={goals[m.key]}
                  onChange={(e) =>
                    setGoals({ ...goals, [m.key]: parseFloat(e.target.value) || 0 })
                  }
                  className={`w-full bg-slate-900/50 border border-dark-border rounded-lg px-4 py-2 text-white focus:outline-none focus:ring-2 focus:ring-${m.color}`}
                />
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center py-16 text-slate-500 space-y-3">
          <User className="w-12 h-12 opacity-30" />
          <p className="text-sm">Selecciona un ejecutivo para editar sus metas</p>
        </div>
      )}

      {/* Footer */}
      <div className="pt-6 border-t border-dark-border flex items-center justify-end gap-4">
        {success && (
          <span className="text-emerald-400 flex items-center gap-2 text-sm font-medium animate-in fade-in">
            <CheckCircle className="w-4 h-4" /> Metas guardadas correctamente
          </span>
        )}
        <button
          onClick={handleSave}
          disabled={saving || !selectedUserId}
          className="flex items-center gap-2 px-6 py-2 bg-corporate-blue hover:bg-blue-700 text-white font-medium rounded-lg transition-colors disabled:opacity-40"
        >
          {saving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          Guardar Metas
        </button>
      </div>
    </div>
  );
}
