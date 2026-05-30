"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { usePathname } from "next/navigation";
import { X, Send, Loader2, Bot, GripVertical, GripHorizontal, Trash2 } from "lucide-react";
import Image from "next/image";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/components/ThemeProvider";

interface Message {
  role: "user" | "assistant";
  content: string;
}

// Renderiza texto plano respetando saltos de línea
function PlainMessage({ content }: { content: string }) {
  const lines = (content ?? "").split("\n");
  return (
    <div className="space-y-1 text-sm leading-relaxed">
      {lines.map((line, i) =>
        line.trim() === ""
          ? <div key={i} className="h-1" />
          : <p key={i}>{line}</p>
      )}
    </div>
  );
}

const WELCOME: Message = {
  role: "assistant",
  content: "Hola, soy AutonIA, tu asistente digital del CRM. Puedo buscar clientes, contactos, revisar tu agenda, cotizaciones, minutas, negocios, agendar gestiones y más. ¿En qué te puedo ayudar hoy?",
};

function storageKey(userId?: string) {
  return `autonia_chat_${userId ?? "guest"}`;
}

function loadMessages(userId?: string): Message[] {
  try {
    const raw = localStorage.getItem(storageKey(userId));
    if (!raw) return [WELCOME];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : [WELCOME];
  } catch {
    return [WELCOME];
  }
}

function saveMessages(userId: string | undefined, msgs: Message[]) {
  try {
    // Guardar máximo 60 mensajes para no saturar localStorage
    localStorage.setItem(storageKey(userId), JSON.stringify(msgs.slice(-60)));
  } catch { /* ignorar si localStorage no está disponible */ }
}

// ── Component ─────────────────────────────────────────────────────────────────
export default function ChatBotWidget() {
  const { user }                  = useAuth();
  const { isChatOpen, closeChat } = useTheme();
  const pathname                  = usePathname();

  const [messages, setMessages] = useState<Message[]>([WELCOME]);
  const [input,   setInput]   = useState("");
  const [loading, setLoading] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  // ── Posición (arrastre del header) ────────────────────────────────────────
  const [pos,      setPos]      = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const dragStart = useRef<{ mx: number; my: number; px: number; py: number } | null>(null);

  // ── Tamaño (arrastre del handle) ──────────────────────────────────────────
  const [size,     setSize]     = useState({ w: 400, h: 560 });
  const [resizing, setResizing] = useState(false);
  const resizeStart = useRef<{ mx: number; my: number; w: number; h: number } | null>(null);

  const panelRef       = useRef<HTMLDivElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef       = useRef<HTMLInputElement>(null);

  // Cargar historial desde localStorage una vez que el userId esté disponible
  useEffect(() => {
    if (hydrated) return;
    setMessages(loadMessages(user?.id));
    setHydrated(true);
  }, [user?.id, hydrated]);

  // Persistir mensajes en localStorage cada vez que cambian
  useEffect(() => {
    if (!hydrated) return;
    saveMessages(user?.id, messages);
  }, [messages, user?.id, hydrated]);

  const resetChat = useCallback(() => {
    setMessages([WELCOME]);
    try { localStorage.removeItem(storageKey(user?.id)); } catch { /* ignorar */ }
  }, [user?.id]);

  useEffect(() => {
    if (isChatOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
      setTimeout(() => inputRef.current?.focus(), 120);
    }
  }, [messages, isChatOpen]);

  // Drag header
  const onDragDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    setDragging(true);
    dragStart.current = { mx: e.clientX, my: e.clientY, px: pos.x, py: pos.y };
  }, [pos]);

  useEffect(() => {
    if (!dragging) return;
    const onMove = (e: MouseEvent) => {
      if (!dragStart.current) return;
      setPos({
        x: dragStart.current.px - (e.clientX - dragStart.current.mx),
        y: dragStart.current.py - (e.clientY - dragStart.current.my),
      });
    };
    const onUp = () => setDragging(false);
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup",  onUp);
    return () => { window.removeEventListener("mousemove", onMove); window.removeEventListener("mouseup", onUp); };
  }, [dragging]);

  // Resize handle (esquina inferior-izquierda — crece hacia la izquierda y arriba)
  const onResizeDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setResizing(true);
    resizeStart.current = { mx: e.clientX, my: e.clientY, w: size.w, h: size.h };
  }, [size]);

  useEffect(() => {
    if (!resizing) return;
    const onMove = (e: MouseEvent) => {
      if (!resizeStart.current) return;
      const dx = e.clientX - resizeStart.current.mx;
      const dy = e.clientY - resizeStart.current.my;
      setSize({
        w: Math.max(320, Math.min(780, resizeStart.current.w - dx)),
        h: Math.max(380, Math.min(920, resizeStart.current.h - dy)),
      });
    };
    const onUp = () => setResizing(false);
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup",  onUp);
    return () => { window.removeEventListener("mousemove", onMove); window.removeEventListener("mouseup", onUp); };
  }, [resizing]);

  // ── Send ──────────────────────────────────────────────────────────────────
  const sendMessage = async () => {
    const text = input.trim();
    if (!text || loading) return;

    const newMessages: Message[] = [...messages, { role: "user", content: text }];
    setMessages(newMessages);
    setInput("");
    setLoading(true);

    try {
      const res  = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message:     text,
          userName:    user?.name,
          userRole:    user?.role,
          userId:      user?.id,
          currentPage: pathname,
          history:     newMessages.slice(-10, -1),
        }),
      });
      const data = await res.json();
      const reply = res.ok
        ? (typeof data.reply === "string" && data.reply.trim() ? data.reply : "El asistente no generó una respuesta.")
        : (data.error || "Ocurrió un error. Intenta de nuevo.");
      setMessages([...newMessages, { role: "assistant", content: reply }]);
    } catch {
      setMessages([...newMessages, { role: "assistant", content: "Sin conexión. Verifica tu red e intenta de nuevo." }]);
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(); }
  };

  if (!isChatOpen) return null;

  return (
    <div
      ref={panelRef}
      className="fixed z-[80] flex flex-col rounded-2xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200"
      style={{
        width:      size.w,
        height:     size.h,
        bottom:     `${24 + pos.y}px`,
        right:      `${24 + pos.x}px`,
        background: "var(--dropdown-bg)",
        border:     "1px solid var(--card-border)",
        userSelect: dragging || resizing ? "none" : undefined,
      }}
    >
      {/* Handle de redimensionado — esquina superior-izquierda */}
      <div
        onMouseDown={onResizeDown}
        className="absolute top-0 left-0 w-6 h-6 z-20 flex items-center justify-center cursor-nw-resize"
        title="Arrastrar para redimensionar"
        style={{ borderRadius: "12px 0 8px 0" }}
      >
        <GripHorizontal className="w-3 h-3 rotate-45 opacity-40 pointer-events-none" style={{ color: "#fff" }} />
      </div>

      {/* Header — arrastrable */}
      <div
        className="flex items-center justify-between px-4 py-3 shrink-0 cursor-grab active:cursor-grabbing"
        style={{ background: "#004de6", borderBottom: "1px solid rgba(255,255,255,0.1)" }}
        onMouseDown={onDragDown}
      >
        <div className="flex items-center gap-2 pointer-events-none">
          <GripVertical className="w-3.5 h-3.5 text-white/40" />
          <Image src="/favicon-blanco.png" alt="logo" width={20} height={20} className="object-contain" />
          <span className="text-sm font-semibold" style={{ color: "#ffffff" }}>AutonIA - Asistente digital</span>
          <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />
        </div>
        <div className="flex items-center gap-1" onMouseDown={(e) => e.stopPropagation()}>
          <button
            onClick={resetChat}
            title="Nueva conversación"
            className="p-1 rounded-lg text-white/70 hover:text-white hover:bg-white/10 transition-all cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={closeChat}
            className="p-1 rounded-lg text-white/70 hover:text-white hover:bg-white/10 transition-all cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Mensajes */}
      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-4 custom-scrollbar">
        {messages.map((msg, i) => (
          <div key={i} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
            {msg.role === "assistant" && (
              <div className="w-7 h-7 rounded-full bg-corporate-blue/20 flex items-center justify-center shrink-0 mr-2 mt-0.5">
                <Bot className="w-3.5 h-3.5 text-corporate-blueLight" />
              </div>
            )}
            <div
              className={`max-w-[84%] rounded-2xl px-4 py-3 ${
                msg.role === "user"
                  ? "bg-corporate-blue text-white rounded-br-sm"
                  : "rounded-bl-sm"
              }`}
              style={
                msg.role === "assistant"
                  ? { background: "var(--card-bg)", color: "var(--foreground)", border: "1px solid var(--card-border)" }
                  : undefined
              }
            >
              {msg.role === "assistant"
                ? <PlainMessage content={msg.content} />
                : <p className="text-sm leading-relaxed">{msg.content}</p>
              }
            </div>
          </div>
        ))}

        {loading && (
          <div className="flex justify-start">
            <div className="w-7 h-7 rounded-full bg-corporate-blue/20 flex items-center justify-center shrink-0 mr-2">
              <Bot className="w-3.5 h-3.5 text-corporate-blueLight" />
            </div>
            <div className="rounded-2xl rounded-bl-sm px-4 py-3 flex items-center gap-2"
              style={{ background: "var(--card-bg)", border: "1px solid var(--card-border)" }}>
              <span className="flex gap-1">
                {[0,1,2].map(n => (
                  <span key={n} className="w-1.5 h-1.5 rounded-full bg-corporate-blue animate-bounce"
                    style={{ animationDelay: `${n * 0.15}s` }} />
                ))}
              </span>
              <span className="text-sm" style={{ color: "var(--muted-text)" }}>Pensando...</span>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="shrink-0 px-3 py-3 flex items-center gap-2"
        style={{ borderTop: "1px solid var(--card-border)", background: "var(--table-header-bg)" }}>
        <input
          ref={inputRef}
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Escribe tu pregunta..."
          disabled={loading}
          className="flex-1 text-sm px-3 py-2.5 rounded-xl focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all disabled:opacity-50"
          style={{ background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)" }}
        />
        <button
          onClick={sendMessage}
          disabled={!input.trim() || loading}
          className="w-9 h-9 rounded-xl bg-corporate-blue hover:bg-corporate-blueDark text-white flex items-center justify-center transition-all disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shrink-0"
        >
          <Send className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
