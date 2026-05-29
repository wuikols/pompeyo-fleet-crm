"use client";

/**
 * ChatBotTab — Chat IA por cliente, vive en la pestaña "ChatBot" de cada ficha.
 *
 * Comportamiento dinámico:
 *  - 0 contactos → placeholder "Sin contactos"
 *  - 1 contacto  → chat a pantalla completa (sin sidebar)
 *  - 2+ contactos → sidebar izquierdo con lista + panel derecho con el chat
 *
 * El título "Asistente CRM" es SIEMPRE blanco (no hereda el modo día/noche).
 */

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Send, Bot, User, Phone, MessageSquare, Loader2,
  ToggleLeft, ToggleRight, Clock, ChevronRight, UserCircle2,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { shouldIaRespond, officeStatusText } from "@/lib/businessHours";
import { getPusherClient, chatChannel } from "@/lib/pusher";

// ── Types ─────────────────────────────────────────────────────────────────────
type Contact = {
  id: string | number;
  name: string;
  role?: string | null;
  email?: string;
  phone?: string | null;
  isPrimary?: boolean;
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

type Session = {
  id: string;
  controlMode: "human" | "ia" | "auto";
  messages: Message[];
};

// ── Helpers ───────────────────────────────────────────────────────────────────
function fmtTime(iso: string) {
  return new Date(iso).toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" });
}

function fmtDateLabel(iso: string) {
  const d = new Date(iso);
  const today = new Date();
  if (d.toDateString() === today.toDateString()) return "Hoy";
  const yesterday = new Date(today); yesterday.setDate(today.getDate() - 1);
  if (d.toDateString() === yesterday.toDateString()) return "Ayer";
  return d.toLocaleDateString("es-CL", { day: "2-digit", month: "long" });
}

function groupByDate(messages: Message[]) {
  const groups: { label: string; messages: Message[] }[] = [];
  let current = "";
  for (const m of messages) {
    const lbl = fmtDateLabel(m.createdAt);
    if (lbl !== current) { current = lbl; groups.push({ label: lbl, messages: [] }); }
    groups[groups.length - 1].messages.push(m);
  }
  return groups;
}

// ── ControlToggle ─────────────────────────────────────────────────────────────
type ControlMode = "auto" | "human" | "ia";
function ControlToggle({ mode, onChange, disabled }: { mode: ControlMode; onChange: (m: ControlMode) => void; disabled?: boolean }) {
  const cycle: ControlMode[] = ["auto", "human", "ia"];
  const next = () => onChange(cycle[(cycle.indexOf(mode) + 1) % 3]);
  const labels: Record<ControlMode, string> = { auto: "Automático", human: "Humano", ia: "IA" };
  const icons: Record<ControlMode, React.ReactNode> = {
    auto: <ToggleLeft className="w-3.5 h-3.5" />,
    human: <User className="w-3.5 h-3.5" />,
    ia: <Bot className="w-3.5 h-3.5" />,
  };
  const colors: Record<ControlMode, string> = {
    auto: "rgba(148,163,184,0.6)",
    human: "rgba(0,77,230,0.8)",
    ia: "rgba(168,85,247,0.8)",
  };
  return (
    <button onClick={next} disabled={disabled} title={`Control: ${labels[mode]} — clic para cambiar`}
      className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border transition-all"
      style={{ background: "rgba(255,255,255,0.1)", borderColor: "rgba(255,255,255,0.3)", color: "#fff" }}>
      {icons[mode]}
      {labels[mode]}
    </button>
  );
}

// ── Bubble ────────────────────────────────────────────────────────────────────
function Bubble({ msg, agentName }: { msg: Message; agentName: string }) {
  const isOwn = msg.role !== "client";
  const isIA  = msg.role === "ia";

  return (
    <div className={`flex ${isOwn ? "justify-end" : "justify-start"} mb-1.5 group`}>
      {!isOwn && (
        <div className="w-7 h-7 rounded-full bg-emerald-600 flex items-center justify-center shrink-0 mr-2 mt-0.5 text-xs font-bold text-white">
          {(msg.senderName ?? "C").charAt(0).toUpperCase()}
        </div>
      )}
      <div className="max-w-[70%]">
        {!isOwn && msg.senderName && (
          <p className="text-[10px] font-semibold mb-0.5 ml-1 text-emerald-400">{msg.senderName}</p>
        )}
        <div className={`px-3.5 py-2 rounded-2xl text-sm shadow-sm ${
          isOwn
            ? isIA
              ? "rounded-br-sm bg-purple-600 text-white"
              : "rounded-br-sm bg-[#004de6] text-white"
            : "rounded-bl-sm bg-[#1e293b] text-slate-100 border border-slate-700"
        }`}>
          {isIA && <span className="block text-[10px] text-purple-300 mb-0.5">✦ Asistente IA</span>}
          <p className="whitespace-pre-wrap break-words leading-relaxed">{msg.content}</p>
          <span className="block text-right text-[10px] mt-0.5 opacity-60">{fmtTime(msg.createdAt)}</span>
        </div>
      </div>
      {isOwn && (
        <div className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ml-2 mt-0.5 text-xs font-bold text-white ${isIA ? "bg-purple-600" : "bg-[#004de6]"}`}>
          {isIA ? <Bot className="w-3.5 h-3.5" /> : agentName.charAt(0).toUpperCase()}
        </div>
      )}
    </div>
  );
}

// ── ChatPanel ─────────────────────────────────────────────────────────────────
function ChatPanel({
  clientId, clientName, contact, agentName,
}: {
  clientId: string; clientName: string; contact: Contact; agentName: string;
}) {
  const [session,  setSession]  = useState<Session | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input,    setInput]    = useState("");
  const [sending,   setSending]   = useState(false);
  const [loading,   setLoading]   = useState(true);
  const [iaStatus,  setIaStatus]  = useState(officeStatusText());
  const [iaAssist,  setIaAssist]  = useState(false);  // cargando respuesta IA manual

  const bottomRef   = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Cargar / crear sesión
  useEffect(() => {
    setLoading(true);
    setMessages([]);
    fetch("/api/chat-sessions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ clientId, contactId: String(contact.id) }),
    })
      .then(r => r.ok ? r.json() : null)
      .then(s => {
        if (!s) return;
        setSession(s);
        setMessages(s.messages ?? []);
      })
      .finally(() => setLoading(false));
  }, [clientId, contact.id]);

  // Pusher real-time
  useEffect(() => {
    if (!session?.id) return;
    const pusher = getPusherClient();
    if (!pusher) return;
    const ch = pusher.subscribe(chatChannel(session.id));
    ch.bind("new-message", (msg: Message) => {
      setMessages(prev => prev.find(m => m.id === msg.id) ? prev : [...prev, msg]);
    });
    return () => pusher.unsubscribe(chatChannel(session.id));
  }, [session?.id]);

  // Polling fallback (si no hay Pusher configurado)
  useEffect(() => {
    if (!session?.id || process.env.NEXT_PUBLIC_PUSHER_KEY) return;
    const t = setInterval(async () => {
      const r = await fetch(`/api/chat-sessions/${session.id}`);
      if (r.ok) {
        const s = await r.json();
        setMessages(s.messages ?? []);
      }
    }, 5000);
    return () => clearInterval(t);
  }, [session?.id]);

  // Scroll al fondo
  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages]);

  // Horario
  useEffect(() => {
    const t = setInterval(() => setIaStatus(officeStatusText()), 60_000);
    return () => clearInterval(t);
  }, []);

  const changeControl = async (mode: ControlMode) => {
    if (!session) return;
    setSession(prev => prev ? { ...prev, controlMode: mode } : prev);
    await fetch(`/api/chat-sessions/${session.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ controlMode: mode }),
    });
  };

  const send = async () => {
    if (!input.trim() || !session || sending) return;
    setSending(true);
    const content = input.trim();
    setInput("");
    if (textareaRef.current) { textareaRef.current.style.height = "auto"; }
    try {
      await fetch(`/api/chat-sessions/${session.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content, role: "agent", senderName: agentName }),
      });
    } finally { setSending(false); textareaRef.current?.focus(); }
  };

  // Consultar IA manualmente (independiente del horario y del modo de control)
  const askIa = async () => {
    if (!session || iaAssist) return;
    setIaAssist(true);
    try {
      await fetch(`/api/chat-sessions/${session.id}/ia-assist`, { method: "POST" });
    } finally {
      setIaAssist(false);
      textareaRef.current?.focus();
    }
  };

  // Demo: simular mensaje entrante del cliente
  const simulateClient = async () => {
    if (!session) return;
    await fetch(`/api/chat-sessions/${session.id}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content: "Hola, ¿me pueden ayudar con información?", role: "client", senderName: contact.name }),
    });
  };

  const groups = groupByDate(messages);
  const mode   = session?.controlMode ?? "auto";
  const iaOn   = shouldIaRespond();

  return (
    <div className="flex flex-col h-full" style={{ background: "#0a1929" }}>

      {/* ── Header — fondo siempre azul, texto siempre blanco ── */}
      <div className="shrink-0 flex items-center justify-between px-4 py-3"
        style={{ background: "linear-gradient(135deg,#004de6 0%,#1a56db 100%)", borderBottom: "1px solid rgba(255,255,255,0.1)" }}>
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-white/20 flex items-center justify-center text-sm font-bold text-white shrink-0">
            {contact.name.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0">
            {/* Título SIEMPRE blanco */}
            <p className="font-bold text-sm text-white leading-tight truncate">
              Asistente CRM
            </p>
            <p className="text-[11px] text-white/70 truncate">
              {contact.name}{contact.role ? ` · ${contact.role}` : ""}
              {contact.phone ? ` · ${contact.phone}` : ""}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {/* Indicador horario */}
          <div className="hidden sm:flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full"
            style={{ background: iaOn ? "rgba(168,85,247,0.3)" : "rgba(34,197,94,0.3)", color: iaOn ? "#d8b4fe" : "#86efac" }}>
            {iaOn ? <Bot className="w-2.5 h-2.5" /> : <Clock className="w-2.5 h-2.5" />}
            {iaStatus}
          </div>
          <ControlToggle mode={mode} onChange={changeControl} />
          {/* Botón demo — solo en desarrollo */}
          {process.env.NODE_ENV !== "production" && (
            <button onClick={simulateClient} title="Simular mensaje de cliente"
              className="text-[10px] px-2 py-1 rounded opacity-50 hover:opacity-90 text-white border border-white/30 transition-opacity hidden sm:block">
              Demo
            </button>
          )}
        </div>
      </div>

      {/* ── Área de mensajes ── */}
      <div className="flex-1 overflow-y-auto px-4 py-4 custom-scrollbar"
        style={{
          background: "url(\"data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%23203354' fill-opacity='0.4'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E\")  #0d1f35",
        }}>
        {loading ? (
          <div className="flex items-center justify-center h-full">
            <Loader2 className="w-8 h-8 animate-spin text-slate-500" />
          </div>
        ) : messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full gap-3 opacity-40">
            <MessageSquare className="w-12 h-12 text-slate-500" />
            <p className="text-sm text-slate-500">Sin mensajes aún — el bot responde cuando el cliente escribe primero</p>
          </div>
        ) : groups.map(g => (
          <div key={g.label}>
            {/* Separador de fecha */}
            <div className="flex items-center gap-2 my-4">
              <div className="flex-1 h-px bg-slate-700/50" />
              <span className="text-[10px] font-semibold px-3 py-0.5 rounded-full bg-slate-800 text-slate-400 border border-slate-700">
                {g.label}
              </span>
              <div className="flex-1 h-px bg-slate-700/50" />
            </div>
            {g.messages.map(m => <Bubble key={m.id} msg={m} agentName={agentName} />)}
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      {/* ── Input ── */}
      <div className="shrink-0 flex items-end gap-2 px-4 py-3"
        style={{ background: "#0d1f35", borderTop: "1px solid #1e3a5f" }}>
        <textarea
          ref={textareaRef}
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
          onInput={e => {
            const t = e.target as HTMLTextAreaElement;
            t.style.height = "auto";
            t.style.height = Math.min(t.scrollHeight, 120) + "px";
          }}
          placeholder="Escribe un mensaje... (Enter = enviar · Shift+Enter = nueva línea)"
          rows={1}
          disabled={sending}
          className="flex-1 text-sm px-4 py-2.5 rounded-2xl resize-none focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all disabled:opacity-50 text-white placeholder:text-slate-500"
          style={{ background: "#1e3a5f", border: "1px solid #2d4f7c", maxHeight: 120, overflowY: "auto" }}
        />
        {/* Botón "Consultar IA" — activa respuesta IA on-demand sin cambiar el modo de control */}
        <button
          onClick={askIa}
          disabled={!session || iaAssist}
          title="Consultar IA — pide al asistente que responda ahora (vehículos, precios, etc.)"
          className="flex items-center gap-1 px-2.5 py-2 rounded-xl text-xs font-semibold border transition-all disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
          style={{ background: "rgba(168,85,247,0.15)", borderColor: "rgba(168,85,247,0.4)", color: "#d8b4fe" }}>
          {iaAssist
            ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
            : <Bot className="w-3.5 h-3.5" />}
          <span className="hidden sm:inline">Consultar IA</span>
        </button>
        <button onClick={send} disabled={!input.trim() || sending}
          className="w-10 h-10 rounded-full flex items-center justify-center text-white transition-all disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
          style={{ background: "#25d366" }}>
          {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
        </button>
      </div>
    </div>
  );
}

// ── ContactSidebar item ───────────────────────────────────────────────────────
function ContactItem({ contact, active, onClick, lastMsg }: {
  contact: Contact; active: boolean; onClick: () => void; lastMsg?: string;
}) {
  return (
    <button onClick={onClick}
      className="w-full flex items-center gap-3 px-4 py-3 transition-colors text-left"
      style={{
        background: active ? "rgba(0,77,230,0.15)" : "transparent",
        borderBottom: "1px solid #1e3a5f",
        borderLeft: active ? "3px solid #004de6" : "3px solid transparent",
      }}
      onMouseEnter={e => { if (!active) e.currentTarget.style.background = "rgba(255,255,255,0.04)"; }}
      onMouseLeave={e => { if (!active) e.currentTarget.style.background = "transparent"; }}>
      <div className="w-10 h-10 rounded-full bg-emerald-700/60 flex items-center justify-center shrink-0 text-sm font-bold text-white">
        {contact.name.charAt(0).toUpperCase()}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1">
          <p className="text-sm font-semibold truncate text-white">{contact.name}</p>
          {contact.isPrimary && (
            <span className="text-[9px] px-1.5 py-0.5 rounded bg-blue-600/30 text-blue-300 border border-blue-500/30 shrink-0">Principal</span>
          )}
        </div>
        <p className="text-[11px] truncate text-slate-400">{contact.role ?? contact.phone ?? "Sin cargo"}</p>
        {lastMsg && <p className="text-[10px] truncate text-slate-500 mt-0.5">{lastMsg}</p>}
      </div>
      {active && <ChevronRight className="w-3.5 h-3.5 text-blue-400 shrink-0" />}
    </button>
  );
}

// ── Main component ────────────────────────────────────────────────────────────
export default function ChatBotTab({
  clientId, clientName, contacts,
}: {
  clientId: string; clientName: string; contacts: Contact[];
}) {
  const { user } = useAuth();
  const agentName = user?.name ?? "Agente";
  const [selectedContactId, setSelectedContactId] = useState<string | number | null>(
    contacts.length > 0 ? contacts[0].id : null
  );

  // Normalizar contacts (ids pueden ser number desde el mock)
  const normalizedContacts = contacts.map(c => ({ ...c, id: String(c.id) }));
  const selectedContact = normalizedContacts.find(c => String(c.id) === String(selectedContactId)) ?? null;

  // ── Sin contactos ─────────────────────────────────────────────────────────
  if (normalizedContacts.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] gap-4 rounded-2xl"
        style={{ background: "#0a1929", border: "1px solid #1e3a5f" }}>
        <UserCircle2 className="w-14 h-14 text-slate-600" />
        <p className="text-base font-semibold text-slate-400">Sin contactos registrados</p>
        <p className="text-sm text-slate-500 max-w-xs text-center">
          Agrega al menos un contacto a esta empresa para poder iniciar un chat.
        </p>
      </div>
    );
  }

  // ── 1 contacto — pantalla completa ───────────────────────────────────────
  if (normalizedContacts.length === 1) {
    return (
      <div className="rounded-2xl overflow-hidden" style={{ height: "min(680px, calc(100vh - 240px))", border: "1px solid #1e3a5f" }}>
        <ChatPanel clientId={clientId} clientName={clientName} contact={normalizedContacts[0]} agentName={agentName} />
      </div>
    );
  }

  // ── 2+ contactos — sidebar + panel ───────────────────────────────────────
  return (
    <div className="flex rounded-2xl overflow-hidden" style={{ height: "min(680px, calc(100vh - 240px))", border: "1px solid #1e3a5f" }}>

      {/* Sidebar de contactos */}
      <div className="w-64 shrink-0 flex flex-col" style={{ background: "#0d1f35", borderRight: "1px solid #1e3a5f" }}>
        {/* Header sidebar */}
        <div className="px-4 py-3 shrink-0" style={{ background: "linear-gradient(135deg,#004de6 0%,#1a56db 100%)" }}>
          <p className="text-xs font-bold text-white/60 uppercase tracking-wider mb-0.5">Empresa</p>
          <p className="font-bold text-white text-sm truncate">{clientName}</p>
          <p className="text-[10px] text-white/60 mt-0.5">{normalizedContacts.length} contactos</p>
        </div>
        {/* Lista contactos */}
        <div className="flex-1 overflow-y-auto custom-scrollbar">
          <p className="px-4 pt-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            Selecciona un contacto
          </p>
          {normalizedContacts.map(ct => (
            <ContactItem
              key={ct.id}
              contact={ct}
              active={String(ct.id) === String(selectedContactId)}
              onClick={() => setSelectedContactId(ct.id)}
            />
          ))}
        </div>
      </div>

      {/* Panel de chat */}
      <div className="flex-1 min-w-0">
        {selectedContact ? (
          <ChatPanel
            key={selectedContact.id}
            clientId={clientId}
            clientName={clientName}
            contact={selectedContact}
            agentName={agentName}
          />
        ) : (
          <div className="flex items-center justify-center h-full" style={{ background: "#0a1929" }}>
            <div className="text-center opacity-40">
              <MessageSquare className="w-12 h-12 text-slate-500 mx-auto mb-3" />
              <p className="text-sm text-slate-500">Selecciona un contacto para ver el chat</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
