"use client";

import { useState, useEffect } from "react";
import { Target, Save, CheckCircle, RefreshCw } from "lucide-react";

export default function MetasTab() {
  const [goals, setGoals] = useState({
    nuevos_clientes: 0,
    reuniones: 0,
    cotizaciones: 0,
    cierres: 0
  });
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState(false);
  
  const currentMonth = new Date().getMonth() + 1;
  const currentYear = new Date().getFullYear();

  useEffect(() => {
    fetchGoals();
  }, []);

  const fetchGoals = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/goals");
      if (res.ok) {
        const data = await res.json();
        const newGoals = { ...goals };
        data.forEach((g: any) => {
          if (g.metric in newGoals) {
            newGoals[g.metric as keyof typeof goals] = g.targetValue;
          }
        });
        setGoals(newGoals);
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
        goals: Object.entries(goals).map(([metric, targetValue]) => ({
          metric,
          targetValue: Number(targetValue)
        }))
      };

      const res = await fetch("/api/goals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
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

  return (
    <div className="bg-glass-gradient backdrop-blur-xl border border-dark-border rounded-2xl shadow-glass p-6 animate-in fade-in">
      <div className="flex items-center justify-between mb-6 pb-4 border-b border-dark-border">
        <div>
          <h2 className="text-xl font-semibold text-white flex items-center gap-2">
            <Target className="w-5 h-5 text-corporate-blue" /> Metas del Mes Actual
          </h2>
          <p className="text-slate-400 text-sm mt-1">Configura los objetivos comerciales para {currentMonth}/{currentYear}. Estas metas se reflejarán en el Dashboard principal.</p>
        </div>
        <button 
          onClick={fetchGoals}
          disabled={loading}
          className="p-2 bg-dark-surface hover:bg-slate-800 border border-dark-border rounded-lg text-slate-300 transition-colors"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-3xl">
        <div className="space-y-2">
          <label className="text-sm font-medium text-slate-300">Nuevos Clientes (Prospectos)</label>
          <input 
            type="number" 
            min="0"
            value={goals.nuevos_clientes}
            onChange={(e) => setGoals({...goals, nuevos_clientes: parseInt(e.target.value) || 0})}
            className="w-full bg-slate-900/50 border border-dark-border rounded-lg px-4 py-2 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue"
          />
        </div>
        <div className="space-y-2">
          <label className="text-sm font-medium text-slate-300">Reuniones Realizadas</label>
          <input 
            type="number" 
            min="0"
            value={goals.reuniones}
            onChange={(e) => setGoals({...goals, reuniones: parseInt(e.target.value) || 0})}
            className="w-full bg-slate-900/50 border border-dark-border rounded-lg px-4 py-2 text-white focus:outline-none focus:ring-2 focus:ring-green-400"
          />
        </div>
        <div className="space-y-2">
          <label className="text-sm font-medium text-slate-300">Cotizaciones Generadas</label>
          <input 
            type="number" 
            min="0"
            value={goals.cotizaciones}
            onChange={(e) => setGoals({...goals, cotizaciones: parseInt(e.target.value) || 0})}
            className="w-full bg-slate-900/50 border border-dark-border rounded-lg px-4 py-2 text-white focus:outline-none focus:ring-2 focus:ring-purple-400"
          />
        </div>
        <div className="space-y-2">
          <label className="text-sm font-medium text-slate-300">Negocios Cerrados (Unidades)</label>
          <input 
            type="number" 
            min="0"
            value={goals.cierres}
            onChange={(e) => setGoals({...goals, cierres: parseInt(e.target.value) || 0})}
            className="w-full bg-slate-900/50 border border-dark-border rounded-lg px-4 py-2 text-white focus:outline-none focus:ring-2 focus:ring-emerald-400"
          />
        </div>
      </div>

      <div className="mt-8 pt-6 border-t border-dark-border flex items-center justify-end gap-4">
        {success && (
          <span className="text-emerald-400 flex items-center gap-2 text-sm font-medium animate-in fade-in">
            <CheckCircle className="w-4 h-4" /> Metas guardadas
          </span>
        )}
        <button
          onClick={handleSave}
          disabled={saving}
          className="flex items-center gap-2 px-6 py-2 bg-corporate-blue hover:bg-blue-700 text-white font-medium rounded-lg transition-colors disabled:opacity-50"
        >
          {saving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          Guardar Metas
        </button>
      </div>
    </div>
  );
}
