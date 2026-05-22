"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { formatRut, validateRut } from "@/lib/rut";
import { formatChileanPhone } from "@/lib/phone";
import { validateEmail } from "@/lib/utils/formatters";
import { CHILE_REGIONES } from "@/lib/chile-geo";
import { INDUSTRIES } from "@/lib/industries";
import { DragDropContext, Droppable, Draggable, DropResult } from "@hello-pangea/dnd";
import {
  KanbanSquare, Activity, Calendar, User, XCircle, Plus, X,
  TrendingUp, CheckCircle2, Zap, RefreshCw, AlertCircle, Loader2,
  Building2, ChevronLeft, Car,
} from "lucide-react";

interface ClientContact {
  id: string;
  name: string;
  role: string | null;
  email: string;
  phone: string | null;
}

interface ClientOption {
  id: string;
  name: string;
  rut: string | null;
  industry: string;
  contacts: ClientContact[];
}

interface OpportunityItem {
  id: string;
  company: string;
  rut: string;
  vehicles: number;
  description: string;
  amount: number;
  probability: number;
  date: string;
  contact: string;
  assignee: string;
}

interface Column {
  id: string;
  title: string;
  subtitle: string;
  color: string;
  triggerLabel: string;
  defaultProb: number;
  items: OpportunityItem[];
}

const STAGE_META: Record<string, Omit<Column, "id" | "items">> = {
  PROSPECTO: {
    title: "Generación de Oportunidad",
    subtitle: "Cliente activo identificado",
    color: "bg-slate-400",
    triggerLabel: "Auto: cliente activo sin gestión abierta",
    defaultProb: 10,
  },
  REUNION_REALIZADA: {
    title: "Contacto y Calificación",
    subtitle: "Reunión o llamada registrada",
    color: "bg-blue-500",
    triggerLabel: "Auto: reunión / llamada en historial",
    defaultProb: 30,
  },
  COTIZACION_ENVIADA: {
    title: "En Cotización",
    subtitle: "Primera cotización activa generada",
    color: "bg-orange-500",
    triggerLabel: "Auto: primera cotización creada",
    defaultProb: 50,
  },
  NEGOCIACION: {
    title: "Negociación",
    subtitle: "Propuesta en revisión del cliente",
    color: "bg-amber-400",
    triggerLabel: "Auto: cotización en negociación / minuta generada",
    defaultProb: 70,
  },
  ORDEN_COMPRA: {
    title: "Orden de Compra",
    subtitle: "Negocio cerrado exitosamente",
    color: "bg-emerald-500",
    triggerLabel: "Auto: cotización aprobada",
    defaultProb: 100,
  },
};

const VISIBLE_STAGES = [
  "PROSPECTO",
  "REUNION_REALIZADA",
  "COTIZACION_ENVIADA",
  "NEGOCIACION",
  "ORDEN_COMPRA",
];

function makeEmptyColumns(): Record<string, Column> {
  const cols: Record<string, Column> = {};
  for (const [id, meta] of Object.entries(STAGE_META)) {
    cols[id] = { id, ...meta, items: [] };
  }
  cols["FRACASADO"] = {
    id: "FRACASADO",
    title: "Fracasado",
    subtitle: "",
    color: "bg-red-500",
    triggerLabel: "",
    defaultProb: 0,
    items: [],
  };
  return cols;
}

const emptyForm = {
  company: "",
  description: "",
  activityType: "Llamada",
  date: "",
  contact: "",
  assignee: "",
  // Nueva empresa — datos básicos
  newRut: "",
  newIndustry: "Sin especificar",
  newSize: "Sin especificar",
  newFleetSize: "Sin especificar",
  newVehicles: "",
  newRegion: "",
  newProvince: "",
  newAddress: "",
  newComuna: "",
  newRenewalValue: "",
  newRenewalUnit: "meses" as "meses" | "años",
  // Contacto (tanto para empresa nueva como para agregar a empresa existente)
  newContactName: "",
  newContactRole: "",
  newContactEmail: "",
  newContactPhone: "",
};

const ACTIVITY_TYPES = ["Llamada", "Reunión", "Cita en Piso", "WhatsApp", "Correo", "Nota"];

export default function NegociosPage() {
  const [columns, setColumns] = useState<Record<string, Column>>(makeEmptyColumns());
  const [isBrowser, setIsBrowser] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [formError, setFormError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [clients, setClients] = useState<ClientOption[]>([]);
  const [executors, setExecutors] = useState<{ id: string; name: string }[]>([]);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  // Modal estado de flujo
  const [selectedClient, setSelectedClient] = useState<ClientOption | null>(null);
  const [showDropdown, setShowDropdown] = useState(false);
  const [isNewCompany, setIsNewCompany] = useState(false);
  const [showNewContact, setShowNewContact] = useState(false);
  const [rutError, setRutError] = useState("");
  const [emailError, setEmailError] = useState("");

  const router = useRouter();
  const { user: authUser } = useAuth();

  const fetchOpportunities = useCallback(async (silent = false) => {
    if (!silent) setIsRefreshing(true);
    try {
      const res = await fetch("/api/opportunities");
      if (res.ok) {
        const data = await res.json();
        const newCols = makeEmptyColumns();
        data.forEach((opp: any) => {
          const item: OpportunityItem = {
            id: opp.id,
            company: opp.client?.name || opp.companyName || opp.contact || "Sin empresa",
            rut: opp.client?.rut || "",
            vehicles: opp.client?.vehicles ?? 0,
            description: opp.description || "",
            amount: opp.amount,
            probability: opp.probability,
            date: opp.date,
            contact: opp.contact || "",
            assignee: opp.assignee?.name || "",
          };
          if (newCols[opp.stage]) {
            newCols[opp.stage].items.push(item);
          } else {
            newCols["PROSPECTO"].items.push(item);
          }
        });
        setColumns(newCols);
        setLastUpdated(new Date());
      }
    } catch (err) {
      console.error("Error al cargar oportunidades:", err);
    } finally {
      if (!silent) setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    setIsBrowser(true);
    fetchOpportunities();
    fetch("/api/users")
      .then((r) => r.ok ? r.json() : [])
      .then((data) => setExecutors(data))
      .catch(() => {});
    fetch("/api/clients")
      .then((r) => r.ok ? r.json() : [])
      .then((data: any[]) => setClients(data.map((c) => ({
        id: c.id,
        name: c.name,
        rut: c.rut || null,
        industry: c.industry,
        contacts: (c.contacts || []).map((ct: any) => ({
          id: ct.id,
          name: ct.name,
          role: ct.role || null,
          email: ct.email,
          phone: ct.phone || null,
        })),
      }))))
      .catch(() => {});
    const interval = setInterval(() => fetchOpportunities(true), 30000);
    return () => clearInterval(interval);
  }, [fetchOpportunities]);

  const closeModal = useCallback(() => {
    setShowModal(false);
    setFormError("");
    setRutError("");
    setEmailError("");
    setSelectedClient(null);
    setIsNewCompany(false);
    setShowDropdown(false);
    setShowNewContact(false);
    setForm(emptyForm);
  }, []);

  // Cerrar modal con Escape
  useEffect(() => {
    if (!showModal) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") closeModal(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [showModal, closeModal]);

  const selectClient = (client: ClientOption) => {
    setSelectedClient(client);
    setForm((f) => ({ ...f, company: client.name, contact: "" }));
    setShowDropdown(false);
    setIsNewCompany(false);
  };

  const filteredClients = form.company.trim()
    ? clients.filter((c) =>
        c.name.toLowerCase().includes(form.company.toLowerCase().trim())
      ).slice(0, 6)
    : [];

  const persistMove = async (
    opportunityId: string,
    stage: string,
    probability: number
  ) => {
    try {
      const res = await fetch("/api/opportunities/move", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ opportunityId, stage, probability }),
      });
      if (!res.ok) fetchOpportunities();
    } catch {
      fetchOpportunities();
    }
  };

  const onDragEnd = (result: DropResult) => {
    if (!result.destination) return;
    const { source, destination } = result;
    if (
      source.droppableId === destination.droppableId &&
      source.index === destination.index
    ) return;

    const srcCol = columns[source.droppableId];
    const dstCol = columns[destination.droppableId];
    const srcItems = [...srcCol.items];

    if (source.droppableId === destination.droppableId) {
      const [moved] = srcItems.splice(source.index, 1);
      srcItems.splice(destination.index, 0, moved);
      setColumns({ ...columns, [source.droppableId]: { ...srcCol, items: srcItems } });
      return;
    }

    const dstItems = [...dstCol.items];
    const [moved] = srcItems.splice(source.index, 1);
    const newProb =
      destination.droppableId === "FRACASADO" ? 0 :
      STAGE_META[destination.droppableId]?.defaultProb ?? moved.probability;
    const movedItem = { ...moved, probability: newProb };
    dstItems.splice(destination.index, 0, movedItem);

    setColumns({
      ...columns,
      [source.droppableId]: { ...srcCol, items: srcItems },
      [destination.droppableId]: { ...dstCol, items: dstItems },
    });

    persistMove(movedItem.id, destination.droppableId, newProb);
  };

  const handleFail = (colId: string, itemId: string) => {
    const srcCol = columns[colId];
    const failCol = columns["FRACASADO"];
    const item = srcCol.items.find((i) => i.id === itemId);
    if (!item) return;

    setColumns({
      ...columns,
      [colId]: { ...srcCol, items: srcCol.items.filter((i) => i.id !== itemId) },
      FRACASADO: { ...failCol, items: [...failCol.items, { ...item, probability: 0 }] },
    });

    persistMove(itemId, "FRACASADO", 0);
  };

  const handleAdd = async () => {
    setFormError("");
    setIsSubmitting(true);
    try {
      let resolvedClientId: string | null = selectedClient?.id ?? null;

      // Paso 1: Si es empresa nueva, crearla primero
      if (isNewCompany) {
        if (!form.company.trim()) {
          setFormError("El nombre de la empresa es obligatorio.");
          setIsSubmitting(false);
          return;
        }
        if (form.newRut.trim() && !validateRut(form.newRut)) {
          setFormError("El RUT ingresado no es válido. Verifica el dígito verificador.");
          setIsSubmitting(false);
          return;
        }
        if (form.newContactEmail.trim() && !validateEmail(form.newContactEmail)) {
          setFormError("El correo del contacto no es válido. Debe tener formato usuario@dominio.tld");
          setIsSubmitting(false);
          return;
        }
        const clientRes = await fetch("/api/clients", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: form.company.trim(),
            rut: form.newRut.trim() || undefined,
            industry: form.newIndustry,
            size: form.newSize,
            fleetSize: form.newFleetSize,
            vehicleCount: form.newVehicles ? parseInt(form.newVehicles, 10) : 0,
            region: form.newRegion || "",
            provincia: form.newProvince || "",
            comuna: form.newComuna || "",
            address: form.newAddress.trim() || undefined,
            fleetRenewalMonths: form.newRenewalValue
              ? (form.newRenewalUnit === "años" ? Number(form.newRenewalValue) * 12 : Number(form.newRenewalValue))
              : null,
            assigneeName: form.assignee || undefined,
            userId: authUser?.id,
            primaryContact: form.newContactName.trim() ? {
              name: form.newContactName.trim(),
              email: form.newContactEmail.trim() || "",
              phone: form.newContactPhone.trim() || undefined,
              role: form.newContactRole.trim() || undefined,
            } : undefined,
          }),
        });
        if (!clientRes.ok) {
          const err = await clientRes.json();
          setFormError(err.error || "Error al registrar la empresa");
          setIsSubmitting(false);
          return;
        }
        const newClient: any = await clientRes.json();
        resolvedClientId = newClient.id;
        // Persistir al creador como vendedor asignado de la empresa
        if (newClient?.id && authUser) {
          try {
            localStorage.setItem(`crm_creator_${newClient.id}`, JSON.stringify({
              name: authUser.name,
              email: authUser.email,
              phone: authUser.phone ?? "",
            }));
          } catch {}
        }
        // Actualizar lista local de clientes
        setClients((prev) => [...prev, {
          id: newClient.id,
          name: newClient.name,
          rut: newClient.rut || null,
          industry: newClient.industry,
          contacts: newClient.contacts || [],
        }]);
      }

      if (!resolvedClientId && !isNewCompany) {
        setFormError("Selecciona una empresa del listado o regístrala como nueva.");
        setIsSubmitting(false);
        return;
      }

      // Paso 2: Crear la oportunidad
      const formattedDate = new Date().toLocaleDateString("es-CL", {
        day: "2-digit", month: "short", year: "numeric",
      });

      const res = await fetch("/api/opportunities", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId: resolvedClientId || undefined,
          company: form.company.trim(),
          description: form.description.trim() || undefined,
          amount: 0,
          probability: 10,
          date: formattedDate,
          contact: (isNewCompany || showNewContact) && form.newContactName.trim()
            ? form.newContactName.trim()
            : form.contact || undefined,
          assignee: form.assignee || undefined,
          stage: "PROSPECTO",
        }),
      });

      if (res.ok) {
        const newOpp = await res.json();
        // Registrar actividad inicial
        await fetch("/api/activities", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            opportunityId: newOpp.id,
            type: form.activityType,
            description: form.description.trim() || `${form.activityType} — ${form.company.trim()}`,
            date: form.date || undefined,
            assigneeName: form.assignee || undefined,
          }),
        });
        // Si había empresa existente y el usuario registró un contacto nuevo, agregarlo
        if (!isNewCompany && selectedClient && showNewContact && form.newContactName.trim()) {
          const primary = selectedClient.contacts.find((c) => (c as any).isPrimary);
          const others = selectedClient.contacts.filter((c) => !(c as any).isPrimary);
          await fetch(`/api/clients/${selectedClient.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              primaryContact: primary
                ? { name: primary.name, email: primary.email, phone: primary.phone, role: primary.role }
                : undefined,
              additionalContacts: [
                ...others.map((c) => ({ name: c.name, email: c.email, phone: c.phone, role: c.role })),
                {
                  name: form.newContactName.trim(),
                  email: form.newContactEmail.trim() || "",
                  phone: form.newContactPhone.trim() || undefined,
                  role: form.newContactRole.trim() || undefined,
                },
              ],
            }),
          });
        }

        if (isNewCompany && resolvedClientId) {
          // Redirigir al perfil del cliente recién creado
          closeModal();
          router.push(`/clientes/${resolvedClientId}`);
        } else {
          await fetchOpportunities();
          closeModal();
        }
      } else {
        const err = await res.json();
        setFormError(err.error || "Error al crear la oportunidad");
      }
    } catch {
      setFormError("Error de conexión. Intenta nuevamente.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const fmt = (v: number) =>
    new Intl.NumberFormat("es-CL", {
      style: "currency",
      currency: "CLP",
      maximumFractionDigits: 0,
    }).format(v);

  // KPIs — calculados desde el estado en vivo
  const activeItems = VISIBLE_STAGES.filter((s) => s !== "ORDEN_COMPRA")
    .flatMap((s) => columns[s]?.items ?? []);
  const proyeccionCierre = activeItems.reduce((a, i) => a + i.amount, 0);
  const montoPonderado = activeItems.reduce(
    (a, i) => a + Math.round(i.amount * (i.probability / 100)),
    0
  );
  const activeCount = activeItems.length;
  const wonCount = columns["ORDEN_COMPRA"]?.items.length ?? 0;
  const lostCount = columns["FRACASADO"]?.items.length ?? 0;
  const tasaEfectividad =
    wonCount + lostCount > 0
      ? Math.round((wonCount / (wonCount + lostCount)) * 100)
      : 0;

  if (!isBrowser) return null;

  return (
    <div className="h-full flex flex-col space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-700">

      {/* ── Encabezado ── */}
      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
        <div>
          <h1
            className="text-3xl font-semibold tracking-tight flex items-center gap-3"
            style={{ color: "var(--heading-text)" }}
          >
            <KanbanSquare className="text-corporate-blue w-8 h-8 shrink-0" />
            Negocios
          </h1>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-sm" style={{ color: "var(--muted-text)" }}>
            <Zap className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            Motor reactivo — las etapas avanzan automáticamente por disparadores
            {lastUpdated && (
              <span className="text-xs opacity-50">
                · sincronizado {lastUpdated.toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" })}
              </span>
            )}
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => fetchOpportunities()}
            disabled={isRefreshing}
            title="Sincronizar ahora"
            className="p-2.5 rounded-lg transition-all"
            style={{ color: "var(--muted-text)", border: "1px solid var(--card-border)" }}
            onMouseEnter={(e) => { e.currentTarget.style.color = "var(--heading-text)"; }}
            onMouseLeave={(e) => { e.currentTarget.style.color = "var(--muted-text)"; }}
          >
            <RefreshCw className={`w-4 h-4 ${isRefreshing ? "animate-spin" : ""}`} />
          </button>
          <button
            onClick={() => setShowModal(true)}
            className="px-5 py-2.5 bg-corporate-blue hover:bg-corporate-blueDark text-white rounded-lg font-medium shadow-[0_0_15px_rgba(0,77,230,0.35)] transition-all flex items-center gap-2 text-sm"
          >
            <Plus className="w-4 h-4" />
            Nuevo Negocio
          </button>
        </div>
      </div>

      {/* ── KPIs ── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 shrink-0">
        {[
          {
            label: "Negocios Activos",
            value: activeCount,
            sub: "En proceso comercial",
            color: "text-white",
          },
          {
            label: "Proyección de Cierre",
            value: fmt(proyeccionCierre),
            sub: "Monto bruto en proceso",
            color: "text-corporate-blue",
          },
          {
            label: "Monto Probable (Ponderado)",
            value: fmt(montoPonderado),
            sub: "Ajustado por probabilidad",
            color: "text-corporate-orange",
          },
          {
            label: "Tasa de Efectividad",
            value: `${tasaEfectividad}%`,
            sub: `${wonCount} ganadas · ${lostCount} fracasadas`,
            color: "text-emerald-400",
          },
        ].map((k) => (
          <div
            key={k.label}
            className="rounded-xl p-4 transition-colors kanban-kpi"
            style={{ background: "var(--card-bg)", border: "1px solid var(--card-border)" }}
          >
            <p
              className="text-xs font-medium uppercase tracking-wider mb-1"
              style={{ color: "var(--muted-text)" }}
            >
              {k.label}
            </p>
            <p className={`text-lg font-semibold truncate ${k.color}`}>{k.value}</p>
            <p className="text-xs mt-0.5 opacity-60" style={{ color: "var(--muted-text)" }}>
              {k.sub}
            </p>
          </div>
        ))}
      </div>

      {/* ── Tablero Kanban ── */}
      <div className="flex-1 overflow-x-auto pb-4">
        <DragDropContext onDragEnd={onDragEnd}>
          <div className="flex gap-4 min-h-[540px] items-start">
            {VISIBLE_STAGES.map((colId) => {
              const col = columns[colId];
              if (!col) return null;
              const isWon = colId === "ORDEN_COMPRA";
              const colTotal = col.items.reduce((a, i) => a + i.amount, 0);

              return (
                <div
                  key={colId}
                  className="flex flex-col w-[278px] shrink-0 rounded-2xl border overflow-hidden"
                  style={{
                    background: "var(--card-bg)",
                    borderColor: isWon
                      ? "rgba(16,185,129,0.25)"
                      : "var(--card-border)",
                  }}
                >
                  {/* Cabecera de columna */}
                  <div
                    className="p-4 border-b kanban-column-header"
                    style={{
                      background: "var(--table-header-bg)",
                      borderColor: "var(--card-border)",
                    }}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <div className={`w-2.5 h-2.5 rounded-full shrink-0 ${col.color}`} />
                      <h3
                        className="font-semibold text-sm leading-tight flex-1 line-clamp-1"
                        style={{ color: "var(--heading-text)" }}
                      >
                        {col.title}
                      </h3>
                      <span
                        className="px-2 py-0.5 rounded-full text-xs font-semibold border shrink-0"
                        style={{
                          background: "var(--card-bg)",
                          color: "var(--muted-text)",
                          borderColor: "var(--card-border)",
                        }}
                      >
                        {col.items.length}
                      </span>
                    </div>
                    <p className="text-xs mb-2 opacity-60" style={{ color: "var(--muted-text)" }}>
                      {col.subtitle}
                    </p>
                    <p className={`text-sm font-semibold ${isWon ? "text-emerald-400" : "text-corporate-blue"}`}>
                      {fmt(colTotal)}
                    </p>
                    {col.triggerLabel && (
                      <div className="kanban-trigger-badge mt-2.5">
                        <Zap className="w-2.5 h-2.5 text-amber-400 shrink-0" />
                        <span>{col.triggerLabel}</span>
                      </div>
                    )}
                  </div>

                  {/* Zona droppable */}
                  <Droppable droppableId={colId}>
                    {(provided, snapshot) => (
                      <div
                        {...provided.droppableProps}
                        ref={provided.innerRef}
                        className={`flex-1 p-3 min-h-[200px] transition-colors rounded-b-2xl kanban-column-body ${
                          snapshot.isDraggingOver
                            ? isWon
                              ? "bg-emerald-500/5"
                              : "bg-corporate-blue/5"
                            : ""
                        }`}
                      >
                        {col.items.map((item, index) => (
                          <Draggable key={item.id} draggableId={item.id} index={index}>
                            {(prov, snap) => (
                              <div
                                ref={prov.innerRef}
                                {...prov.draggableProps}
                                {...prov.dragHandleProps}
                                className={`mb-3 p-4 rounded-xl border bg-dark-bg kanban-card transition-all ${
                                  snap.isDragging
                                    ? "shadow-[0_0_20px_rgba(0,77,230,0.3)] rotate-1 scale-105"
                                    : isWon
                                    ? "hover:border-emerald-500/40"
                                    : ""
                                }`}
                                style={{
                                  ...prov.draggableProps.style,
                                  borderColor: snap.isDragging
                                    ? "#004de6"
                                    : isWon
                                    ? "rgba(16,185,129,0.2)"
                                    : "var(--card-border)",
                                }}
                              >
                                {/* Nombre empresa */}
                                <div className="flex items-start justify-between mb-0.5">
                                  <h4
                                    className="font-semibold text-sm leading-snug line-clamp-2 flex-1 mr-2"
                                    style={{ color: "var(--heading-text)" }}
                                  >
                                    {item.company}
                                  </h4>
                                  {isWon && (
                                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                                  )}
                                </div>
                                {/* RUT */}
                                {item.rut && (
                                  <p className="text-[11px] font-mono mb-1.5" style={{ color: "var(--muted-text)" }}>
                                    {item.rut}
                                  </p>
                                )}
                                {item.description && (
                                  <p
                                    className="text-xs line-clamp-1 mb-2 italic"
                                    style={{ color: "var(--muted-text)" }}
                                  >
                                    {item.description}
                                  </p>
                                )}

                                {/* Vehículos */}
                                {item.vehicles > 0 && (
                                  <p className="text-xs mb-2 flex items-center gap-1.5" style={{ color: "var(--muted-text)" }}>
                                    <Car className="w-3 h-3 shrink-0" />
                                    <span><span className="font-semibold" style={{ color: "var(--heading-text)" }}>{item.vehicles}</span> vehículos</span>
                                  </p>
                                )}

                                {/* Monto — oculto si es 0 */}
                                {item.amount > 0 && (
                                  <p className="text-base font-semibold mb-2" style={{ color: "var(--heading-text)" }}>
                                    {fmt(item.amount)}
                                  </p>
                                )}

                                {/* Barra de probabilidad — solo columnas activas */}
                                {!isWon && (
                                  <div className="mb-3">
                                    <div
                                      className="flex justify-between text-xs mb-1"
                                      style={{ color: "var(--muted-text)" }}
                                    >
                                      <span>Probabilidad</span>
                                      <span
                                        className={`font-semibold ${
                                          item.probability >= 60
                                            ? "text-emerald-400"
                                            : item.probability >= 40
                                            ? "text-amber-400"
                                            : "text-slate-400"
                                        }`}
                                      >
                                        {item.probability}%
                                      </span>
                                    </div>
                                    <div
                                      className="h-1.5 rounded-full overflow-hidden"
                                      style={{ background: "var(--card-border)" }}
                                    >
                                      <div
                                        className={`h-full rounded-full transition-all duration-500 ${
                                          item.probability >= 60
                                            ? "bg-emerald-500"
                                            : item.probability >= 40
                                            ? "bg-amber-500"
                                            : "bg-slate-500"
                                        }`}
                                        style={{ width: `${item.probability}%` }}
                                      />
                                    </div>
                                  </div>
                                )}

                                {/* Metadatos */}
                                <div
                                  className="flex flex-col gap-1 pt-2 border-t text-xs"
                                  style={{ borderColor: "var(--card-border)", color: "var(--muted-text)" }}
                                >
                                  <label className="flex items-center gap-1.5">
                                    <Calendar className="w-3 h-3 shrink-0" />
                                    <span className="opacity-70">Cierre:</span>
                                    <input
                                      type="date"
                                      aria-label="Fecha probable de cierre"
                                      title="Fecha probable de cierre"
                                      defaultValue={item.date && /^\d{4}-\d{2}-\d{2}$/.test(item.date) ? item.date : ""}
                                      onBlur={async (e) => {
                                        const newDate = e.target.value;
                                        if (!newDate || newDate === item.date) return;
                                        try {
                                          await fetch(`/api/opportunities/${item.id}`, {
                                            method: "PATCH",
                                            headers: { "Content-Type": "application/json" },
                                            body: JSON.stringify({ date: newDate }),
                                          });
                                          fetchOpportunities(true);
                                        } catch { /* silent */ }
                                      }}
                                      className="bg-transparent border-0 outline-none text-xs flex-1 cursor-pointer hover:underline"
                                      style={{ color: "var(--muted-text)", colorScheme: "dark" }}
                                    />
                                  </label>
                                  {item.contact && (
                                    <span className="flex items-center gap-1.5">
                                      <User className="w-3 h-3 shrink-0" />
                                      {item.contact}
                                    </span>
                                  )}
                                  {item.assignee && (
                                    <span className="flex items-center gap-1.5">
                                      <TrendingUp className="w-3 h-3 shrink-0" />
                                      {item.assignee}
                                    </span>
                                  )}
                                </div>

                                {/* Botón Fracasar */}
                                {!isWon && (
                                  <button
                                    type="button"
                                    onClick={() => handleFail(colId, item.id)}
                                    className="mt-3 w-full py-1.5 rounded-lg text-xs font-medium flex items-center justify-center gap-1.5 transition-all btn-fail-pipeline"
                                  >
                                    <XCircle className="w-3.5 h-3.5" />
                                    Fracasar
                                  </button>
                                )}
                              </div>
                            )}
                          </Draggable>
                        ))}
                        {provided.placeholder}
                        {col.items.length === 0 && !snapshot.isDraggingOver && (
                          <div
                            className="flex items-center justify-center h-16 text-xs rounded-xl border border-dashed"
                            style={{ color: "var(--muted-text)", opacity: 0.4, borderColor: "var(--card-border)" }}
                          >
                            Sin oportunidades
                          </div>
                        )}
                      </div>
                    )}
                  </Droppable>
                </div>
              );
            })}
          </div>
        </DragDropContext>
      </div>

      {/* ── Modal Nueva Oportunidad ── */}
      {showModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div
            className={`rounded-2xl w-full shadow-2xl animate-in zoom-in-95 duration-200 flex flex-col ${isNewCompany ? "max-w-lg max-h-[90vh] overflow-hidden" : "max-w-md overflow-visible"}`}
            style={{ background: "var(--card-bg)", border: "1px solid var(--card-border)" }}
          >
            {/* Header */}
            <div className="flex items-center justify-between p-6 pb-4 shrink-0" style={{ borderBottom: "1px solid var(--card-border)" }}>
              <h3 className="text-xl font-semibold flex items-center gap-2" style={{ color: "var(--heading-text)" }}>
                {isNewCompany
                  ? <><Building2 className="w-5 h-5 text-corporate-blue" />Registrar Empresa y Oportunidad</>
                  : <><Plus className="w-5 h-5 text-corporate-blue" />Nueva Oportunidad</>
                }
              </h3>
              <button onClick={closeModal} className="transition-colors" style={{ color: "var(--muted-text)" }}
                onMouseEnter={(e) => { e.currentTarget.style.color = "var(--heading-text)"; }}
                onMouseLeave={(e) => { e.currentTarget.style.color = "var(--muted-text)"; }}>
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Cuerpo — scroll solo en modo nueva empresa para no cortar el dropdown */}
            <div className={`flex-1 p-6 space-y-4 ${isNewCompany ? "overflow-y-auto" : "overflow-visible"}`}>

              {/* ── Estado 1: Buscar empresa ── */}
              {!selectedClient && !isNewCompany && (
                <div>
                  <label className="text-xs font-medium uppercase tracking-wider mb-1.5 block" style={{ color: "var(--muted-text)" }}>
                    Empresa *
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      value={form.company}
                      onChange={(e) => { setForm({ ...form, company: e.target.value }); setShowDropdown(true); }}
                      onFocus={() => { if (form.company.trim()) setShowDropdown(true); }}
                      onBlur={() => setTimeout(() => setShowDropdown(false), 150)}
                      placeholder="Escribe para buscar o registrar empresa..."
                      autoFocus
                      className="w-full rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all"
                      style={{ background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)" }}
                    />
                    {showDropdown && form.company.trim() && (
                      <div className="absolute z-20 top-full left-0 right-0 mt-1 rounded-xl shadow-2xl overflow-hidden border"
                        style={{ background: "var(--dropdown-bg)", borderColor: "var(--card-border)" }}>
                        {filteredClients.map((client) => (
                          <button key={client.id} type="button" onMouseDown={() => selectClient(client)}
                            className="w-full text-left px-4 py-2.5 transition-colors flex items-center gap-3"
                            style={{ borderBottom: "1px solid var(--card-border)" }}
                            onMouseEnter={(e) => { e.currentTarget.style.background = "var(--table-row-hover)"; }}
                            onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}>
                            <div className="w-7 h-7 rounded-lg bg-corporate-blue/10 flex items-center justify-center shrink-0">
                              <Building2 className="w-3.5 h-3.5 text-corporate-blue" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium truncate" style={{ color: "var(--heading-text)" }}>{client.name}</p>
                              <p className="text-xs truncate" style={{ color: "var(--muted-text)" }}>
                                {client.industry}{client.rut ? ` · ${client.rut}` : ""}
                              </p>
                            </div>
                          </button>
                        ))}
                        <button type="button" onMouseDown={() => { setIsNewCompany(true); setShowDropdown(false); }}
                          className="w-full text-left px-4 py-2.5 transition-colors flex items-center gap-3"
                          onMouseEnter={(e) => { e.currentTarget.style.background = "var(--table-row-hover)"; }}
                          onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}>
                          <div className="w-7 h-7 rounded-lg bg-corporate-orange/10 flex items-center justify-center shrink-0">
                            <Plus className="w-3.5 h-3.5 text-corporate-orange" />
                          </div>
                          <div>
                            <p className="text-sm font-medium" style={{ color: "var(--heading-text)" }}>
                              Registrar «{form.company}» como nueva empresa
                            </p>
                            <p className="text-xs" style={{ color: "var(--muted-text)" }}>Completa nombre, rubro y contacto</p>
                          </div>
                        </button>
                      </div>
                    )}
                  </div>
                  {!form.company.trim() && (
                    <p className="text-xs mt-2" style={{ color: "var(--muted-text)", opacity: 0.6 }}>
                      Escribe para buscar entre los clientes registrados o crear un nuevo prospecto.
                    </p>
                  )}
                </div>
              )}

              {/* ── Estado 2: Cliente existente seleccionado ── */}
              {selectedClient && !isNewCompany && (
                <>
                  <div className="flex items-center gap-2 px-3 py-2 rounded-xl border bg-emerald-500/5 border-emerald-500/20">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-emerald-600 truncate">{selectedClient.name}</p>
                      {selectedClient.rut && <p className="text-xs" style={{ color: "var(--muted-text)" }}>{selectedClient.rut} · {selectedClient.industry}</p>}
                    </div>
                    <button type="button" onClick={() => { setSelectedClient(null); setForm({ ...form, company: selectedClient.name, contact: "" }); }}
                      className="shrink-0 opacity-50 hover:opacity-100 transition-opacity" style={{ color: "var(--muted-text)" }}>
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div>
                    <label className="text-xs font-medium uppercase tracking-wider mb-1.5 block" style={{ color: "var(--muted-text)" }}>Tipo de actividad *</label>
                    <select title="Tipo de actividad" value={form.activityType} onChange={(e) => setForm({ ...form, activityType: e.target.value })}
                      className="w-full rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all"
                      style={{ background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)" }}>
                      {ACTIVITY_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-medium uppercase tracking-wider mb-1.5 block" style={{ color: "var(--muted-text)" }}>Comentarios / Observaciones</label>
                    <input type="text" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })}
                      placeholder="Motivo del contacto, observaciones..."
                      className="w-full rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all"
                      style={{ background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)" }} />
                  </div>

                  {/* Contacto — con opción de registrar nuevo */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs font-medium uppercase tracking-wider" style={{ color: "var(--muted-text)" }}>Contacto</label>
                      {!showNewContact && (
                        <button type="button" onClick={() => setShowNewContact(true)}
                          className="flex items-center gap-1 text-xs font-medium text-corporate-blue hover:text-corporate-orange transition-colors">
                          <Plus className="w-3 h-3" /> Registrar nuevo
                        </button>
                      )}
                    </div>

                    {!showNewContact ? (
                      selectedClient.contacts.length > 0 ? (
                        <select title="Contacto" value={form.contact} onChange={(e) => setForm({ ...form, contact: e.target.value })}
                          className="w-full rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all"
                          style={{ background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)" }}>
                          <option value="">Sin asignar</option>
                          {selectedClient.contacts.map((c) => (
                            <option key={c.id} value={c.name}>{c.name}{c.role ? ` (${c.role})` : ""}</option>
                          ))}
                        </select>
                      ) : (
                        <input type="text" value={form.contact} onChange={(e) => setForm({ ...form, contact: e.target.value })}
                          placeholder="Nombre del contacto"
                          className="w-full rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all"
                          style={{ background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)" }} />
                      )
                    ) : (
                      <div className="space-y-3 p-3 rounded-xl border" style={{ borderColor: "var(--card-border)", background: "var(--badge-bg)" }}>
                        <button type="button" onClick={() => setShowNewContact(false)}
                          className="flex items-center gap-1.5 text-xs font-medium transition-colors"
                          style={{ color: "var(--muted-text)" }}
                          onMouseEnter={(e) => { e.currentTarget.style.color = "var(--heading-text)"; }}
                          onMouseLeave={(e) => { e.currentTarget.style.color = "var(--muted-text)"; }}>
                          <ChevronLeft className="w-3 h-3" /> Usar contacto existente
                        </button>
                        <div className="grid grid-cols-2 gap-3">
                          <input type="text" value={form.newContactName} onChange={(e) => setForm({ ...form, newContactName: e.target.value })}
                            placeholder="Nombre *"
                            className="rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all"
                            style={{ background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)" }} />
                          <input type="text" value={form.newContactRole} onChange={(e) => setForm({ ...form, newContactRole: e.target.value })}
                            placeholder="Cargo"
                            className="rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all"
                            style={{ background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)" }} />
                          <div>
                            <input type="email" value={form.newContactEmail}
                              onChange={(e) => { setEmailError(""); setForm({ ...form, newContactEmail: e.target.value }); }}
                              onBlur={() => { if (form.newContactEmail && !validateEmail(form.newContactEmail)) setEmailError("Correo inválido"); }}
                              placeholder="usuario@dominio.com"
                              className="w-full rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all"
                              style={{ background: "var(--input-bg)", border: `1px solid ${emailError ? "#f87171" : "var(--input-border)"}`, color: "var(--input-text)" }} />
                            {emailError && <p className="text-xs mt-1 text-red-400">{emailError}</p>}
                          </div>
                          <input type="text" value={form.newContactPhone} onChange={(e) => setForm({ ...form, newContactPhone: formatChileanPhone(e.target.value) })}
                            placeholder="+56 9 xxxx xxxx"
                            className="rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all"
                            style={{ background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)" }} />
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs font-medium uppercase tracking-wider mb-1.5 block" style={{ color: "var(--muted-text)" }}>Fecha actividad</label>
                      <input type="date" title="Fecha actividad" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })}
                        className="w-full rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all"
                        style={{ background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)" }} />
                    </div>
                    <div>
                      <label className="text-xs font-medium uppercase tracking-wider mb-1.5 block" style={{ color: "var(--muted-text)" }}>Asignado a</label>
                      <select title="Asignado a" value={form.assignee} onChange={(e) => setForm({ ...form, assignee: e.target.value })}
                        className="w-full rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all"
                        style={{ background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)" }}>
                        <option value="">Seleccionar ejecutivo</option>
                        {executors.map((exec) => <option key={exec.id} value={exec.name}>{exec.name}</option>)}
                      </select>
                    </div>
                  </div>
                </>
              )}

              {/* ── Estado 3: Nueva empresa ── */}
              {isNewCompany && (
                <>
                  <button type="button" onClick={() => { setIsNewCompany(false); setShowDropdown(false); }}
                    className="flex items-center gap-1.5 text-xs font-medium transition-colors"
                    style={{ color: "var(--muted-text)" }}
                    onMouseEnter={(e) => { e.currentTarget.style.color = "var(--heading-text)"; }}
                    onMouseLeave={(e) => { e.currentTarget.style.color = "var(--muted-text)"; }}>
                    <ChevronLeft className="w-3.5 h-3.5" /> Buscar otra empresa
                  </button>

                  <div className="flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-corporate-blue shrink-0" />
                    <span className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--heading-text)" }}>Datos de la empresa</span>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs font-medium uppercase tracking-wider mb-1.5 block" style={{ color: "var(--muted-text)" }}>Razón Social *</label>
                      <input type="text" value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} placeholder="ACME SpA"
                        className="w-full rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all"
                        style={{ background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)" }} />
                    </div>
                    <div>
                      <label className="text-xs font-medium uppercase tracking-wider mb-1.5 block" style={{ color: "var(--muted-text)" }}>RUT</label>
                      <input
                        type="text"
                        value={form.newRut}
                        onChange={(e) => { setRutError(""); setForm({ ...form, newRut: formatRut(e.target.value) }); }}
                        onBlur={() => { if (form.newRut && !validateRut(form.newRut)) setRutError("RUT inválido"); }}
                        placeholder="76.xxx.xxx-x"
                        className="w-full rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all"
                        style={{ background: "var(--input-bg)", border: `1px solid ${rutError ? "#f87171" : "var(--input-border)"}`, color: "var(--input-text)" }}
                      />
                      {rutError && <p className="text-xs mt-1 text-red-400">{rutError}</p>}
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-medium uppercase tracking-wider mb-1.5 block" style={{ color: "var(--muted-text)" }}>Rubro</label>
                    <select value={form.newIndustry} onChange={(e) => setForm({ ...form, newIndustry: e.target.value })}
                      className="w-full rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all"
                      style={{ background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)" }}>
                      {INDUSTRIES.map((ind) => <option key={ind} value={ind}>{ind}</option>)}
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-medium uppercase tracking-wider mb-1.5 block" style={{ color: "var(--muted-text)" }}>Vehículos actuales</label>
                    <input type="number" value={form.newVehicles} onChange={(e) => {
                      const v = parseInt(e.target.value, 10) || 0;
                      const fs = v >= 99 ? "Tramo 3 — Grandes Cuentas (99+)" : v >= 6 ? "Tramo 2 (6–98)" : v >= 1 ? "Tramo 1 (1–5)" : "Sin especificar";
                      const sz = v >= 99 ? "Gran Empresa" : v >= 6 ? "Mediana" : v >= 1 ? "Pequeña" : "Sin especificar";
                      setForm({ ...form, newVehicles: e.target.value, newFleetSize: fs, newSize: sz });
                    }} placeholder="0" min="0"
                      className="w-full rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all"
                      style={{ background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)" }} />
                    <p className="text-xs mt-1 opacity-60" style={{ color: "var(--muted-text)" }}>
                      El tamaño de empresa y el tramo de flota se calculan automáticamente.
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs font-medium uppercase tracking-wider mb-1.5 block" style={{ color: "var(--muted-text)" }}>Tamaño empresa</label>
                      <select title="Tamaño empresa" value={form.newSize} onChange={(e) => setForm({ ...form, newSize: e.target.value })}
                        className="w-full rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all"
                        style={{ background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)" }}>
                        {["Sin especificar", "Pequeña", "Mediana", "Gran Empresa"].map((s) => <option key={s} value={s}>{s}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="text-xs font-medium uppercase tracking-wider mb-1.5 block" style={{ color: "var(--muted-text)" }}>Tramo de flota</label>
                      <select title="Tramo de flota" value={form.newFleetSize} onChange={(e) => setForm({ ...form, newFleetSize: e.target.value })}
                        className="w-full rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all"
                        style={{ background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)" }}>
                        {["Sin especificar", "Tramo 1 (1–5)", "Tramo 2 (6–98)", "Tramo 3 — Grandes Cuentas (99+)"].map((s) => <option key={s} value={s}>{s}</option>)}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-medium uppercase tracking-wider mb-1.5 block" style={{ color: "var(--muted-text)" }}>Región</label>
                    <select
                      title="Región"
                      value={form.newRegion}
                      onChange={(e) => setForm({ ...form, newRegion: e.target.value, newProvince: "", newComuna: "" })}
                      className="w-full rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all"
                      style={{ background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)" }}
                    >
                      <option value="">Seleccionar región...</option>
                      {CHILE_REGIONES.map((r) => <option key={r.name} value={r.name}>{r.name}</option>)}
                    </select>
                  </div>

                  {(() => {
                    const reg = CHILE_REGIONES.find((r) => r.name === form.newRegion);
                    const provs = reg?.provincias ?? [];
                    const prov = provs.find((p) => p.name === form.newProvince);
                    const comunas = prov?.comunas ?? [];
                    return (
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="text-xs font-medium uppercase tracking-wider mb-1.5 block" style={{ color: "var(--muted-text)" }}>Provincia</label>
                          <select
                            title="Provincia"
                            value={form.newProvince}
                            disabled={!form.newRegion}
                            onChange={(e) => setForm({ ...form, newProvince: e.target.value, newComuna: "" })}
                            className="w-full rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all disabled:opacity-40"
                            style={{ background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)" }}
                          >
                            <option value="">Seleccionar provincia...</option>
                            {provs.map((p) => <option key={p.name} value={p.name}>{p.name}</option>)}
                          </select>
                        </div>
                        <div>
                          <label className="text-xs font-medium uppercase tracking-wider mb-1.5 block" style={{ color: "var(--muted-text)" }}>Comuna</label>
                          <select
                            title="Comuna"
                            value={form.newComuna}
                            disabled={!form.newProvince}
                            onChange={(e) => setForm({ ...form, newComuna: e.target.value })}
                            className="w-full rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all disabled:opacity-40"
                            style={{ background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)" }}
                          >
                            <option value="">Seleccionar comuna...</option>
                            {comunas.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
                          </select>
                        </div>
                      </div>
                    );
                  })()}

                  <div>
                    <label className="text-xs font-medium uppercase tracking-wider mb-1.5 block" style={{ color: "var(--muted-text)" }}>Dirección</label>
                    <input type="text" value={form.newAddress} onChange={(e) => setForm({ ...form, newAddress: e.target.value })} placeholder="Av. Principal 123"
                      className="w-full rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all"
                      style={{ background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)" }} />
                  </div>

                  <div>
                    <label className="text-xs font-medium uppercase tracking-wider mb-1.5 block" style={{ color: "var(--muted-text)" }}>Renovación de flota cada</label>
                    <div className="grid grid-cols-[1fr_140px] gap-3">
                      <input type="number" min="1" value={form.newRenewalValue} onChange={(e) => setForm({ ...form, newRenewalValue: e.target.value })} placeholder="Ej: 24"
                        className="w-full rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all"
                        style={{ background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)" }} />
                      <select title="Unidad" value={form.newRenewalUnit} onChange={(e) => setForm({ ...form, newRenewalUnit: e.target.value as "meses" | "años" })}
                        className="w-full rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all"
                        style={{ background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)" }}>
                        <option value="meses">Meses</option>
                        <option value="años">Años</option>
                      </select>
                    </div>
                    <p className="text-xs mt-1 opacity-60" style={{ color: "var(--muted-text)" }}>
                      La cuenta regresiva se calcula desde la última compra registrada.
                    </p>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <User className="w-4 h-4 text-corporate-blue shrink-0" />
                    <span className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--heading-text)" }}>Contacto principal</span>
                    <span className="text-xs opacity-50" style={{ color: "var(--muted-text)" }}>(opcional)</span>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs font-medium uppercase tracking-wider mb-1.5 block" style={{ color: "var(--muted-text)" }}>Nombre</label>
                      <input type="text" value={form.newContactName} onChange={(e) => setForm({ ...form, newContactName: e.target.value })} placeholder="Juan Pérez"
                        className="w-full rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all"
                        style={{ background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)" }} />
                    </div>
                    <div>
                      <label className="text-xs font-medium uppercase tracking-wider mb-1.5 block" style={{ color: "var(--muted-text)" }}>Cargo</label>
                      <input type="text" value={form.newContactRole} onChange={(e) => setForm({ ...form, newContactRole: e.target.value })} placeholder="Jefe de Flota"
                        className="w-full rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all"
                        style={{ background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)" }} />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs font-medium uppercase tracking-wider mb-1.5 block" style={{ color: "var(--muted-text)" }}>Email</label>
                      <input type="email" value={form.newContactEmail}
                        onChange={(e) => { setEmailError(""); setForm({ ...form, newContactEmail: e.target.value }); }}
                        onBlur={() => { if (form.newContactEmail && !validateEmail(form.newContactEmail)) setEmailError("Correo inválido"); }}
                        placeholder="usuario@dominio.com"
                        className="w-full rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all"
                        style={{ background: "var(--input-bg)", border: `1px solid ${emailError ? "#f87171" : "var(--input-border)"}`, color: "var(--input-text)" }} />
                      {emailError && <p className="text-xs mt-1 text-red-400">{emailError}</p>}
                    </div>
                    <div>
                      <label className="text-xs font-medium uppercase tracking-wider mb-1.5 block" style={{ color: "var(--muted-text)" }}>Teléfono</label>
                      <input type="text" value={form.newContactPhone} onChange={(e) => setForm({ ...form, newContactPhone: formatChileanPhone(e.target.value) })} placeholder="+56 9 xxxx xxxx"
                        className="w-full rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all"
                        style={{ background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)" }} />
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-2" style={{ borderTop: "1px solid var(--card-border)" }}>
                    <Activity className="w-4 h-4 text-corporate-orange shrink-0" />
                    <span className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--heading-text)" }}>Actividad inicial</span>
                  </div>

                  <div>
                    <label className="text-xs font-medium uppercase tracking-wider mb-1.5 block" style={{ color: "var(--muted-text)" }}>Tipo *</label>
                    <select title="Tipo de actividad" value={form.activityType} onChange={(e) => setForm({ ...form, activityType: e.target.value })}
                      className="w-full rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all"
                      style={{ background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)" }}>
                      {ACTIVITY_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-medium uppercase tracking-wider mb-1.5 block" style={{ color: "var(--muted-text)" }}>Comentarios / Observaciones</label>
                    <input type="text" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })}
                      placeholder="Motivo del contacto, observaciones..."
                      className="w-full rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all"
                      style={{ background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)" }} />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs font-medium uppercase tracking-wider mb-1.5 block" style={{ color: "var(--muted-text)" }}>Fecha actividad</label>
                      <input type="date" title="Fecha actividad" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })}
                        className="w-full rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all"
                        style={{ background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)" }} />
                    </div>
                    <div>
                      <label className="text-xs font-medium uppercase tracking-wider mb-1.5 block" style={{ color: "var(--muted-text)" }}>Asignado a</label>
                      <select title="Asignado a" value={form.assignee} onChange={(e) => setForm({ ...form, assignee: e.target.value })}
                        className="w-full rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all"
                        style={{ background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)" }}>
                        <option value="">Seleccionar ejecutivo</option>
                        {executors.map((exec) => <option key={exec.id} value={exec.name}>{exec.name}</option>)}
                      </select>
                    </div>
                  </div>

                  <p className="text-xs px-3 py-2 rounded-lg flex items-start gap-2" style={{ background: "var(--badge-bg)", color: "var(--muted-text)" }}>
                    <Building2 className="w-3.5 h-3.5 shrink-0 mt-0.5 text-corporate-blue" />
                    Al registrar, serás redirigido al perfil completo de la empresa para continuar con la cotización.
                  </p>
                </>
              )}
            </div>

            {/* Footer */}
            <div className="p-6 pt-4 shrink-0" style={{ borderTop: "1px solid var(--card-border)" }}>
              {formError && (
                <div className="mb-3 flex items-center gap-2 px-3 py-2 rounded-lg bg-red-500/10 text-red-400 text-xs">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  {formError}
                </div>
              )}
              <div className="flex justify-end gap-3">
                <button onClick={closeModal} className="px-4 py-2 text-sm transition-colors" style={{ color: "var(--muted-text)" }}>
                  Cancelar
                </button>
                <button
                  onClick={handleAdd}
                  disabled={(!selectedClient && !isNewCompany) || (isNewCompany && !form.company.trim()) || isSubmitting}
                  className="px-5 py-2.5 bg-corporate-blue hover:bg-corporate-blueDark text-white rounded-lg font-medium transition-all disabled:opacity-50 disabled:cursor-not-allowed text-sm flex items-center gap-2"
                >
                  {isSubmitting
                    ? <><Loader2 className="w-4 h-4 animate-spin" />Guardando...</>
                    : isNewCompany ? "Registrar y crear oportunidad" : "Agregar Oportunidad"
                  }
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}