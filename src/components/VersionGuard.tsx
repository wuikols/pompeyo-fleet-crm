"use client";

import { useEffect, useState } from "react";
import { RefreshCw, Info } from "lucide-react";

export function VersionGuard() {
  const [showUpdate, setShowUpdate] = useState(false);
  const [currentVersion, setCurrentVersion] = useState<string | null>(null);

  useEffect(() => {
    // Primera consulta al cargar la app para obtener la versión inicial
    const fetchInitialVersion = async () => {
      try {
        const res = await fetch(`/api/version?t=${Date.now()}`);
        const data = await res.json();
        setCurrentVersion(data.version);
      } catch (err) {
        console.error("Failed to fetch initial version", err);
      }
    };
    fetchInitialVersion();
  }, []);

  useEffect(() => {
    // No hacer polling si no tenemos versión inicial o si estamos en entorno de desarrollo local
    if (!currentVersion || currentVersion === "dev") return;

    const interval = setInterval(async () => {
      try {
        const res = await fetch(`/api/version?t=${Date.now()}`, { cache: 'no-store' });
        const data = await res.json();
        
        if (data.version && data.version !== "dev" && data.version !== currentVersion) {
          setShowUpdate(true);
        }
      } catch (err) {
        // Ignorar errores de red para no molestar al usuario si pierde conexión momentánea
      }
    }, 3 * 60 * 1000); // Polling cada 3 minutos

    return () => clearInterval(interval);
  }, [currentVersion]);

  if (!showUpdate) return null;

  return (
    <div className="fixed bottom-6 right-6 z-[9999] bg-corporate-blue text-white p-4 rounded-xl shadow-2xl flex items-center gap-4 animate-in slide-in-from-bottom-5 border border-blue-400/30">
      <div className="bg-blue-500/20 p-2 rounded-lg">
        <Info className="w-5 h-5 text-blue-100" />
      </div>
      <div>
        <h3 className="font-bold text-sm text-white">Nueva versión disponible</h3>
        <p className="text-xs text-white/90 mt-0.5">Por favor actualiza para ver los últimos cambios.</p>
      </div>
      <button 
        onClick={() => window.location.reload()}
        className="ml-2 bg-white text-corporate-blue px-4 py-2 rounded-lg text-sm font-semibold flex items-center gap-2 hover:bg-slate-100 transition-colors shadow-sm cursor-pointer shrink-0"
      >
        <RefreshCw className="w-4 h-4" />
        Actualizar
      </button>
    </div>
  );
}
