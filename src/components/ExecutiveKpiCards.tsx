"use client";

import { useEffect, useMemo, useState } from "react";
import { Users, UserCheck, Percent, CalendarCheck, FileText, Car } from "lucide-react";
import { useAuth } from "@/context/AuthContext";

// Tarjetas del Panel de Control Ejecutivo (mes en curso), reutilizables en otros módulos.
// Vendedor: solo su cartera. Jefatura/Admin: todo el equipo.

const MEETING_TYPES = new Set([
  "Reunión Terreno", "Reunión Sucursal", "Reunión OnLine",
  "Reunión", "Visita", "Reunión presencial", "Reunión Online", "Reunión Presencial",
  "Reunión en sucursal", "Reunión en terreno", "Reunión en piso", "Visita a terreno",
]);

export default function ExecutiveKpiCards() {
  const { user } = useAuth();
  const isAdminOrJefatura = user?.role === "Administrador" || user?.role === "Jefatura";

  const [clients,    setClients]    = useState<any[]>([]);
  const [activities, setActivities] = useState<any[]>([]);
  const [quotes,     setQuotes]     = useState<any[]>([]);

  useEffect(() => {
    if (!user) return;
    const clientsUrl = isAdminOrJefatura ? "/api/clients" : `/api/clients?ownerId=${user.id}`;
    Promise.all([
      fetch(clientsUrl).then(r => r.ok ? r.json() : []),
      fetch("/api/activities").then(r => r.ok ? r.json() : []),
      fetch("/api/quote-projects").then(r => r.ok ? r.json() : []),
    ]).then(([c, a, q]) => {
      setClients(Array.isArray(c) ? c : []);
      setActivities(Array.isArray(a) ? a : []);
      setQuotes(Array.isArray(q) ? q : []);
    }).catch(() => {});
  }, [user, isAdminOrJefatura]);

  const kpis = useMemo(() => {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    const end   = new Date(now.getFullYear(), now.getMonth() + 1, 1).getTime();
    const inBounds = (iso?: string) => {
      if (!iso) return false;
      const t = new Date(iso).getTime();
      return !isNaN(t) && t >= start && t < end;
    };

    const clientIdSet = new Set(clients.map(c => c.id));
    const restrict = !isAdminOrJefatura;
    const scopedActivities = restrict
      ? activities.filter(a => {
          const cid = a.client?.id || a.opportunity?.client?.id;
          return cid && clientIdSet.has(cid);
        })
      : activities;
    const scopedQuotes = restrict
      ? quotes.filter(q => q.client?.id && clientIdSet.has(q.client.id))
      : quotes;

    const nuevos = clients.filter(c => inBounds(c.createdAt)).length;

    const contactadosSet = new Set<string>();
    let reunionesAgendadas = 0;
    let reunionesRealizadas = 0;
    const nowMs = Date.now();
    scopedActivities.forEach(a => {
      const t = new Date(a.date).getTime();
      if (isNaN(t) || t < start || t >= end) return;
      const cid = a.client?.id || a.opportunity?.client?.id;
      if (cid) contactadosSet.add(cid);
      if (MEETING_TYPES.has(a.type)) {
        if (t > nowMs) reunionesAgendadas++;
        else reunionesRealizadas++;
      }
    });
    const contactados = contactadosSet.size;
    const contactabilidad = nuevos > 0 ? (contactados / nuevos) * 100 : 0;
    const cotizaciones = scopedQuotes.filter(q => inBounds(q.createdAt || q.dateISO)).length;
    const vehiculos = scopedQuotes
      .filter(q => q.status === "compra_real")
      .reduce((s, q) => s + (q.vehicleCount || 0), 0);

    return { nuevos, contactados, contactabilidad, reunionesAgendadas, reunionesRealizadas, cotizaciones, vehiculos };
  }, [clients, activities, quotes, isAdminOrJefatura]);

  const cards = [
    { title: "Nuevos Clientes Ingresados", value: String(kpis.nuevos), icon: Users, color: "text-corporate-blue", bg: "bg-corporate-blue/10" },
    { title: "Clientes Contactados", value: String(kpis.contactados), icon: UserCheck, color: "text-green-400", bg: "bg-green-400/10" },
    { title: "Contactabilidad", value: `${kpis.contactabilidad.toFixed(1)}%`, icon: Percent, color: "text-purple-400", bg: "bg-purple-400/10" },
    { title: "Reuniones", value: "", icon: CalendarCheck, color: "text-corporate-orange", bg: "bg-corporate-orange/10", split: true },
    { title: "Cotizaciones Generadas", value: String(kpis.cotizaciones), icon: FileText, color: "text-blue-400", bg: "bg-blue-400/10" },
    { title: "Vehículos en Facturación", value: `${kpis.vehiculos} ${kpis.vehiculos === 1 ? "Unidad" : "Unidades"}`, icon: Car, color: "text-green-400", bg: "bg-green-400/10" },
  ];

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
      {cards.map((kpi, index) => (
        <div key={index} className="rounded-xl p-4" style={{ background: "var(--card-bg)", border: "1px solid var(--card-border)" }}>
          <div className="flex items-center gap-2 mb-2">
            <div className={`p-2 rounded-lg ${kpi.bg}`}>
              <kpi.icon className={`w-4 h-4 ${kpi.color}`} />
            </div>
            <p className="text-xs font-medium uppercase tracking-wider" style={{ color: "var(--muted-text)" }}>{kpi.title}</p>
          </div>
          {kpi.split ? (
            <div className="flex items-baseline gap-2 flex-wrap">
              <span className="text-lg font-semibold" style={{ color: "var(--heading-text)" }}>{kpis.reunionesAgendadas}</span>
              <span className="text-[10px] font-medium text-corporate-orange uppercase">Agend.</span>
              <span className="text-lg font-semibold" style={{ color: "var(--heading-text)" }}>{kpis.reunionesRealizadas}</span>
              <span className="text-[10px] font-medium text-green-400 uppercase">Realiz.</span>
            </div>
          ) : (
            <p className="text-lg font-semibold truncate" style={{ color: "var(--heading-text)" }}>{kpi.value}</p>
          )}
        </div>
      ))}
    </div>
  );
}
