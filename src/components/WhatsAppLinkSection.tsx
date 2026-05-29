"use client";

/**
 * WhatsAppLinkSection — vinculación de WhatsApp por QR, en la configuración de cada usuario.
 * La conexión es ÚNICA y COMPARTIDA: cualquier usuario puede vincular/desvincular y todos
 * ven el mismo estado. Funciona con whatsapp-web.js (sin proveedores externos).
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { MessageSquare, Loader2, Link2, Link2Off, CheckCircle, Smartphone, Info } from "lucide-react";
import { useAuth } from "@/context/AuthContext";

type Status = {
  status: "disconnected" | "qr" | "connected";
  qr: string | null;
  phoneNumber: string | null;
  linkedByName: string | null;
};

export default function WhatsAppLinkSection() {
  const { user } = useAuth();
  const [data, setData] = useState<Status | null>(null);
  const [busy, setBusy] = useState(false);
  const [polling, setPolling] = useState(false);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const refresh = useCallback(async () => {
    try {
      const r = await fetch("/api/whatsapp/status", { cache: "no-store" });
      if (r.ok) setData(await r.json());
    } catch { /* noop */ }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  // Mientras esté en estado "qr" polleamos para detectar la conexión.
  useEffect(() => {
    const active = data?.status === "qr";
    setPolling(active);
    if (active && !pollRef.current) {
      pollRef.current = setInterval(refresh, 3000);
    }
    if (!active && pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
    return () => { if (pollRef.current) { clearInterval(pollRef.current); pollRef.current = null; } };
  }, [data?.status, refresh]);

  const connect = async () => {
    setBusy(true);
    try {
      const r = await fetch("/api/whatsapp/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: user?.id, userName: user?.name }),
      });
      if (r.ok) setData(await r.json());
      setTimeout(refresh, 1500);
    } finally { setBusy(false); }
  };

  const disconnect = async () => {
    setBusy(true);
    try {
      const r = await fetch("/api/whatsapp/disconnect", { method: "POST" });
      if (r.ok) setData(await r.json());
    } finally { setBusy(false); }
  };

  const status = data?.status ?? "disconnected";

  return (
    <div className="bg-glass-gradient backdrop-blur-xl border border-dark-border rounded-2xl shadow-glass p-6">
      <h2 className="text-xl font-semibold text-white mb-2 pb-4 border-b border-dark-border flex items-center gap-3">
        <MessageSquare className="text-green-500 w-6 h-6" /> Conexión WhatsApp
      </h2>

      <div className="flex items-start gap-2 text-xs p-3 rounded-lg mb-5" style={{ background: "rgba(0,77,230,0.06)", border: "1px solid rgba(0,77,230,0.2)", color: "var(--muted-text)" }}>
        <Info className="w-4 h-4 shrink-0 text-corporate-blue mt-0.5" />
        <span>
          La conexión de WhatsApp es <strong>compartida para todo el sistema</strong>: una vez
          vinculada desde aquí, queda visible y disponible para todos los usuarios.
        </span>
      </div>

      {status === "connected" ? (
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 rounded-xl" style={{ background: "rgba(34,197,94,0.08)", border: "1px solid rgba(34,197,94,0.25)" }}>
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-full bg-green-500/20 flex items-center justify-center shrink-0">
              <CheckCircle className="w-6 h-6 text-green-400" />
            </div>
            <div>
              <p className="text-sm font-semibold text-green-300 flex items-center gap-2">
                <Smartphone className="w-4 h-4" /> Conectado{data?.phoneNumber ? ` · ${data.phoneNumber}` : ""}
              </p>
              {data?.linkedByName && (
                <p className="text-xs mt-0.5" style={{ color: "var(--muted-text)" }}>Vinculado por {data.linkedByName}</p>
              )}
            </div>
          </div>
          <button onClick={disconnect} disabled={busy}
            className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold text-white bg-red-600 hover:bg-red-700 transition-colors disabled:opacity-50 shrink-0">
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Link2Off className="w-4 h-4" />}
            Desvincular
          </button>
        </div>
      ) : status === "qr" && data?.qr ? (
        <div className="flex flex-col items-center text-center gap-4 py-2">
          <p className="text-sm" style={{ color: "var(--muted-text)" }}>
            Abre WhatsApp en tu teléfono → <strong>Dispositivos vinculados</strong> → <strong>Vincular un dispositivo</strong> y escanea:
          </p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={data.qr} alt="Código QR de WhatsApp" className="w-60 h-60 rounded-xl border border-dark-border bg-white p-2" />
          <p className="flex items-center gap-2 text-xs" style={{ color: "var(--muted-text)" }}>
            <Loader2 className="w-3.5 h-3.5 animate-spin" /> Esperando escaneo…
          </p>
          <button onClick={disconnect} disabled={busy} className="text-xs underline" style={{ color: "var(--muted-text)" }}>
            Cancelar
          </button>
        </div>
      ) : status === "qr" ? (
        <div className="flex flex-col items-center gap-3 py-8">
          <Loader2 className="w-8 h-8 animate-spin text-green-500" />
          <p className="text-sm" style={{ color: "var(--muted-text)" }}>Generando código QR…</p>
        </div>
      ) : (
        <div className="flex flex-col items-center text-center gap-4 py-6">
          <div className="w-14 h-14 rounded-2xl bg-green-500/10 border border-green-500/20 flex items-center justify-center">
            <MessageSquare className="w-7 h-7 text-green-400" />
          </div>
          <p className="text-sm max-w-sm" style={{ color: "var(--muted-text)" }}>
            No hay ninguna sesión de WhatsApp vinculada. Genera un código QR para conectar el número del CRM.
          </p>
          <button onClick={connect} disabled={busy}
            className="flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold text-white bg-green-600 hover:bg-green-700 transition-colors disabled:opacity-50">
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Link2 className="w-4 h-4" />}
            Vincular WhatsApp
          </button>
        </div>
      )}
    </div>
  );
}
