"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { usePathname } from "next/navigation";
import { X, Send, Loader2, Sparkles, GripVertical, GripHorizontal, Trash2, ChevronDown, Zap, Download } from "lucide-react";
import Image from "next/image";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/components/ThemeProvider";

interface Message {
  role: "user" | "assistant";
  content: string;
}

// Sugerencias rápidas
const CHIPS = [
  "📊 Informe de cotizaciones vigentes",
  "💳 Créditos F&I en evaluación",
  "📅 Mi agenda de hoy",
  "🏆 Resumen del pipeline",
  "🔍 Buscar un cliente",
];

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeRaw from "rehype-raw";

const WELCOME: Message = {
  role: "assistant",
  content: "Hola, soy AutonIA 👋\n\nTu asistente inteligente del CRM. Puedo generar informes, buscar clientes, revisar cotizaciones, créditos F&I, agenda, negocios y mucho más.\n\n¿En qué te ayudo hoy?",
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
    localStorage.setItem(storageKey(userId), JSON.stringify(msgs.slice(-60)));
} catch { /* ignorar */ }
}

function renderAssistantMessage(content: string) {
  const parts = content.split(/(\[\[EXCEL_DOWNLOAD::[^:]+::[^\]]+\]\]|\[[^\]]+\]\(data:[^;]+;base64,[^)]+\))/g);
  return (
    <div className="prose prose-sm max-w-none prose-p:leading-relaxed prose-pre:bg-slate-800 prose-pre:text-slate-100 prose-a:text-corporate-blue prose-a:font-bold prose-a:underline !text-[var(--foreground)] prose-p:text-[var(--foreground)] prose-headings:text-[var(--heading-text)] prose-strong:text-[var(--heading-text)]">
      {parts.map((part, index) => {
        if (!part) return null;
        
        let filename = "Reporte_AutonIA.xlsx";
        let base64 = "";

        if (part.startsWith("[[EXCEL_DOWNLOAD::")) {
          const match = part.match(/\[\[EXCEL_DOWNLOAD::(.*?)::(.*?)\]\]/);
          if (match) {
            filename = match[1] || filename;
            base64 = match[2];
          }
        } else if (part.startsWith("[") && part.includes("](data:") && part.includes(";base64,")) {
          const match = part.match(/\[(.*?)\]\(data:.*?;base64,(.*?)\)/);
          if (match) {
            base64 = match[2];
          }
        }

        if (base64) {
          const handleDownload = (e: React.MouseEvent) => {
            e.preventDefault();
            try {
              const binary = atob(base64);
              const array = new Uint8Array(binary.length);
              for (let i = 0; i < binary.length; i++) array[i] = binary.charCodeAt(i);
              const blob = new Blob([array], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
              const url = URL.createObjectURL(blob);
              const a = document.createElement("a");
              a.href = url;
              a.download = filename;
              document.body.appendChild(a);
              a.click();
              document.body.removeChild(a);
              setTimeout(() => { URL.revokeObjectURL(url); }, 5000);
            } catch (err) {
              console.error("Error al descargar Excel", err);
            }
          };

          return (
            <button
              key={index}
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-2 mt-3 mb-2 px-4 py-2.5 bg-corporate-blue text-white rounded-lg font-medium hover:bg-corporate-blueDark hover:text-white transition-colors shadow-sm cursor-pointer border-none"
            >
              <Download className="w-4 h-4 text-white" />
              Descargar {filename}
            </button>
          );
        }

        if (!part.trim()) return null;
        return (
          <ReactMarkdown 
            key={index} 
            remarkPlugins={[remarkGfm]}
            rehypePlugins={[rehypeRaw]}
            urlTransform={(value) => value}
            components={{
              a: ({ node, ...props }) => {
                const isData = props.href?.startsWith("data:");
                const handleAnchorClick = (e: React.MouseEvent) => {
                  if (isData) {
                    e.preventDefault();
                    try {
                      const base64Part = props.href!.split("base64,")[1];
                      if (!base64Part) return;
                      const binary = atob(base64Part);
                      const array = new Uint8Array(binary.length);
                      for (let i = 0; i < binary.length; i++) array[i] = binary.charCodeAt(i);
                      const blob = new Blob([array], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement("a");
                      a.href = url;
                      a.download = "Reporte.xlsx";
                      document.body.appendChild(a);
                      a.click();
                      document.body.removeChild(a);
                      setTimeout(() => { URL.revokeObjectURL(url); }, 5000);
                    } catch (err) {
                      console.error("Error fallback download", err);
                    }
                  }
                };

                if (isData) {
                  return (
                    <button
                      type="button"
                      onClick={handleAnchorClick}
                      className="inline-flex items-center gap-1 text-corporate-blue font-bold underline bg-transparent border-none cursor-pointer p-0"
                    >
                      {props.children}
                    </button>
                  );
                }

                return (
                  <a {...props} target="_blank" rel="noopener noreferrer">
                    {props.children}
                  </a>
                );
              }
            }}
          >
            {part}
          </ReactMarkdown>
        );
      })}
    </div>
  );
}

// Indicador de typing animado
function TypingDots() {
  return (
    <div className="flex items-center gap-1 py-1">
      {[0, 1, 2].map(n => (
        <span
          key={n}
          className="w-2 h-2 rounded-full bg-corporate-blue"
          style={{
            animation: `autonia-bounce 1.2s ease-in-out ${n * 0.2}s infinite`,
          }}
        />
      ))}
    </div>
  );
}

// ── Component ─────────────────────────────────────────────────────────────────
export default function ChatBotWidget() {
  const { user }                  = useAuth();
  const { isChatOpen, closeChat } = useTheme();
  const pathname                  = usePathname();

  const [messages, setMessages] = useState<Message[]>([WELCOME]);
  const [input,   setInput]     = useState("");
  const [loading, setLoading]   = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [showChips, setShowChips] = useState(true);

  // ── Posición (arrastre del header) ────────────────────────────────────────
  const [pos,      setPos]      = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const dragStart = useRef<{ mx: number; my: number; px: number; py: number } | null>(null);

  // ── Tamaño (arrastre del handle) ──────────────────────────────────────────
  const [size,     setSize]     = useState({ w: 420, h: 580 });
  const [resizing, setResizing] = useState(false);
  const resizeStart = useRef<{ mx: number; my: number; w: number; h: number } | null>(null);

  const panelRef       = useRef<HTMLDivElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef       = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (hydrated) return;
    const loaded = loadMessages(user?.id);
    setMessages(loaded);
    setShowChips(loaded.length <= 1);
    setHydrated(true);
  }, [user?.id, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    saveMessages(user?.id, messages);
  }, [messages, user?.id, hydrated]);

  const resetChat = useCallback(() => {
    setMessages([WELCOME]);
    setShowChips(true);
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

  // Resize handle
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
        w: Math.max(340, Math.min(800, resizeStart.current.w - dx)),
        h: Math.max(400, Math.min(920, resizeStart.current.h - dy)),
      });
    };
    const onUp = () => setResizing(false);
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup",  onUp);
    return () => { window.removeEventListener("mousemove", onMove); window.removeEventListener("mouseup", onUp); };
  }, [resizing]);

  // ── Send ──────────────────────────────────────────────────────────────────
  const sendMessage = async (text?: string) => {
    const msg = (text ?? input).trim();
    if (!msg || loading) return;

    setShowChips(false);
    const newMessages: Message[] = [...messages, { role: "user", content: msg }];
    setMessages(newMessages);
    setInput("");
    setLoading(true);

    try {
      const res  = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message:     msg,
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
    <>
      {/* Keyframe animations */}
      <style>{`
        @keyframes autonia-bounce {
          0%, 80%, 100% { transform: translateY(0); opacity: 0.4; }
          40% { transform: translateY(-6px); opacity: 1; }
        }
        @keyframes autonia-fade-up {
          from { opacity: 0; transform: translateY(8px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        @keyframes autonia-shimmer {
          0%   { background-position: -200% center; }
          100% { background-position:  200% center; }
        }
        .autonia-msg-in {
          animation: autonia-fade-up 0.22s ease-out both;
        }
        @media (prefers-reduced-motion: reduce) {
          .autonia-msg-in { animation: none; }
        }
        @media (max-width: 640px) {
          .autonia-panel {
            width: calc(100vw - 24px) !important;
            height: calc(100dvh - 96px) !important;
            right: 12px !important;
            left: 12px !important;
            bottom: 12px !important;
          }
        }
      `}</style>

      <div
        ref={panelRef}
        className="fixed z-[80] flex flex-col overflow-hidden autonia-panel"
        style={{
          width:        size.w,
          height:       size.h,
          bottom:       `${24 + pos.y}px`,
          right:        `${24 + pos.x}px`,
          background:   "var(--dropdown-bg)",
          border:       "1px solid var(--card-border)",
          borderRadius: "20px",
          boxShadow:    "0 24px 64px rgba(0,0,0,0.28), 0 0 0 1px rgba(255,255,255,0.04)",
          userSelect:   dragging || resizing ? "none" : undefined,
          animation:    "autonia-fade-up 0.25s cubic-bezier(0.16,1,0.3,1) both",
        }}
      >
        {/* Resize handle — esquina inferior-izquierda */}
        <div
          onMouseDown={onResizeDown}
          className="absolute bottom-0 left-0 w-8 h-8 z-20 flex items-center justify-center cursor-sw-resize opacity-70 hover:opacity-100 transition-opacity bg-white/10 rounded-tr-lg"
          title="Arrastrar para redimensionar"
        >
          <GripHorizontal className="w-4 h-4 rotate-45 text-white" />
        </div>

        {/* ── Header ── */}
        <div
          className="flex items-center justify-between px-4 py-3.5 shrink-0 cursor-grab active:cursor-grabbing"
          style={{
            background:   "linear-gradient(135deg, #004de6 0%, #0062ff 50%, #0044cc 100%)",
            borderBottom: "1px solid rgba(255,255,255,0.12)",
          }}
          onMouseDown={onDragDown}
        >
          <div className="flex items-center gap-2.5 pointer-events-none">
            <GripVertical className="w-3.5 h-3.5 text-white/30" />
            {/* Avatar IA */}
            <div className="relative">
              <div className="w-8 h-8 rounded-full bg-white/15 border border-white/20 flex items-center justify-center backdrop-blur-sm">
                <Image src="/favicon-blanco.png" alt="AutonIA" width={18} height={18} className="object-contain" />
              </div>
              <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-400 border-2 border-blue-600" />
            </div>
            <div>
              <p className="font-semibold text-sm leading-tight" style={{ color: "#ffffff" }}>AutonIA</p>
              <p className="text-[10px] leading-none" style={{ color: "rgba(255, 255, 255, 0.7)" }}>Asistente digital · En línea</p>
            </div>
          </div>
          <div className="flex items-center gap-1" onMouseDown={e => e.stopPropagation()}>
            <button
              onClick={resetChat}
              title="Nueva conversación"
              className="p-1.5 rounded-lg text-white/60 hover:text-white hover:bg-white/12 transition-all cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={closeChat}
              className="p-1.5 rounded-lg text-white/60 hover:text-white hover:bg-white/12 transition-all cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* ── Mensajes ── */}
        <div className="flex-1 overflow-y-auto px-3 py-4 space-y-3 custom-scrollbar">
          {messages.map((msg, i) => (
            <div
              key={i}
              className={`flex items-end gap-2 autonia-msg-in ${msg.role === "user" ? "justify-end" : "justify-start"}`}
              style={{ animationDelay: `${Math.min(i * 0.03, 0.15)}s` }}
            >
              {/* Avatar IA */}
              {msg.role === "assistant" && (
                <div className="w-6 h-6 rounded-full bg-corporate-blue/15 border border-corporate-blue/20 flex items-center justify-center shrink-0 mb-0.5">
                  <Sparkles className="w-3 h-3 text-corporate-blue" />
                </div>
              )}

              {/* Burbuja */}
              <div
                className={`max-w-[82%] px-3.5 py-2.5 text-sm leading-relaxed ${
                  msg.role === "user"
                    ? "rounded-2xl rounded-br-sm"
                    : "rounded-2xl rounded-bl-sm"
                }`}
                style={
                  msg.role === "user"
                    ? {
                        background: "linear-gradient(135deg, #004de6, #0062ff)",
                        boxShadow:  "0 2px 12px rgba(0,77,230,0.3)",
                        color:      "white"
                      }
                    : {
                        background: "var(--card-bg)",
                        border:     "1px solid var(--card-border)",
                        color:      "var(--foreground)",
                      }
                }
              >
                {msg.role === "assistant"
                  ? renderAssistantMessage(msg.content)
                  : <div className="whitespace-pre-wrap" style={{ color: "white" }}>{msg.content}</div>
                }
              </div>
            </div>
          ))}

          {/* Typing indicator */}
          {loading && (
            <div className="flex items-end gap-2 justify-start autonia-msg-in">
              <div className="w-6 h-6 rounded-full bg-corporate-blue/15 border border-corporate-blue/20 flex items-center justify-center shrink-0">
                <Sparkles className="w-3 h-3 text-corporate-blue" />
              </div>
              <div
                className="px-3.5 py-2.5 rounded-2xl rounded-bl-sm"
                style={{ background: "var(--card-bg)", border: "1px solid var(--card-border)" }}
              >
                <TypingDots />
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* ── Chips de sugerencias ── */}
        {showChips && !loading && (
          <div
            className="shrink-0 px-3 pb-2 flex flex-wrap gap-1.5 overflow-x-auto"
            style={{ borderTop: "1px solid var(--card-border)" }}
          >
            <p className="w-full text-[10px] font-semibold uppercase tracking-wider pt-2 pb-0.5" style={{ color: "var(--muted-text)" }}>
              Sugerencias rápidas
            </p>
            {CHIPS.map(chip => (
              <button
                key={chip}
                onClick={() => sendMessage(chip)}
                className="text-xs px-2.5 py-1 rounded-full transition-all cursor-pointer whitespace-nowrap"
                style={{
                  background:  "var(--table-row-hover)",
                  border:      "1px solid var(--card-border)",
                  color:       "var(--foreground)",
                }}
                onMouseEnter={e => {
                  (e.currentTarget as HTMLElement).style.background = "rgba(0,77,230,0.1)";
                  (e.currentTarget as HTMLElement).style.borderColor = "rgba(0,77,230,0.4)";
                  (e.currentTarget as HTMLElement).style.color = "#004de6";
                }}
                onMouseLeave={e => {
                  (e.currentTarget as HTMLElement).style.background = "var(--table-row-hover)";
                  (e.currentTarget as HTMLElement).style.borderColor = "var(--card-border)";
                  (e.currentTarget as HTMLElement).style.color = "var(--foreground)";
                }}
              >
                {chip}
              </button>
            ))}
          </div>
        )}

        {/* ── Input ── */}
        <div
          className="shrink-0 px-3 py-3 flex items-center gap-2"
          style={{
            borderTop:  "1px solid var(--card-border)",
            background: "var(--table-header-bg)",
          }}
        >
          <div className="flex-1 relative">
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Pregunta o pide un informe..."
              disabled={loading}
              className="w-full text-sm px-3.5 py-2.5 pr-10 rounded-xl focus:outline-none transition-all disabled:opacity-50"
              style={{
                background:  "var(--input-bg)",
                border:      "1px solid var(--input-border)",
                color:       "var(--input-text)",
              }}
              onFocus={e => {
                (e.currentTarget as HTMLElement).style.borderColor = "#004de6";
                (e.currentTarget as HTMLElement).style.boxShadow = "0 0 0 3px rgba(0,77,230,0.15)";
              }}
              onBlur={e => {
                (e.currentTarget as HTMLElement).style.borderColor = "var(--input-border)";
                (e.currentTarget as HTMLElement).style.boxShadow = "none";
              }}
            />
          </div>
          <button
            onClick={() => sendMessage()}
            disabled={!input.trim() || loading}
            className="w-9 h-9 rounded-xl text-white flex items-center justify-center transition-all disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shrink-0"
            style={{
              background:  input.trim() && !loading ? "linear-gradient(135deg, #004de6, #0062ff)" : "var(--card-border)",
              boxShadow:   input.trim() && !loading ? "0 4px 14px rgba(0,77,230,0.4)" : "none",
              transition:  "all 0.2s ease",
            }}
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          </button>
        </div>
      </div>
    </>
  );
}
