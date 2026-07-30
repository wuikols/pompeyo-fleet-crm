"use client";

import { useCallback, useEffect, useState } from "react";
import {
  LifeBuoy, Plus, Send, Clock, CheckCircle, Loader2, MessageSquare, X,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";

/* ─────────────────────────────────────────────────────────────────────────
 * /soporte — Módulo de Soporte: sugerencias, solicitudes y modificaciones
 * al CRM. Los tickets llegan a la bandeja del Administrador.
 * ───────────────────────────────────────────────────────────────────────── */

const CATEGORIES = ["Sugerencia", "Solicitud", "Modificación", "Otro"];

const STATUS_META: Record<string, { label: string; color: string; icon: any }> = {
  abierto:    { label: "Abierto",    color: "bg-amber-500/10 text-amber-400 border-amber-500/20",   icon: Clock },
  en_proceso: { label: "En proceso", color: "bg-blue-500/10 text-blue-400 border-blue-500/20",      icon: Loader2 },
  resuelto:   { label: "Resuelto",   color: "bg-green-500/10 text-green-400 border-green-500/20",   icon: CheckCircle },
};

type Ticket = {
  id: string;
  category: string;
  subject: string;
  description: string;
  status: string;
  response?: string | null;
  respondedAt?: string | null;
  createdAt: string;
};

export default function SoportePage() {
  const { user } = useAuth();
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({ category: "Sugerencia", subject: "", description: "" });
  const [sent, setSent] = useState(false);

  const fetchTickets = useCallback(() => {
    if (!user) return;
    fetch(`/api/support-tickets?createdById=${user.id}`)
      .then(r => r.ok ? r.json() : [])
      .then(data => { if (Array.isArray(data)) setTickets(data); })
      .finally(() => setLoading(false));
  }, [user]);

  useEffect(() => { fetchTickets(); }, [fetchTickets]);

  const submit = async () => {
    if (!user || !form.subject.trim() || !form.description.trim()) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/support-tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, createdById: user.id }),
      });
      if (res.ok) {
        setForm({ category: "Sugerencia", subject: "", description: "" });
        setShowForm(false);
        setSent(true);
        setTimeout(() => setSent(false), 4000);
        fetchTickets();
      }
    } finally {
      setSubmitting(false);
    }
  };

  const fmtDate = (iso: string) =>
    new Date(iso).toLocaleDateString("es-CL", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

  if (loading && !user) {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <Loader2 className="w-8 h-8 animate-spin text-corporate-blue" />
      </div>
    );
  }

  if (!user) return null;

  return (
    <main className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-700">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 bg-corporate-blue/15 rounded-xl flex items-center justify-center border border-corporate-blue/30">
            <LifeBuoy className="w-6 h-6 text-corporate-blueLight" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold text-white">Soporte</h1>
            <p className="text-sm text-slate-400 mt-0.5">
              Sugerencias, solicitudes y modificaciones al CRM — llegan directo al administrador.
            </p>
          </div>
        </div>
        <button
          onClick={() => setShowForm(true)}
          className="px-5 py-2.5 bg-corporate-blue hover:bg-corporate-blueDark text-white rounded-lg font-medium shadow-[0_0_15px_rgba(0,77,230,0.35)] transition-all flex items-center gap-2 text-sm shrink-0"
        >
          <Plus className="w-4 h-4" /> Nuevo Ticket
        </button>
      </div>

      {sent && (
        <div className="p-4 rounded-xl bg-green-500/10 border border-green-500/20 text-green-400 text-sm font-medium flex items-center gap-2">
          <CheckCircle className="w-4 h-4" /> Ticket enviado. El administrador fue notificado.
        </div>
      )}

      {/* Mis tickets */}
      <div className="bg-glass-gradient backdrop-blur-xl border border-dark-border rounded-2xl p-6 shadow-glass">
        <h2 className="text-lg font-semibold text-white mb-4">Mis Tickets</h2>
        {loading ? (
          <div className="py-10 text-center text-slate-500"><Loader2 className="w-6 h-6 mx-auto animate-spin" /></div>
        ) : tickets.length === 0 ? (
          <div className="py-12 text-center text-slate-500">
            <MessageSquare className="w-10 h-10 mx-auto mb-3 opacity-30" />
            <p className="text-sm font-medium">Aún no has creado tickets</p>
            <p className="text-xs mt-1">Usa "Nuevo Ticket" para enviar una sugerencia o solicitud.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {tickets.map(t => {
              const sm = STATUS_META[t.status] || STATUS_META.abierto;
              const StatusIcon = sm.icon;
              return (
                <div key={t.id} className="p-4 rounded-xl border border-dark-border" style={{ background: "var(--card-bg)" }}>
                  <div className="flex items-start justify-between gap-3 flex-wrap">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap mb-1">
                        <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded border bg-corporate-blue/10 text-corporate-blueLight border-corporate-blue/20">
                          {t.category}
                        </span>
                        <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded border inline-flex items-center gap-1 ${sm.color}`}>
                          <StatusIcon className="w-2.5 h-2.5" /> {sm.label}
                        </span>
                        <span className="text-[10px] text-slate-500">{fmtDate(t.createdAt)}</span>
                      </div>
                      <p className="text-sm font-semibold text-white">{t.subject}</p>
                      <p className="text-sm text-slate-400 mt-1">{t.description}</p>
                    </div>
                  </div>
                  {t.response && (
                    <div className="mt-3 p-3 rounded-lg bg-corporate-blue/5 border border-corporate-blue/15">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-corporate-blueLight mb-1">
                        Respuesta del administrador {t.respondedAt ? `· ${fmtDate(t.respondedAt)}` : ""}
                      </p>
                      <p className="text-sm text-slate-300">{t.response}</p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Modal nuevo ticket */}
      {showForm && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setShowForm(false)} />
          <div className="relative w-full max-w-md rounded-2xl shadow-2xl animate-in fade-in zoom-in-95 duration-200" style={{ background: "var(--card-bg)", border: "1px solid var(--card-border)" }}>
            <div className="flex items-center justify-between px-5 py-4" style={{ borderBottom: "1px solid var(--card-border)" }}>
              <h3 className="font-bold text-sm flex items-center gap-2" style={{ color: "var(--heading-text)" }}>
                <LifeBuoy className="w-4 h-4 text-corporate-blue" /> Nuevo Ticket de Soporte
              </h3>
              <button onClick={() => setShowForm(false)} className="p-1.5 rounded-lg" style={{ color: "var(--muted-text)" }}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3">
              <select
                value={form.category}
                onChange={e => setForm({ ...form, category: e.target.value })}
                className="w-full rounded-lg px-3 py-2 text-sm outline-none"
                style={{ background: "var(--input-bg, var(--card-bg))", border: "1px solid var(--card-border)", color: "var(--heading-text)" }}
              >
                {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
              <input
                type="text"
                placeholder="Asunto..."
                value={form.subject}
                onChange={e => setForm({ ...form, subject: e.target.value })}
                className="w-full rounded-lg px-3 py-2 text-sm outline-none"
                style={{ background: "var(--input-bg, var(--card-bg))", border: "1px solid var(--card-border)", color: "var(--heading-text)" }}
              />
              <textarea
                placeholder="Describe tu sugerencia, solicitud o modificación..."
                value={form.description}
                onChange={e => setForm({ ...form, description: e.target.value })}
                rows={5}
                className="w-full rounded-lg px-3 py-2 text-sm outline-none resize-none"
                style={{ background: "var(--input-bg, var(--card-bg))", border: "1px solid var(--card-border)", color: "var(--heading-text)" }}
              />
              <div className="flex gap-2 pt-1">
                <button
                  onClick={submit}
                  disabled={submitting || !form.subject.trim() || !form.description.trim()}
                  className="flex-1 px-4 py-2 bg-corporate-blue hover:bg-corporate-blueDark text-white rounded-lg text-sm font-bold transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />} Enviar Ticket
                </button>
                <button
                  onClick={() => setShowForm(false)}
                  className="px-4 py-2 rounded-lg text-sm font-medium transition-colors"
                  style={{ background: "var(--table-row-hover)", color: "var(--muted-text)", border: "1px solid var(--card-border)" }}
                >
                  Cancelar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
