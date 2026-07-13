"use client";

import { useState, useEffect } from "react";
import { usePathname } from "next/navigation";
import { LayoutDashboard, KanbanSquare, TrendingUp, Sun, Moon, Cloud, CloudSun, CloudRain, CloudLightning, Snowflake, Car } from "lucide-react";
import NegociosTab from "@/components/NegociosTab";
import ProyeccionTab from "@/components/ProyeccionTab";
import DashboardGeneralPanel from "@/components/DashboardGeneralPanel";
import { useAuth } from "@/context/AuthContext";

export default function DashboardPage() {
  const pathname = usePathname();
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<"panel" | "negocios" | "proyeccion">("panel");
  const [animKey, setAnimKey] = useState(0);
  const [greetingInfo, setGreetingInfo] = useState({ greeting: "Hola", phrase: "Cargando tu motivación...", Icon: Sun, colorClass: "text-corporate-blue", glowClass: "", iconColorClass: "text-orange-500" });
  useEffect(() => {
    if (pathname !== "/") return; // Solo ejecutar si estamos en el dashboard
    
    setAnimKey(Date.now()); // Forzar reinicio de animación
    // 1. Establecemos saludo base según la hora
    const hour = new Date().getHours();
    let defaultIcon = Sun;
    
    const morningGreetings = ["Buenos días", "¡Hola! Feliz mañana", "¿Qué tal tu mañana?"];
    const afternoonGreetings = ["Buenas tardes", "¡Hola! Excelente tarde", "¿Qué tal tu tarde?"];
    const eveningGreetings = ["Buenas noches", "¡Hola! Excelente noche", "¿Terminando el día?"];
    
    let greetingList = morningGreetings;

    if (hour >= 12 && hour < 19) {
      greetingList = afternoonGreetings;
    } else if (hour >= 19 || hour < 5) {
      greetingList = eveningGreetings;
      defaultIcon = Moon;
    }

    const initialColorClass = hour >= 12 && hour < 19 ? "text-corporate-blue" : (hour >= 19 || hour < 5 ? "text-indigo-800 dark:text-indigo-400" : "text-amber-600");
    const initialGlowClass = hour >= 12 && hour < 19 ? "drop-shadow-[0_0_8px_rgba(0,77,230,0.2)]" : (hour >= 19 || hour < 5 ? "drop-shadow-[0_0_8px_rgba(55,48,163,0.3)]" : "drop-shadow-[0_0_8px_rgba(245,158,11,0.3)]");
    const initialIconColorClass = hour >= 19 || hour < 5 ? "text-slate-400" : "text-orange-500";
    const greeting = greetingList[Math.floor(Math.random() * greetingList.length)];
    
    setGreetingInfo({ greeting, phrase: "Hoy es un excelente día para cerrar negocios.", Icon: defaultIcon, colorClass: initialColorClass, glowClass: initialGlowClass, iconColorClass: initialIconColorClass });

    // 2. Intentamos obtener clima real
    if (typeof navigator !== "undefined" && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(async (position) => {
        try {
          const { latitude, longitude } = position.coords;
          const res = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current_weather=true`);
          if (!res.ok) return;
          const data = await res.json();
          const w = data.current_weather;
          
          let WeatherIcon = defaultIcon;
          let weatherPhrase = "Hoy es un excelente día para vender.";
          let newColorClass = initialColorClass;
          let newGlowClass = initialGlowClass;
          let newIconColorClass = initialIconColorClass;

          const isDay = w.is_day === 1;

          // Códigos WMO de Open-Meteo
          if (w.weathercode === 0) { // Despejado
            WeatherIcon = isDay ? Sun : Moon;
            weatherPhrase = isDay ? "Un día soleado y perfecto para cerrar negocios." : "Noche despejada, ideal para planificar tus próximas victorias.";
            if (isDay) {
               newColorClass = "text-amber-500";
               newGlowClass = "drop-shadow-[0_0_10px_rgba(245,158,11,0.5)]";
               newIconColorClass = "text-orange-500";
            }
          } else if (w.weathercode >= 1 && w.weathercode <= 3) { // Nublado
            WeatherIcon = isDay ? CloudSun : Cloud;
            weatherPhrase = "Las nubes no ocultarán tus grandes resultados de hoy.";
            newColorClass = "text-slate-500";
            newGlowClass = "drop-shadow-[0_0_8px_rgba(100,116,139,0.3)]";
            newIconColorClass = "text-gray-500";
          } else if (w.weathercode >= 51 && w.weathercode <= 67) { // Lluvia
            WeatherIcon = CloudRain;
            weatherPhrase = "¡Que la lluvia multiplique tus cierres de ventas hoy!";
            newColorClass = "text-sky-600";
            newGlowClass = "drop-shadow-[0_0_8px_rgba(2,132,199,0.4)]";
            newIconColorClass = "text-blue-400";
          } else if (w.weathercode >= 71 && w.weathercode <= 77) { // Nieve
            WeatherIcon = Snowflake;
            weatherPhrase = "Clima frío, ¡pero tus ventas estarán que arden!";
            newColorClass = "text-cyan-500";
            newGlowClass = "drop-shadow-[0_0_8px_rgba(6,182,212,0.4)]";
            newIconColorClass = "text-cyan-400";
          } else if (w.weathercode >= 95) { // Tormenta
            WeatherIcon = CloudLightning;
            weatherPhrase = "¡Sal con la fuerza de una tormenta a romper tus metas!";
            newColorClass = "text-purple-600";
            newGlowClass = "drop-shadow-[0_0_10px_rgba(147,51,234,0.5)]";
            newIconColorClass = "text-purple-500";
          }

          setGreetingInfo({ greeting, phrase: weatherPhrase, Icon: WeatherIcon, colorClass: newColorClass, glowClass: newGlowClass, iconColorClass: newIconColorClass });
        } catch (error) {
          console.error("No se pudo obtener el clima:", error);
        }
      }, () => {
        // Fallback silencioso si no dan permisos
      });
    }
  }, [pathname]);

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-700 pb-20">
      <style>{`
        @keyframes revealGreeting {
          0%, 18.3% { clip-path: inset(0 100% 0 0); opacity: 1; }
          88.3%, 100% { clip-path: inset(0 0 0 0); opacity: 1; }
        }
        @keyframes driveCar {
          0% { left: -2%; opacity: 0; transform: scaleX(1); }
          5% { left: -2%; opacity: 1; transform: scaleX(1); }
          16.7% { left: -2%; opacity: 1; transform: scaleX(1.1); }
          86.7% { left: 100%; opacity: 1; transform: scaleX(1.1); }
          95% { left: 110%; opacity: 0; transform: scaleX(1); }
          100% { left: 110%; opacity: 0; transform: scaleX(1); }
        }
        .animate-reveal-greeting {
          animation: revealGreeting 3s linear both;
          animation-delay: 0.1s;
        }
        .animate-drive-car {
          animation: driveCar 3s linear both;
          animation-delay: 0.1s;
        }
      `}</style>
      
      {/* ── Header Acoplado ─────────────────────────────────────────────── */}
      <div className="border-b bg-glass-gradient backdrop-blur-md sticky top-0 z-20" style={{ borderColor: "var(--card-border)" }}>
        <div className="px-2 sm:px-6 pt-3 flex flex-col gap-2">
          
          {/* Saludo y Motivación unificados en la misma animación */}
          <div key={animKey} className="relative inline-flex flex-col md:flex-row md:items-end gap-2 md:gap-4 mb-2 w-max max-w-full pr-10">
            
            {/* El auto que conduce por encima */}
            <div className="absolute top-0 left-0 w-full h-full pointer-events-none z-10">
              <Car className="absolute bottom-0 w-8 h-8 text-corporate-blue -ml-4 animate-drive-car opacity-0" />
            </div>
            
            <div className="flex flex-col md:flex-row md:items-end gap-2 md:gap-4 animate-reveal-greeting" style={{ clipPath: 'inset(0 100% 0 0)' }}>
              <h1 className={`text-xl md:text-2xl font-bold tracking-tight flex items-center gap-2 transition-all duration-1000 ${greetingInfo.colorClass} ${greetingInfo.glowClass}`}>
                {greetingInfo.greeting}, {user?.name?.split(" ")[0] || "Ejecutivo"}!
                <greetingInfo.Icon className={`w-6 h-6 shrink-0 transition-colors duration-1000 ${greetingInfo.iconColorClass}`} />
              </h1>
              <p className="text-2xl md:text-3xl bg-clip-text text-transparent bg-gradient-to-r from-[#004de6] to-[#ff5c00]" style={{ fontFamily: 'var(--font-caveat), cursive' }}>
                {greetingInfo.phrase}
              </p>
            </div>
          </div>

          {/* Tabs estilo Underline */}
          <div className="flex gap-6 mt-1">
            {([
              { key: "panel",      label: "Panel general", icon: LayoutDashboard },
              { key: "negocios",   label: "Negocios",      icon: KanbanSquare },
              { key: "proyeccion", label: "Proyección",    icon: TrendingUp },
            ] as const).map(tab => (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`flex items-center gap-2 pb-2 text-sm font-semibold transition-all relative ${
                  activeTab === tab.key
                    ? "text-corporate-blue"
                    : "hover:text-corporate-blue"
                }`}
                style={{ color: activeTab === tab.key ? "#004de6" : "var(--muted-text)" }}
              >
                <tab.icon className={`w-4 h-4 ${activeTab !== tab.key && "opacity-70"}`} />
                {tab.label}
                {activeTab === tab.key && (
                  <div className="absolute bottom-0 left-0 right-0 h-[3px] bg-corporate-blue rounded-t-full shadow-[0_-2px_10px_rgba(0,77,230,0.5)]" />
                )}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ── Contenido de las Pestañas ──────────────────────────────────── */}
      <div className="px-2 sm:px-6 mt-6">
        {activeTab === "negocios" && <NegociosTab />}
        {activeTab === "proyeccion" && <ProyeccionTab />}
        {activeTab === "panel" && <DashboardGeneralPanel />}
      </div>
    </div>
  );
}
