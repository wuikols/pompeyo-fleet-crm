"use client";

/**
 * IaConfigTab — Configuración de la IA del ChatBot (solo Administrador).
 * Permite pegar el prompt del sistema, fichas técnicas y directrices, y activar/desactivar
 * la respuesta automática. Persiste vía /api/ai-config (modelo AiChatConfig, fila única).
 */

import { useEffect, useState } from "react";
import { Bot, Save, Loader2, CheckCircle, Info } from "lucide-react";

type Config = {
  systemPrompt: string;
  techSheets: string;
  extraContext: string;
  autoReply: boolean;
};

export default function IaConfigTab() {
  const [cfg, setCfg] = useState<Config>({ systemPrompt: "", techSheets: "", extraContext: "", autoReply: true });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    fetch("/api/ai-config")
      .then(r => (r.ok ? r.json() : null))
      .then(d => {
        if (d) setCfg({
          systemPrompt: d.systemPrompt ?? "",
          techSheets: d.techSheets ?? "",
          extraContext: d.extraContext ?? "",
          autoReply: d.autoReply ?? true,
        });
      })
      .finally(() => setLoading(false));
  }, []);

  const save = async () => {
    setSaving(true);
    setSaved(false);
    try {
      const r = await fetch("/api/ai-config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(cfg),
      });
      if (r.ok) {
        setSaved(true);
        setTimeout(() => setSaved(false), 3000);
      }
    } finally {
      setSaving(false);
    }
  };

  const fieldStyle = {
    background: "var(--input-bg)",
    border: "1px solid var(--input-border)",
    color: "var(--input-text)",
  } as const;

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[300px]">
        <Loader2 className="w-8 h-8 animate-spin text-corporate-blue" />
      </div>
    );
  }

  return (
    <div className="bg-glass-gradient backdrop-blur-xl border border-dark-border rounded-2xl shadow-glass p-6 space-y-6">
      <div className="pb-4 border-b border-dark-border">
        <h2 className="text-xl font-semibold text-white flex items-center gap-3">
          <Bot className="text-corporate-blue w-6 h-6" /> Configuración de la IA del ChatBot
        </h2>
        <p className="text-slate-400 text-sm mt-2">
          Directrices que usará el asistente para responder a los clientes por WhatsApp.
          Solo visible para administradores.
        </p>
      </div>

      {/* Respuesta automática */}
      <div className="flex items-center justify-between p-4 rounded-xl" style={{ background: "var(--table-header-bg)", border: "1px solid var(--card-border)" }}>
        <div>
          <p className="text-sm font-semibold" style={{ color: "var(--foreground)" }}>Respuesta automática de la IA</p>
          <p className="text-xs mt-0.5" style={{ color: "var(--muted-text)" }}>
            Si está desactivada, la IA nunca responde aunque el control esté en modo IA/Automático.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCfg(c => ({ ...c, autoReply: !c.autoReply }))}
          className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors shrink-0 ${cfg.autoReply ? "bg-corporate-blue" : "bg-slate-600"}`}
        >
          <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${cfg.autoReply ? "translate-x-6" : "translate-x-1"}`} />
        </button>
      </div>

      {/* System prompt */}
      <div>
        <label className="block text-sm font-semibold mb-1.5" style={{ color: "var(--foreground)" }}>
          Prompt del sistema / Directrices
        </label>
        <p className="text-xs mb-2" style={{ color: "var(--muted-text)" }}>
          Personalidad, tono y reglas del asistente (ej: "Eres el asistente de Pompeyo Carrasco Flotas…").
        </p>
        <textarea
          value={cfg.systemPrompt}
          onChange={e => setCfg(c => ({ ...c, systemPrompt: e.target.value }))}
          rows={8}
          placeholder="Eres el asistente virtual de Pompeyo Carrasco Flotas. Responde de forma concisa y profesional…"
          className="w-full rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-corporate-blue resize-y"
          style={fieldStyle}
        />
      </div>

      {/* Fichas técnicas */}
      <div>
        <label className="block text-sm font-semibold mb-1.5" style={{ color: "var(--foreground)" }}>
          Fichas técnicas
        </label>
        <p className="text-xs mb-2" style={{ color: "var(--muted-text)" }}>
          Especificaciones de vehículos, modelos y precios que la IA puede mencionar.
        </p>
        <textarea
          value={cfg.techSheets}
          onChange={e => setCfg(c => ({ ...c, techSheets: e.target.value }))}
          rows={6}
          placeholder="Toyota Hilux 2026: motor 2.8 diésel, 204 HP…"
          className="w-full rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-corporate-blue resize-y"
          style={fieldStyle}
        />
      </div>

      {/* Contexto extra */}
      <div>
        <label className="block text-sm font-semibold mb-1.5" style={{ color: "var(--foreground)" }}>
          Contexto adicional
        </label>
        <p className="text-xs mb-2" style={{ color: "var(--muted-text)" }}>
          Promociones vigentes, condiciones comerciales, horarios u otra información de apoyo.
        </p>
        <textarea
          value={cfg.extraContext}
          onChange={e => setCfg(c => ({ ...c, extraContext: e.target.value }))}
          rows={5}
          placeholder="Financiamiento preferencial para flotas sobre 5 unidades…"
          className="w-full rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-corporate-blue resize-y"
          style={fieldStyle}
        />
      </div>

      <div className="flex items-start gap-2 text-xs p-3 rounded-lg" style={{ background: "rgba(0,77,230,0.06)", border: "1px solid rgba(0,77,230,0.2)", color: "var(--muted-text)" }}>
        <Info className="w-4 h-4 shrink-0 text-corporate-blue mt-0.5" />
        <span>
          La IA solo responde cuando el cliente escribe primero y según el horario configurado
          (fuera de horario laboral, fines de semana y festivos). El control Humano/IA de cada chat
          tiene prioridad sobre esta configuración.
        </span>
      </div>

      <div className="flex items-center gap-3 pt-2">
        <button
          onClick={save}
          disabled={saving}
          className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-corporate-blue hover:bg-corporate-blueDark text-white text-sm font-semibold transition-colors disabled:opacity-50"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          Guardar configuración
        </button>
        {saved && (
          <span className="flex items-center gap-1.5 text-sm text-green-400">
            <CheckCircle className="w-4 h-4" /> Guardado
          </span>
        )}
      </div>
    </div>
  );
}
