"use client";

import { Building2, Users, Briefcase, CarFront, Wrench, FileCheck2, ArrowRightLeft, Target } from "lucide-react";

export default function DiferenciasCrmPage() {
  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-700 pb-20 p-6 md:p-8">
      <div className="max-w-7xl mx-auto space-y-12">
        {/* Header Section */}
        <div className="text-center space-y-4">
          <h1 className="text-4xl md:text-5xl font-bold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-corporate-blue to-corporate-orange py-2">
            Evolución hacia CRM Flotas
          </h1>
          <p className="text-lg md:text-xl max-w-3xl mx-auto" style={{ color: "var(--muted-text)" }}>
            Comprende los factores diferenciadores entre el sistema transaccional tradicional y la nueva visión relacional 360° para cuentas corporativas.
          </p>
        </div>

        {/* Comparison Section */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 lg:gap-12 relative mt-12">
          {/* Connector Icon for desktop */}
          <div className="hidden md:flex absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-16 h-16 rounded-full items-center justify-center z-10 shadow-lg border transition-transform duration-500 hover:scale-110 hover:rotate-180" style={{ background: "var(--card-bg)", borderColor: "var(--card-border)" }}>
            <ArrowRightLeft className="w-8 h-8" style={{ color: "var(--color-corporate-blue)", opacity: 0.8 }} />
          </div>

          {/* CRM Retail Card */}
          <div className="relative group p-8 rounded-3xl border shadow-lg transition-all duration-300 hover:shadow-xl hover:-translate-y-1 overflow-hidden" style={{ background: "var(--card-bg)", borderColor: "var(--card-border)" }}>
            <div className="absolute top-0 right-0 p-32 rounded-full blur-3xl -mr-16 -mt-16 transition-transform group-hover:scale-110" style={{ background: "rgba(100, 116, 139, 0.05)" }}></div>
            <div className="relative z-10 space-y-6">
              <div className="flex items-center gap-4">
                <div className="p-4 rounded-2xl transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-3" style={{ background: "rgba(100, 116, 139, 0.1)" }}>
                  <Users className="w-8 h-8 text-slate-500" />
                </div>
                <div>
                  <h2 className="text-2xl font-bold">CRM Retail (Roma)</h2>
                  <p className="text-sm font-medium uppercase tracking-wider mt-1" style={{ color: "var(--muted-text)" }}>Enfoque Transaccional</p>
                </div>
              </div>

              <div className="space-y-5 pt-6 border-t" style={{ borderColor: "var(--card-border)" }}>
                <div className="flex items-start gap-4">
                  <Target className="w-6 h-6 text-slate-500 mt-0.5 shrink-0 transition-transform duration-300 group-hover:translate-x-1" />
                  <p style={{ color: "var(--muted-text)" }}>Trazabilidad enfocada principalmente en <strong>transacciones individuales</strong> y ventas de unidades al detalle.</p>
                </div>
                <div className="flex items-start gap-4">
                  <Briefcase className="w-6 h-6 text-slate-500 mt-0.5 shrink-0 transition-transform duration-300 group-hover:translate-x-1" />
                  <p style={{ color: "var(--muted-text)" }}>Gestión de oportunidades enfocada a <strong>corto plazo</strong> (desde la cotización hasta la entrega).</p>
                </div>
                <div className="flex items-start gap-4">
                  <FileCheck2 className="w-6 h-6 text-slate-500 mt-0.5 shrink-0 transition-transform duration-300 group-hover:translate-x-1" />
                  <p style={{ color: "var(--muted-text)" }}>Interacciones limitadas al <strong>ciclo de vida de un único negocio</strong> a la vez, sin historial relacional extenso.</p>
                </div>
              </div>
            </div>
          </div>

          {/* CRM Flotas Card */}
          <div className="relative group p-8 rounded-3xl border shadow-[0_8px_30px_rgba(0,77,230,0.12)] transition-all duration-300 hover:shadow-[0_12px_40px_rgba(0,77,230,0.25)] hover:-translate-y-1 overflow-hidden" style={{ background: "var(--card-bg)", borderColor: "rgba(0, 77, 230, 0.3)" }}>
            <div className="absolute top-0 right-0 p-32 rounded-full blur-3xl -mr-16 -mt-16 transition-transform duration-700 group-hover:scale-125 group-hover:translate-x-4" style={{ background: "rgba(0, 77, 230, 0.08)" }}></div>
            <div className="absolute bottom-0 left-0 p-32 rounded-full blur-3xl -ml-16 -mb-16 transition-transform duration-700 group-hover:scale-125 group-hover:-translate-x-4" style={{ background: "rgba(255, 92, 0, 0.08)" }}></div>
            
            <div className="relative z-10 space-y-6">
              <div className="flex items-center gap-4">
                <div className="p-4 rounded-2xl border transition-all duration-300 group-hover:scale-110 group-hover:rotate-3 shadow-lg" style={{ background: "linear-gradient(135deg, rgba(0,77,230,0.1), rgba(255,92,0,0.1))", borderColor: "rgba(0,77,230,0.2)" }}>
                  <Building2 className="w-8 h-8" style={{ color: "var(--color-corporate-blue)" }} />
                </div>
                <div>
                  <h2 className="text-2xl font-bold">CRM Flotas</h2>
                  <p className="text-sm font-bold uppercase tracking-wider mt-1" style={{ color: "var(--color-corporate-blue)" }}>Relacional 360° + Transaccional</p>
                </div>
              </div>

              <div className="space-y-5 pt-6 border-t" style={{ borderColor: "rgba(0,77,230,0.15)" }}>
                <div className="flex items-start gap-4 p-3 -ml-3 rounded-xl transition-colors duration-300 hover:bg-black/5 dark:hover:bg-white/5">
                  <Users className="w-6 h-6 mt-0.5 shrink-0 transition-transform duration-300 group-hover:translate-x-1" style={{ color: "var(--color-corporate-blue)" }} />
                  <p><span className="font-semibold text-foreground">Visión 360° del Cliente:</span> Administración integral del cliente, conociendo su historial completo, estructura organizacional y necesidades globales.</p>
                </div>
                <div className="flex items-start gap-4 p-3 -ml-3 rounded-xl transition-colors duration-300 hover:bg-black/5 dark:hover:bg-white/5">
                  <Wrench className="w-6 h-6 mt-0.5 shrink-0 transition-transform duration-300 group-hover:translate-x-1" style={{ color: "var(--color-corporate-orange)" }} />
                  <p><span className="font-semibold text-foreground">Múltiples Necesidades en Paralelo:</span> Gestión simultánea y cruzada de <span className="text-sm px-1.5 py-0.5 mx-0.5 bg-black/5 dark:bg-white/10 rounded-md whitespace-nowrap">Servicio Técnico</span>, <span className="text-sm px-1.5 py-0.5 mx-0.5 bg-black/5 dark:bg-white/10 rounded-md whitespace-nowrap">Repuestos</span>, <span className="text-sm px-1.5 py-0.5 mx-0.5 bg-black/5 dark:bg-white/10 rounded-md whitespace-nowrap">DyP</span> y <span className="text-sm px-1.5 py-0.5 mx-0.5 bg-black/5 dark:bg-white/10 rounded-md whitespace-nowrap">F&I</span>.</p>
                </div>
                <div className="flex items-start gap-4 p-3 -ml-3 rounded-xl transition-colors duration-300 hover:bg-black/5 dark:hover:bg-white/5">
                  <CarFront className="w-6 h-6 mt-0.5 shrink-0 transition-transform duration-300 group-hover:translate-x-1" style={{ color: "var(--color-corporate-blue)" }} />
                  <p><span className="font-semibold text-foreground">Proyectos a Largo Plazo:</span> Seguimiento de reuniones, asesorías corporativas y embudos de venta complejos junto con proyectos transaccionales de flota en carpeta.</p>
                </div>
              </div>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
