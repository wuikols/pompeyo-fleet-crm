"use client";

import { useCallback, useEffect, useState } from "react";
import { LifeBuoy, Clock, CheckCircle, Loader2, Send, User as UserIcon } from "lucide-react";
import { useAuth } from "@/context/AuthContext";

/* Bandeja de administración de tickets de soporte — solo Administrador */

const STATUS_META: Record<string, { label: string; color: string; icon: any }> = {
  abierto:    { label: "Abierto",    color: "bg-amber-500/10 text-amber-400 border-amber-500/20", icon: Clock },
  en_proceso: { label: "En proceso", color: "bg-blue-500/10 text-blue-400 border-blue-500/20",    icon: Loader2 },
  resuelto:   { label: "Resuelto",   color: "bg-green-500/10 text-green-400 border-green-500/20", icon: CheckCircle },
};

const STATUS_ORDER = ["abierto", "en_proceso", "resuelto"];

type Ticket = {
  id: string;
  category: string;
  subject: string;
  description: string;
  status: string;
  response?: string | null;
  respondedAt?: string | null;
  createdAt: string;
  createdBy?: { id: string; name: string; email: string; role: string } | null;
};

export default function SupportTicketsTab() {
  const { user } = useAuth();
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<string>("");
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);

  const fetchTickets = useCallback(() => {
    if (!user) return;
    fetch(`/api/support-tickets?all=1&userId=${user.id}`)
      .then(r => r.ok ? r.json() : [])
      .then(data => { if (Array.isArray(data)) setTickets(data); })
      .finally(() => setLoading(false));
  }, [user]);

  useEffect(() => { fetchTickets(); }, [fetchTickets]);

  const updateTicket = async (id: string, payload: { status?: string; response?: string }) => {
    if (!user) return;
    setSavingId(id);
    try {
      const res = await fetch(`/api/support-tickets/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...payload, userId: user.id }),
      });
      if (res.ok) {
        setDrafts(prev => ({ ...prev, [id]: "" }));
        fetchTickets();
      }
    } finally {
      setSavingId(null);
    }
  };

  const fmtDate = (iso: string) =>
    new Date(iso).toLocaleDateString("es-CL", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

  const filtered = filter ? tickets.filter(t => t.status === filter) : tickets;
  const counts = STATUS_ORDER.reduce<Record<string, number>>((acc, s) => {
    acc[s] = tickets.filter(t => t.status === s).length;
    return acc;
  }, {});

  return (
    <div className="bg-glass-gradient backdrop-blur-xl border border-dark-border rounded-2xl shadow-glass p-6 animate-in fade-in">
      <div className="flex items-center justify-between flex-wrap gap-3 mb-6 pb-4 border-b border-dark-border">
        <h2 className="text-xl font-semibold text-white flex items-center gap-2">
          <LifeBuoy className="w-5 h-5 text-corporate-blue" /> Administrador de Tickets
        </h2>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setFilter("")}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors ${!filter ? "bg-corporate-blue/10 text-corporate-blue border-corporate-blue/20" : "text-slate-400 border-dark-border hover:text-white"}`}
          >
            Todos ({tickets.length})
          </button>
          {STATUS_ORDER.map(s => (
            <button
              key={s}
              onClick={() => setFilter(s)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors ${filter === s ? "bg-corporate-blue/10 text-corporate-blue border-corporate-blue/20" : "text-slate-400 border-dark-border hover:text-white"}`}
            >
              {STATUS_META[s].label} ({counts[s]})
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="py-12 text-center text-slate-500"><Loader2 className="w-6 h-6 mx-auto animate-spin" /></div>
      ) : filtered.length === 0 ? (
        <div className="py-12 text-center text-slate-500">
          <LifeBuoy className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <p className="text-sm font-medium">No hay tickets {filter ? `en estado "${STATUS_META[filter]?.label}"` : "registrados"}</p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map(t => {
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
                      <span className="text-[10px] text-slate-500 inline-flex items-center gap-1">
                        <UserIcon className="w-2.5 h-2.5" /> {t.createdBy?.name || "Usuario"} · {fmtDate(t.createdAt)}
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-white">{t.subject}</p>
                    <p className="text-sm text-slate-400 mt-1">{t.description}</p>
                  </div>
                  <select
                    value={t.status}
                    onChange={e => updateTicket(t.id, { status: e.target.value })}
                    disabled={savingId === t.id}
                    className="text-xs rounded-lg px-2 py-1.5 outline-none shrink-0"
                    style={{ background: "var(--input-bg)", border: "1px solid var(--card-border)", color: "var(--heading-text)" }}
                  >
                    {STATUS_ORDER.map(s => <option key={s} value={s}>{STATUS_META[s].label}</option>)}
                  </select>
                </div>

                {t.response && (
                  <div className="mt-3 p-3 rounded-lg bg-corporate-blue/5 border border-corporate-blue/15">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-corporate-blueLight mb-1">
                      Respuesta enviada {t.respondedAt ? `· ${fmtDate(t.respondedAt)}` : ""}
                    </p>
                    <p className="text-sm text-slate-300">{t.response}</p>
                  </div>
                )}

                <div className="mt-3 flex gap-2">
                  <input
                    type="text"
                    placeholder={t.response ? "Actualizar respuesta..." : "Responder al solicitante..."}
                    value={drafts[t.id] || ""}
                    onChange={e => setDrafts(prev => ({ ...prev, [t.id]: e.target.value }))}
                    className="flex-1 rounded-lg px-3 py-2 text-sm outline-none"
                    style={{ background: "var(--input-bg, var(--card-bg))", border: "1px solid var(--card-border)", color: "var(--heading-text)" }}
                  />
                  <button
                    onClick={() => updateTicket(t.id, { response: drafts[t.id] })}
                    disabled={savingId === t.id || !(drafts[t.id] || "").trim()}
                    className="px-4 py-2 bg-corporate-blue hover:bg-corporate-blueDark text-white rounded-lg text-xs font-bold transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1.5"
                  >
                    {savingId === t.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />} Responder
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
