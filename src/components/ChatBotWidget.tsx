"use client";

import { useState, useRef, useEffect } from "react";
import { usePathname } from "next/navigation";
import { X, Send, Loader2, Bot } from "lucide-react";
import Image from "next/image";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/components/ThemeProvider";

interface Message {
  role: "user" | "assistant";
  content: string;
}

export default function ChatBotWidget() {
  const { user }                      = useAuth();
  const { isChatOpen, closeChat }     = useTheme();
  const pathname                      = usePathname();

  const [messages, setMessages] = useState<Message[]>([
    { role: "assistant", content: "¡Hola! Soy el asistente del CRM Pompeyo. ¿En qué puedo ayudarte hoy?" },
  ]);
  const [input,   setInput]   = useState("");
  const [loading, setLoading] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef       = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isChatOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
      setTimeout(() => inputRef.current?.focus(), 120);
    }
  }, [messages, isChatOpen]);

  const sendMessage = async () => {
    const text = input.trim();
    if (!text || loading) return;

    const newMessages: Message[] = [...messages, { role: "user", content: text }];
    setMessages(newMessages);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: text,
          userName:    user?.name,
          userRole:    user?.role,
          currentPage: pathname,
          history:     newMessages.slice(-10, -1),
        }),
      });
      const data = await res.json();
      setMessages([
        ...newMessages,
        { role: "assistant", content: res.ok ? data.reply : (data.error || "Ocurrió un error. Intenta de nuevo.") },
      ]);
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
    /* Backdrop */
    <div
      className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center sm:justify-end p-4 sm:p-6 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200"
      onClick={(e) => { if (e.target === e.currentTarget) closeChat(); }}
    >
      {/* Panel */}
      <div
        className="w-full sm:w-[420px] rounded-2xl shadow-2xl overflow-hidden flex flex-col animate-in slide-in-from-bottom-4 sm:zoom-in-95 duration-200"
        style={{
          height: "min(600px, calc(100dvh - 3rem))",
          background: "var(--dropdown-bg)",
          border: "1px solid var(--card-border)",
        }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 shrink-0" style={{ background: "#004de6", borderBottom: "1px solid rgba(255,255,255,0.1)" }}>
          <div className="flex items-center gap-2">
            <Image src="/favicon-blanco.png" alt="logo" width={22} height={22} className="object-contain" />
            <span className="text-sm font-semibold text-white">Asistente CRM</span>
            <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />
          </div>
          <button onClick={closeChat} className="p-1 rounded-lg text-white/70 hover:text-white hover:bg-white/10 transition-all cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mensajes */}
        <div className="flex-1 overflow-y-auto px-3 py-3 space-y-3 custom-scrollbar">
          {messages.map((msg, i) => (
            <div key={i} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
              {msg.role === "assistant" && (
                <div className="w-6 h-6 rounded-full bg-corporate-blue/20 flex items-center justify-center shrink-0 mr-1.5 mt-0.5">
                  <Bot className="w-3 h-3 text-corporate-blueLight" />
                </div>
              )}
              <div
                className={`max-w-[82%] rounded-xl px-3 py-2 text-xs leading-relaxed ${
                  msg.role === "user"
                    ? "bg-corporate-blue text-white rounded-br-sm"
                    : "rounded-bl-sm"
                }`}
                style={
                  msg.role === "assistant"
                    ? { background: "var(--card-bg)", color: "var(--card-text)", border: "1px solid var(--card-border)" }
                    : undefined
                }
              >
                {msg.content}
              </div>
            </div>
          ))}
          {loading && (
            <div className="flex justify-start">
              <div className="w-6 h-6 rounded-full bg-corporate-blue/20 flex items-center justify-center shrink-0 mr-1.5">
                <Bot className="w-3 h-3 text-corporate-blueLight" />
              </div>
              <div className="rounded-xl rounded-bl-sm px-3 py-2 flex items-center gap-1.5"
                style={{ background: "var(--card-bg)", border: "1px solid var(--card-border)" }}>
                <Loader2 className="w-3 h-3 animate-spin" style={{ color: "var(--muted-text)" }} />
                <span className="text-xs" style={{ color: "var(--muted-text)" }}>Escribiendo...</span>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input */}
        <div className="shrink-0 px-3 py-2 flex items-center gap-2"
          style={{ borderTop: "1px solid var(--card-border)", background: "var(--table-header-bg)" }}>
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Escribe tu pregunta..."
            disabled={loading}
            className="flex-1 text-xs px-3 py-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all disabled:opacity-50"
            style={{ background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)" }}
          />
          <button
            onClick={sendMessage}
            disabled={!input.trim() || loading}
            className="w-8 h-8 rounded-lg bg-corporate-blue hover:bg-corporate-blueDark text-white flex items-center justify-center transition-all disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shrink-0"
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
