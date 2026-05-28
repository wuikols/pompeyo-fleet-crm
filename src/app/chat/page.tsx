"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { Search, Send, Bot, User, Building2, Phone, ChevronDown, ToggleLeft, ToggleRight, Loader2, MessageSquare, Clock, WifiOff } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { getPusherClient, chatChannel, clientChannel } from "@/lib/pusher";
import { officeStatusText, shouldIaRespond } from "@/lib/businessHours";

// ── Types ─────────────────────────────────────────────────────────────────────
type Session = {
  id: string;
  clientId: string;
  contactId: string | null;
  controlMode: "human" | "ia" | "auto";
  client:   { id: string; name: string; rut: string | null };
  contact:  { id: string; name: string; phone: string | null; role: string | null } | null;
  messages: Message[];
  updatedAt: string;
};

type Message = {
  id: string;
  sessionId: string;
  role: "client" | "agent" | "ia";
  senderName: string | null;
  content: string;
  status: string;
  createdAt: string;
};

type Client = { id: string; name: string; rut: string | null; contacts: { id: string; name: string; phone: string | null; role: string | null }[] };

// ── Helpers ───────────────────────────────────────────────────────────────────
function fmtTime(iso: string) {
  const d = new Date(iso);
  return d.toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" });
}
function fmtDate(iso: string) {
  const d = new Date(iso);
  const today = new Date();
  if (d.toDateString() === today.toDateString()) return "Hoy";
  const yesterday = new Date(today); yesterday.setDate(today.getDate() - 1);
  if (d.toDateString() === yesterday.toDateString()) return "Ayer";
  return d.toLocaleDateString("es-CL", { day: "2-digit", month: "short" });
}

function groupByDate(messages: Message[]) {
  const groups: { date: string; messages: Message[] }[] = [];
  let current = "";
  for (const m of messages) {
    const d = fmtDate(m.createdAt);
    if (d !== current) { current = d; groups.push({ date: d, messages: [] }); }
    groups[groups.length - 1].messages.push(m);
  }
  return groups;
}

// ── Control Mode Toggle ───────────────────────────────────────────────────────
function ControlToggle({ mode, onChange }: { mode: "human" | "ia" | "auto"; onChange: (m: "human" | "ia" | "auto") => void }) {
  const cycles: ("human" | "ia" | "auto")[] = ["auto", "human", "ia"];
  const next = () => onChange(cycles[(cycles.indexOf(mode) + 1) % 3]);
  const labels = { auto: "Auto", human: "Humano", ia: "IA" };
  const colors = { auto: "#94a3b8", human: "#004de6", ia: "#a855f7" };
  return (
    <button onClick={next} title="Cambiar control" className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border transition-all"
      style={{ background: "var(--badge-bg)", borderColor: colors[mode], color: colors[mode] }}>
      {mode === "human" ? <User className="w-3 h-3" /> : mode === "ia" ? <Bot className="w-3 h-3" /> : <ToggleLeft className="w-3 h-3" />}
      {labels[mode]}
    </button>
  );
}

// ── Message Bubble ────────────────────────────────────────────────────────────
function Bubble({ msg, myName }: { msg: Message; myName: string }) {
  const isOwn = msg.role === "agent" || msg.role === "ia";
  const isIA  = msg.role === "ia";

  return (
    <div className={`flex ${isOwn ? "justify-end" : "justify-start"} mb-1`}>
      {!isOwn && (
        <div className="w-7 h-7 rounded-full bg-slate-600 flex items-center justify-center shrink-0 mr-2 mt-1 text-xs font-bold text-white">
          {(msg.senderName || "C").charAt(0).toUpperCase()}
        </div>
      )}
      <div className={`max-w-[72%] group`}>
        {!isOwn && msg.senderName && (
          <p className="text-[10px] font-semibold mb-0.5 ml-1" style={{ color: "var(--muted-text)" }}>{msg.senderName}</p>
        )}
        <div className={`px-3 py-2 rounded-2xl text-sm leading-relaxed shadow-sm relative ${
          isOwn
            ? isIA
              ? "rounded-br-sm bg-purple-600/90 text-white"
              : "rounded-br-sm bg-corporate-blue text-white"
            : "rounded-bl-sm"
        }`}
          style={!isOwn ? { background: "var(--card-bg)", color: "var(--card-text)", border: "1px solid var(--card-border)" } : undefined}>
          {isIA && <span className="text-[10px] opacity-70 block mb-0.5">✦ IA</span>}
          <p className="whitespace-pre-wrap break-words">{msg.content}</p>
          <span className={`text-[10px] block text-right mt-0.5 ${isOwn ? "text-white/60" : "opacity-50"}`} style={!isOwn ? { color: "var(--muted-text)" } : undefined}>
            {fmtTime(msg.createdAt)}
          </span>
        </div>
      </div>
      {isOwn && (
        <div className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ml-2 mt-1 text-xs font-bold text-white ${isIA ? "bg-purple-600" : "bg-corporate-blue"}`}>
          {isIA ? <Bot className="w-3.5 h-3.5" /> : (myName || "A").charAt(0).toUpperCase()}
        </div>
      )}
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export default function ChatPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === "Administrador" || user?.role === "Jefatura";

  const [clients,        setClients]        = useState<Client[]>([]);
  const [sessions,       setSessions]       = useState<Session[]>([]);
  const [activeSession,  setActiveSession]  = useState<Session | null>(null);
  const [messages,       setMessages]       = useState<Message[]>([]);
  const [searchClients,  setSearchClients]  = useState("");
  const [input,          setInput]          = useState("");
  const [sending,        setSending]        = useState(false);
  const [loadingSession, setLoadingSession] = useState(false);
  const [iaStatus,       setIaStatus]       = useState(officeStatusText());

  const bottomRef  = useRef<HTMLDivElement>(null);
  const inputRef   = useRef<HTMLTextAreaElement>(null);

  // ── Pusher suscripción ────────────────────────────────────────────────────
  useEffect(() => {
    if (!activeSession) return;
    const pusher = getPusherClient();
    if (!pusher) return; // Pusher no configurado — polling manual si se necesita
    const channel = pusher.subscribe(chatChannel(activeSession.id));
    channel.bind("new-message", (msg: Message) => {
      setMessages(prev => {
        if (prev.find(m => m.id === msg.id)) return prev;
        return [...prev, msg];
      });
    });
    return () => { pusher.unsubscribe(chatChannel(activeSession.id)); };
  }, [activeSession?.id]);

  // ── Cargar clientes ───────────────────────────────────────────────────────
  useEffect(() => {
    const url = isAdmin ? "/api/clients" : user?.id ? `/api/clients?ownerId=${user.id}` : "/api/clients";
    fetch(url).then(r => r.ok ? r.json() : []).then(data => {
      if (Array.isArray(data)) setClients(data.map((c: any) => ({
        id: c.id, name: c.name, rut: c.rut,
        contacts: c.contacts || [],
      })));
    });
  }, [isAdmin, user?.id]);

  // ── Cargar sesiones existentes ─────────────────────────────────────────────
  useEffect(() => {
    fetch("/api/chat-sessions").then(r => r.ok ? r.json() : []).then(setSessions);
  }, []);

  // ── Scroll al fondo ───────────────────────────────────────────────────────
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // ── Actualizar estado IA cada minuto ──────────────────────────────────────
  useEffect(() => {
    const t = setInterval(() => setIaStatus(officeStatusText()), 60_000);
    return () => clearInterval(t);
  }, []);

  // ── Abrir sesión ──────────────────────────────────────────────────────────
  const openSession = useCallback(async (clientId: string, contactId?: string) => {
    setLoadingSession(true);
    try {
      const res = await fetch("/api/chat-sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientId, contactId: contactId ?? null }),
      });
      if (res.ok) {
        const session: Session = await res.json();
        setActiveSession(session);
        setMessages(session.messages ?? []);
        // Actualizar lista de sesiones
        setSessions(prev => {
          const idx = prev.findIndex(s => s.id === session.id);
          return idx >= 0 ? prev.map((s, i) => i === idx ? session : s) : [session, ...prev];
        });
      }
    } finally { setLoadingSession(false); }
  }, []);

  // ── Cambiar control mode ──────────────────────────────────────────────────
  const changeControl = async (mode: "human" | "ia" | "auto") => {
    if (!activeSession) return;
    await fetch(`/api/chat-sessions/${activeSession.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ controlMode: mode }),
    });
    setActiveSession(prev => prev ? { ...prev, controlMode: mode } : prev);
  };

  // ── Enviar mensaje ────────────────────────────────────────────────────────
  const sendMessage = async () => {
    if (!input.trim() || !activeSession || sending) return;
    setSending(true);
    const content = input.trim();
    setInput("");
    try {
      await fetch(`/api/chat-sessions/${activeSession.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content, role: "agent", senderName: user?.name }),
      });
    } finally { setSending(false); inputRef.current?.focus(); }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(); }
  };

  // ── Simular mensaje de cliente (demo) ─────────────────────────────────────
  const simulateClientMessage = async () => {
    if (!activeSession) return;
    await fetch(`/api/chat-sessions/${activeSession.id}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content: "Hola, ¿me pueden ayudar con información de precios?", role: "client", senderName: activeSession.contact?.name ?? "Cliente" }),
    });
  };

  const filteredClients = clients.filter(c =>
    c.name.toLowerCase().includes(searchClients.toLowerCase()) ||
    (c.rut || "").includes(searchClients)
  );

  const groups = groupByDate(messages);

  // ── RENDER ─────────────────────────────────────────────────────────────────
  return (
    <div className="flex h-[calc(100vh-5rem)] rounded-2xl overflow-hidden" style={{ background: "var(--card-bg)", border: "1px solid var(--card-border)" }}>

      {/* ── Sidebar izquierdo ─────────────────────────────────────────────── */}
      <div className="w-80 shrink-0 flex flex-col" style={{ borderRight: "1px solid var(--card-border)" }}>

        {/* Header sidebar */}
        <div className="px-4 py-3 shrink-0" style={{ borderBottom: "1px solid var(--card-border)", background: "var(--table-header-bg)" }}>
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-bold text-base" style={{ color: "var(--heading-text)" }}>Mensajes</h2>
            <div className="flex items-center gap-1.5 text-[10px] px-2 py-0.5 rounded-full" style={{ background: shouldIaRespond() ? "rgba(168,85,247,0.15)" : "rgba(34,197,94,0.1)", color: shouldIaRespond() ? "#a855f7" : "#22c55e", border: `1px solid ${shouldIaRespond() ? "rgba(168,85,247,0.3)" : "rgba(34,197,94,0.2)"}` }}>
              {shouldIaRespond() ? <Bot className="w-2.5 h-2.5" /> : <User className="w-2.5 h-2.5" />}
              {iaStatus}
            </div>
          </div>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 pointer-events-none" style={{ color: "var(--muted-text)" }} />
            <input type="text" value={searchClients} onChange={e => setSearchClients(e.target.value)}
              placeholder="Buscar empresa..."
              className="w-full pl-9 pr-3 py-2 text-sm rounded-xl focus:outline-none focus:ring-2 focus:ring-corporate-blue"
              style={{ background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)" }} />
          </div>
        </div>

        {/* Lista de clientes / sesiones recientes */}
        <div className="flex-1 overflow-y-auto custom-scrollbar">
          {/* Sesiones existentes */}
          {sessions.length > 0 && (
            <div>
              <p className="px-4 pt-3 pb-1 text-[10px] font-semibold uppercase tracking-wider" style={{ color: "var(--muted-text)" }}>Conversaciones recientes</p>
              {sessions
                .filter(s => !searchClients || s.client.name.toLowerCase().includes(searchClients.toLowerCase()))
                .slice(0, 8)
                .map(s => (
                  <button key={s.id} onClick={() => { setActiveSession(s); setMessages([]); openSession(s.clientId, s.contactId ?? undefined); }}
                    className="w-full flex items-center gap-3 px-4 py-3 transition-colors text-left"
                    style={{ background: activeSession?.id === s.id ? "var(--table-row-hover)" : "transparent", borderBottom: "1px solid var(--card-border)" }}
                    onMouseEnter={e => { if (activeSession?.id !== s.id) e.currentTarget.style.background = "var(--table-row-hover)"; }}
                    onMouseLeave={e => { if (activeSession?.id !== s.id) e.currentTarget.style.background = "transparent"; }}>
                    <div className="w-10 h-10 rounded-full bg-corporate-blue/15 flex items-center justify-center shrink-0 text-sm font-bold" style={{ color: "#004de6" }}>
                      {s.client.name.charAt(0)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold truncate" style={{ color: "var(--heading-text)" }}>{s.client.name}</p>
                      <p className="text-xs truncate" style={{ color: "var(--muted-text)" }}>
                        {s.messages?.[0]?.content || "Sin mensajes"}
                      </p>
                    </div>
                    <div className="text-[10px] shrink-0" style={{ color: "var(--muted-text)" }}>{fmtTime(s.updatedAt)}</div>
                  </button>
                ))}
            </div>
          )}

          {/* Todos los clientes para iniciar chat */}
          <p className="px-4 pt-3 pb-1 text-[10px] font-semibold uppercase tracking-wider" style={{ color: "var(--muted-text)" }}>Todos los clientes</p>
          {filteredClients.length === 0 ? (
            <p className="px-4 py-3 text-sm" style={{ color: "var(--muted-text)" }}>Sin resultados</p>
          ) : filteredClients.map(c => (
            <div key={c.id}>
              <button onClick={() => openSession(c.id)}
                className="w-full flex items-center gap-3 px-4 py-3 transition-colors text-left"
                style={{ borderBottom: "1px solid var(--card-border)" }}
                onMouseEnter={e => { e.currentTarget.style.background = "var(--table-row-hover)"; }}
                onMouseLeave={e => { e.currentTarget.style.background = "transparent"; }}>
                <div className="w-10 h-10 rounded-full bg-corporate-orange/15 flex items-center justify-center shrink-0 text-sm font-bold" style={{ color: "#ff5c00" }}>
                  <Building2 className="w-4 h-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold truncate" style={{ color: "var(--heading-text)" }}>{c.name}</p>
                  <p className="text-xs truncate" style={{ color: "var(--muted-text)" }}>{c.rut ?? `${c.contacts.length} contactos`}</p>
                </div>
              </button>
              {/* Sub-contactos */}
              {c.contacts.slice(0, 3).map(ct => (
                <button key={ct.id} onClick={() => openSession(c.id, ct.id)}
                  className="w-full flex items-center gap-3 pl-10 pr-4 py-2 transition-colors text-left"
                  style={{ borderBottom: "1px solid var(--card-border)" }}
                  onMouseEnter={e => { e.currentTarget.style.background = "var(--table-row-hover)"; }}
                  onMouseLeave={e => { e.currentTarget.style.background = "transparent"; }}>
                  <div className="w-7 h-7 rounded-full bg-slate-600 flex items-center justify-center shrink-0 text-[11px] font-bold text-white">
                    {ct.name.charAt(0)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium truncate" style={{ color: "var(--heading-text)" }}>{ct.name}</p>
                    <p className="text-[10px] truncate" style={{ color: "var(--muted-text)" }}>{ct.role ?? ct.phone ?? ""}</p>
                  </div>
                </button>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* ── Panel derecho: chat ───────────────────────────────────────────── */}
      {!activeSession ? (
        <div className="flex-1 flex flex-col items-center justify-center gap-4">
          <MessageSquare className="w-16 h-16 opacity-10" style={{ color: "var(--muted-text)" }} />
          <p className="text-lg font-semibold" style={{ color: "var(--muted-text)" }}>Selecciona un cliente para comenzar</p>
          <p className="text-sm" style={{ color: "var(--muted-text)" }}>Elige una empresa o contacto del panel izquierdo</p>
        </div>
      ) : loadingSession ? (
        <div className="flex-1 flex items-center justify-center">
          <Loader2 className="w-8 h-8 animate-spin" style={{ color: "var(--muted-text)" }} />
        </div>
      ) : (
        <div className="flex-1 flex flex-col min-w-0">

          {/* Header chat */}
          <div className="px-5 py-3 flex items-center justify-between shrink-0" style={{ borderBottom: "1px solid var(--card-border)", background: "var(--table-header-bg)" }}>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-corporate-blue/15 flex items-center justify-center text-sm font-bold" style={{ color: "#004de6" }}>
                {activeSession.client.name.charAt(0)}
              </div>
              <div>
                <p className="font-semibold text-sm" style={{ color: "var(--heading-text)" }}>
                  {activeSession.client.name}
                  {activeSession.contact && <span className="font-normal text-xs ml-2" style={{ color: "var(--muted-text)" }}>· {activeSession.contact.name}</span>}
                </p>
                <p className="text-xs flex items-center gap-1" style={{ color: "var(--muted-text)" }}>
                  {activeSession.contact?.phone && <><Phone className="w-3 h-3" />{activeSession.contact.phone}</>}
                  {!activeSession.contact?.phone && activeSession.client.rut}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <ControlToggle mode={activeSession.controlMode} onChange={changeControl} />
              {/* Demo: simular mensaje de cliente */}
              <button onClick={simulateClientMessage} title="Simular mensaje de cliente (demo)"
                className="text-[10px] px-2 py-1 rounded opacity-40 hover:opacity-80 transition-opacity"
                style={{ border: "1px solid var(--card-border)", color: "var(--muted-text)" }}>
                Demo cliente
              </button>
            </div>
          </div>

          {/* Mensajes */}
          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-1 custom-scrollbar"
            style={{ backgroundImage: "radial-gradient(var(--card-border) 1px, transparent 1px)", backgroundSize: "20px 20px", backgroundAttachment: "local" }}>
            {messages.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full gap-3 opacity-40">
                <MessageSquare className="w-12 h-12" style={{ color: "var(--muted-text)" }} />
                <p className="text-sm" style={{ color: "var(--muted-text)" }}>Sin mensajes aún. Inicia la conversación.</p>
              </div>
            ) : groups.map(g => (
              <div key={g.date}>
                <div className="flex items-center gap-2 my-4">
                  <div className="flex-1 h-px" style={{ background: "var(--card-border)" }} />
                  <span className="text-[10px] font-semibold px-3 py-0.5 rounded-full" style={{ background: "var(--badge-bg)", color: "var(--muted-text)", border: "1px solid var(--card-border)" }}>{g.date}</span>
                  <div className="flex-1 h-px" style={{ background: "var(--card-border)" }} />
                </div>
                {g.messages.map(m => <Bubble key={m.id} msg={m} myName={user?.name ?? "A"} />)}
              </div>
            ))}
            <div ref={bottomRef} />
          </div>

          {/* Input */}
          <div className="shrink-0 px-4 py-3 flex items-end gap-3" style={{ borderTop: "1px solid var(--card-border)", background: "var(--table-header-bg)" }}>
            <textarea
              ref={inputRef}
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Escribe un mensaje... (Enter para enviar, Shift+Enter nueva línea)"
              rows={1}
              disabled={sending}
              className="flex-1 text-sm px-4 py-2.5 rounded-xl resize-none focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all disabled:opacity-50"
              style={{
                background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)",
                maxHeight: 120, overflowY: "auto",
              }}
              onInput={e => {
                const t = e.target as HTMLTextAreaElement;
                t.style.height = "auto";
                t.style.height = Math.min(t.scrollHeight, 120) + "px";
              }}
            />
            <button onClick={sendMessage} disabled={!input.trim() || sending}
              className="w-10 h-10 rounded-xl flex items-center justify-center bg-corporate-blue hover:bg-corporate-blueDark text-white transition-all disabled:opacity-40 disabled:cursor-not-allowed shrink-0">
              {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
