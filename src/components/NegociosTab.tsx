"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { formatRut, validateRut } from "@/lib/rut";
import { formatChileanPhone } from "@/lib/phone";
import { validateEmail } from "@/lib/utils/formatters";
import { CHILE_REGIONES } from "@/lib/chile-geo";
import SiiActivitySelector from "@/components/SiiActivitySelector";
import {
  Layers, Activity, Calendar, User, XCircle, Plus, X,
  TrendingUp, CheckCircle2, Zap, RefreshCw, AlertCircle, Loader2,
  Building2, ChevronLeft, Car, ChevronDown, ChevronRight,
  ArrowRight, Wallet, Search, Calculator, Trash2,
} from "lucide-react";
import CalculadoraTramitesModal from "@/components/CalculadoraTramitesModal";
import { NON_CONTACT_ACTIVITY_TYPES } from "@/lib/activity-types";

interface ClientContact { id: string; name: string; role: string | null; email: string; phone: string | null; }
interface ClientOption  { id: string; name: string; rut: string | null; industry: string; contacts: ClientContact[]; }
interface OpportunityItem {
  id: string; company: string; rut: string; vehicles: number;
  description: string; amount: number; probability: number;
  date: string; contact: string; assignee: string; assigneeId: string;
  purchaseDate?: string;
  // Fechas reales por hito, usadas para filtrar cada columna por SU evento correspondiente
  clientCreatedAt?: string;   // Client.createdAt → "Nuevos Clientes Ingresados"
  contactedAt?: string;       // Activity.date más reciente de contacto → "Clientes Contactados"
  stageChangedAt?: string;    // Opportunity.stageEnteredAt → "Perdidas" (NO usar updatedAt: cambia por cualquier edición ajena a la etapa)
  // Cotizaciones Generadas / Ventas / Facturado son registros históricos (1 fila por
  // Quote/QuoteProject real, un cliente puede tener varios). id ahí NO es un opportunityId,
  // así que las acciones (mover etapa/fracasar/eliminar/editar fecha) solo se habilitan
  // cuando currentStage === la columna que se está viendo (la tarjeta "viva" del negocio).
  opportunityId?: string;
  currentStage?: string;
  // Id real del QuoteProject detrás de una fila de Ventas/Facturado — permite corregir
  // manualmente su fecha real (stageCompraRealAt/stageFacturadoAt) cuando el hito se
  // registró en el CRM con retraso respecto a cuándo ocurrió de verdad.
  recordId?: string;
}
interface Column {
  id: string; title: string; subtitle: string; color: string;
  triggerLabel: string; defaultProb: number; items: OpportunityItem[];
}

const STAGE_META: Record<string, Omit<Column, "id" | "items">> = {
  PROSPECTO:          { title: "Nuevos Clientes Ingresados", subtitle: "Cliente activo identificado",                  color: "bg-slate-400",   triggerLabel: "Auto: cliente activo sin gestión abierta",             defaultProb: 10  },
  REUNION_REALIZADA:  { title: "Clientes Contactados",       subtitle: "Reunión o llamada registrada",                  color: "bg-blue-500",    triggerLabel: "Auto: reunión / llamada en historial",                 defaultProb: 30  },
  COTIZACION_ENVIADA: { title: "Cotizaciones Generadas",     subtitle: "Cotización activa generada",                    color: "bg-orange-500",  triggerLabel: "Auto: primera cotización creada",                      defaultProb: 50  },
  ORDEN_COMPRA:       { title: "Ventas",                     subtitle: "Negocio cerrado exitosamente",                  color: "bg-emerald-500", triggerLabel: "Auto: cotización en compra real",                            defaultProb: 100 },
  FACTURADO:          { title: "Facturado",                  subtitle: "Negocio facturado exitosamente",                color: "bg-purple-500",  triggerLabel: "Manual (Solo Jefatura/Admin)",                         defaultProb: 100 },
};

const VISIBLE_STAGES = ["PROSPECTO", "REUNION_REALIZADA", "COTIZACION_ENVIADA", "ORDEN_COMPRA", "FACTURADO"];

// Colores del dot de la barra lateral por stage
const STAGE_RING: Record<string, string> = {
  PROSPECTO:          "border-slate-400   bg-slate-400/10   hover:bg-slate-400/15",
  REUNION_REALIZADA:  "border-blue-500    bg-blue-500/10    hover:bg-blue-500/15",
  COTIZACION_ENVIADA: "border-orange-500  bg-orange-500/10  hover:bg-orange-500/15",
  ORDEN_COMPRA:       "border-emerald-500 bg-emerald-500/10 hover:bg-emerald-500/15",
  FACTURADO:          "border-purple-500  bg-purple-500/10  hover:bg-purple-500/15",
  FRACASADO:          "border-red-500     bg-red-500/10     hover:bg-red-500/15",
};
const STAGE_ACTIVE: Record<string, string> = {
  PROSPECTO:          "border-slate-400   bg-slate-400/20   text-slate-200",
  REUNION_REALIZADA:  "border-blue-500    bg-blue-500/20    text-blue-200",
  COTIZACION_ENVIADA: "border-orange-500  bg-orange-500/20  text-orange-200",
  ORDEN_COMPRA:       "border-emerald-500 bg-emerald-500/20 text-emerald-200",
  FACTURADO:          "border-purple-500  bg-purple-500/20  text-purple-200",
  FRACASADO:          "border-red-500     bg-red-500/20     text-red-200",
};
const DOT_COLOR: Record<string, string> = {
  PROSPECTO: "bg-slate-400", REUNION_REALIZADA: "bg-blue-500", COTIZACION_ENVIADA: "bg-orange-500",
  ORDEN_COMPRA: "bg-emerald-500", FACTURADO: "bg-purple-500", FRACASADO: "bg-red-500",
};

function makeEmptyColumns(): Record<string, Column> {
  const cols: Record<string, Column> = {};
  for (const [id, meta] of Object.entries(STAGE_META)) cols[id] = { id, ...meta, items: [] };
  cols["FRACASADO"] = { id: "FRACASADO", title: "Perdidas", subtitle: "", color: "bg-red-500", triggerLabel: "", defaultProb: 0, items: [] };
  return cols;
}

const emptyForm = {
  company: "", description: "", activityType: "Llamada", date: "", contact: "", assignee: "",
  newRut: "", newIndustry: "Sin especificar", newSize: "Sin especificar", newFleetSize: "Sin especificar",
  newVehicles: "", newRegion: "", newProvince: "", newAddress: "", newComuna: "", newRenewalValue: "", newRenewalUnit: "meses" as "meses" | "años",
  newContactName: "", newContactRole: "", newContactEmail: "", newContactPhone: "",
};
const ACTIVITY_TYPES = ["Llamada", "Reunión", "Cita en Sucursal", "WhatsApp", "Correo", "Nota", ...NON_CONTACT_ACTIVITY_TYPES];

// ── MoveStageDropdown ─────────────────────────────────────────────────────────
function MoveStageDropdown({ currentStage, onMove, isAdminOrJefatura }: { currentStage: string; onMove: (stage: string, prob: number) => void; isAdminOrJefatura: boolean }) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState({ top: 0, left: 0, width: 0, bottomUp: false });
  const buttonRef = useRef<HTMLButtonElement>(null);
  const ALL_STAGES = [...VISIBLE_STAGES, "FRACASADO"].filter(s => s !== "FACTURADO" || isAdminOrJefatura);

  useEffect(() => {
    if (!open) return;
    const updatePosition = () => {
      if (buttonRef.current) {
        const rect = buttonRef.current.getBoundingClientRect();
        const spaceBelow = window.innerHeight - rect.bottom;
        const h = 200; // aprox height of dropdown
        const bottomUp = spaceBelow < h && rect.top > h;
        setCoords({
          top: bottomUp ? rect.top - 4 : rect.bottom + 4,
          left: rect.right,
          width: rect.width,
          bottomUp
        });
      }
    };
    updatePosition();
    window.addEventListener('scroll', updatePosition, true);
    window.addEventListener('resize', updatePosition);
    return () => {
      window.removeEventListener('scroll', updatePosition, true);
      window.removeEventListener('resize', updatePosition);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onClick = () => setOpen(false);
    setTimeout(() => window.addEventListener('click', onClick), 0);
    return () => window.removeEventListener('click', onClick);
  }, [open]);

  return (
    <>
      <button
        ref={buttonRef}
        onClick={e => { 
          e.stopPropagation(); 
          if (!open && buttonRef.current) {
            const rect = buttonRef.current.getBoundingClientRect();
            const spaceBelow = window.innerHeight - rect.bottom;
            const h = 200;
            const bottomUp = spaceBelow < h && rect.top > h;
            setCoords({
              top: bottomUp ? rect.top - 4 : rect.bottom + 4,
              left: rect.right,
              width: rect.width,
              bottomUp
            });
          }
          setOpen(o => !o); 
        }}
        className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium transition-all"
        style={{ background: "var(--badge-bg)", border: "1px solid var(--card-border)", color: "var(--muted-text)" }}
      >
        <ArrowRight className="w-3 h-3" /> Mover etapa <ChevronDown className="w-3 h-3" />
      </button>
      {open && typeof document !== 'undefined' && createPortal(
        <div 
          onClick={e => e.stopPropagation()}
          className="fixed w-52 z-[99999] rounded-xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150"
          style={{ 
            background: "var(--dropdown-bg)", 
            border: "1px solid var(--card-border)",
            top: coords.bottomUp ? 'auto' : coords.top,
            bottom: coords.bottomUp ? window.innerHeight - coords.top + 8 : 'auto',
            left: coords.left - 208, // 52 rem = 208px
          }}>
          <div className="p-1">
            {ALL_STAGES.filter(s => s !== currentStage).map(s => {
              const meta = s === "FRACASADO" ? { title: "Perdidas", defaultProb: 0 } : STAGE_META[s];
              return (
                <button key={s} onClick={e => { e.stopPropagation(); onMove(s, meta.defaultProb); setOpen(false); }}
                  className="w-full text-left flex items-center gap-2 px-3 py-2 rounded-lg text-xs transition-all"
                  style={{ color: "var(--dropdown-text)" }}
                  onMouseEnter={e => { e.currentTarget.style.background = "var(--dropdown-hover-bg)"; }}
                  onMouseLeave={e => { e.currentTarget.style.background = "transparent"; }}>
                  <span className={`w-2 h-2 rounded-full shrink-0 ${DOT_COLOR[s] || "bg-slate-400"}`} />
                  {meta.title}
                </button>
              );
            })}
          </div>
        </div>,
        document.body
      )}
    </>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────
export default function NegociosTab() {
  const [columns,      setColumns]      = useState<Record<string, Column>>(makeEmptyColumns());
  const [showModal,    setShowModal]    = useState(false);
  const [form,         setForm]         = useState(emptyForm);
  const [formError,    setFormError]    = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [clients,      setClients]      = useState<ClientOption[]>([]);
  const [executors,    setExecutors]    = useState<{ id: string; name: string }[]>([]);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastUpdated,  setLastUpdated]  = useState<Date | null>(null);
  const [selectedStage, setSelectedStage] = useState<string>("PROSPECTO");

  // Modal state
  const [selectedClient, setSelectedClient] = useState<ClientOption | null>(null);
  const [showDropdown,   setShowDropdown]   = useState(false);
  const [isNewCompany,   setIsNewCompany]   = useState(false);
  const [showNewContact,  setShowNewContact]  = useState(false);
  const [rutError,        setRutError]        = useState("");
  const [emailError,      setEmailError]      = useState("");
  const [filterExecutive, setFilterExecutive] = useState<string>("");
  const [period,          setPeriod]          = useState<"dia" | "semana" | "mes" | "rango">("mes");
  const [selectedMonth,   setSelectedMonth]   = useState<string>(new Date().toISOString().slice(0, 7));
  const [rangeStart,      setRangeStart]      = useState<string>("");
  const [rangeEnd,        setRangeEnd]        = useState<string>("");
  const [searchOpps,      setSearchOpps]      = useState<string>("");
  const [currentPage,     setCurrentPage]     = useState(1);
  const [pageSize,        setPageSize]        = useState<number | "custom">(10);
  const [customPageSize,  setCustomPageSize]  = useState<string>("25");

  const [tramitesModalOpen, setTramitesModalOpen] = useState(false);

  const router    = useRouter();
  const { user: authUser } = useAuth();
  const { showToast } = useToast();
  const isAdminOrJefatura = authUser?.role === "Administrador" || authUser?.role === "Jefatura";

  const fetchOpportunities = useCallback(async (silent = false) => {
    if (!silent) setIsRefreshing(true);
    try {
      const res = await fetch("/api/opportunities");
      if (res.ok) {
        const data = await res.json();
        const newCols = makeEmptyColumns();
        const clientsSeen = new Map<string, any>();
        // Oportunidad VIVA (no-FRACASADO) de cada cliente — fuente de "Mover etapa" y de
        // los montos/descripción a mostrar en sus filas de registro histórico.
        const liveOppByClient = new Map<string, any>();

        data.forEach((opp: any) => {
          // FRACASADO sigue siendo 1 tarjeta por negocio (no por cliente): un mismo cliente
          // puede acumular varios negocios fracasados distintos a lo largo del tiempo.
          if (opp.stage === "FRACASADO") {
            newCols["FRACASADO"].items.push({
              id: opp.id, opportunityId: opp.id, currentStage: opp.stage,
              company: opp.client?.name || opp.companyName || opp.contact || "Sin empresa",
              rut: opp.client?.rut || "", vehicles: opp.client?.vehicles ?? 0,
              description: opp.description || "", amount: opp.amount, probability: opp.probability,
              date: opp.date, contact: opp.contact || "", assignee: opp.assignee?.name || "",
              assigneeId: opp.assigneeId || "",
              stageChangedAt: opp.stageEnteredAt || opp.updatedAt,
            });
          }
          if (opp.clientId && opp.client) {
            clientsSeen.set(opp.clientId, opp.client);
            if (opp.stage !== "FRACASADO") liveOppByClient.set(opp.clientId, opp);
          }
        });

        // ── Registros históricos: 1 fila por CLIENTE (Ingresados/Contactados) o por
        // Quote/QuoteProject real (Cotizaciones/Ventas/Facturado) — independiente de en qué
        // etapa esté el negocio HOY, para que un cliente que ya avanzó siga contando en los
        // hitos que efectivamente ocurrieron dentro del período consultado (antes, un cliente
        // que avanzaba de etapa "desaparecía" de las columnas anteriores).
        clientsSeen.forEach((client: any, clientId: string) => {
          const ownerId = client.ownerId || "";
          const ownerName = executors.find(e => e.id === ownerId)?.name || "";
          const live = liveOppByClient.get(clientId);

          let purchaseDateStr: string | undefined = undefined;
          let calculatedAmount = live?.amount ?? 0;
          let calculatedVehicles = client.vehicles ?? 0;
          if (client.quoteProjects?.length > 0) {
            const qp0 = client.quoteProjects[0];
            if (qp0.estimatedPurchaseYear && qp0.estimatedPurchaseMonth) {
              purchaseDateStr = `${qp0.estimatedPurchaseYear}-${String(qp0.estimatedPurchaseMonth).padStart(2, "0")}-01`;
            }
            if (qp0.quotes?.length > 0) {
              const activeQuote0 = qp0.quotes.find((q: any) => q.active) || qp0.quotes[0];
              calculatedAmount = activeQuote0.amount * 1.19;
              calculatedVehicles = activeQuote0.vehicleCount;
            }
          }

          // Contacto real más reciente contra el cliente — ya viene filtrado a tipos
          // efectivos y ordenado desc. desde el backend (client.activities).
          const contactActivity = (client.activities || [])[0];

          const baseItem = {
            opportunityId: live?.id, currentStage: live?.stage,
            company: client.name || "Sin empresa", rut: client.rut || "",
            vehicles: calculatedVehicles, description: live?.description || "",
            amount: calculatedAmount, probability: live?.probability ?? 10,
            contact: live?.contact || "", assignee: ownerName, assigneeId: ownerId,
            purchaseDate: purchaseDateStr,
          };

          // Nuevos Clientes Ingresados: 1 fila por cliente — Client.createdAt siempre existe.
          newCols["PROSPECTO"].items.push({
            ...baseItem, id: `${clientId}::ingresado`,
            date: client.createdAt ? String(client.createdAt).slice(0, 10) : "",
            clientCreatedAt: client.createdAt,
          });

          // Clientes Contactados: solo si hubo al menos un contacto efectivo real.
          if (contactActivity) {
            newCols["REUNION_REALIZADA"].items.push({
              ...baseItem, id: `${clientId}::contactado`,
              date: String(contactActivity.date).slice(0, 10),
              contactedAt: contactActivity.date,
            });
          }

          (client.quoteProjects || []).forEach((qp: any) => {
            // Cotizaciones Generadas: cada Quote real emitida (incluye recotizaciones)
            (qp.quotes || []).forEach((q: any) => {
              newCols["COTIZACION_ENVIADA"].items.push({
                ...baseItem, id: q.id, description: qp.name || "",
                vehicles: q.vehicleCount || 0, amount: (q.amount || 0) * 1.19, probability: 60,
                date: q.createdAt ? String(q.createdAt).slice(0, 10) : "",
              });
            });

            const activeQuote = (qp.quotes || []).find((q: any) => q.active) || qp.quotes?.[0];
            // Fallback a qp.updatedAt: nunca dejar la fecha vacía — un item sin fecha real
            // se excluye del filtro de período en vez de "pasar" en cualquier mes (ver filterItems).
            const saleDate = qp.stageCompraRealAt || qp.closedAt || qp.updatedAt;
            const facturadoDate = qp.stageFacturadoAt || qp.updatedAt;

            // Ventas: proyectos que llegaron a compra real (se cuenta aunque después se facture)
            if (qp.stage === "compra_real" || qp.stage === "facturado") {
              newCols["ORDEN_COMPRA"].items.push({
                ...baseItem, id: `${qp.id}::venta`, recordId: qp.id, description: qp.name || "",
                vehicles: activeQuote?.vehicleCount || 0, amount: (activeQuote?.amount || 0) * 1.19, probability: 100,
                date: saleDate ? String(saleDate).slice(0, 10) : "",
              });
            }

            // Facturado: proyectos que la jefatura marcó como facturados
            if (qp.stage === "facturado") {
              newCols["FACTURADO"].items.push({
                ...baseItem, id: `${qp.id}::facturado`, recordId: qp.id, description: qp.name || "",
                vehicles: activeQuote?.vehicleCount || 0, amount: (activeQuote?.amount || 0) * 1.19, probability: 100,
                date: facturadoDate ? String(facturadoDate).slice(0, 10) : "",
              });
            }
          });
        });
        setColumns(newCols);
        setLastUpdated(new Date());
      }
    } catch (err) { console.error(err); } finally {
      if (!silent) setIsRefreshing(false);
    }
  }, [executors]);

  // Se ejecuta UNA vez: trae ejecutivos y clientes (no depende de fetchOpportunities,
  // para no re-disparar estos fetch cada vez que cambie el arreglo de ejecutivos).
  useEffect(() => {
    fetch("/api/users").then(r => r.ok ? r.json() : []).then(d => setExecutors(d)).catch(() => {});
    fetch("/api/clients").then(r => r.ok ? r.json() : []).then((data: any[]) =>
      setClients(data.map(c => ({ id: c.id, name: c.name, rut: c.rut || null, industry: c.industry, contacts: (c.contacts || []).map((ct: any) => ({ id: ct.id, name: ct.name, role: ct.role || null, email: ct.email, phone: ct.phone || null })) })))
    ).catch(() => {});
  }, []);

  // fetchOpportunities cambia de identidad cuando "executors" llega (ver deps arriba),
  // así que este efecto vuelve a correr una vez con la lista de ejecutivos ya cargada
  // (necesaria para mostrar el nombre del ejecutivo en las filas de "Cotizaciones Generadas").
  useEffect(() => {
    fetchOpportunities();
  }, [fetchOpportunities]);

  useEffect(() => {
    setCurrentPage(1);
  }, [selectedStage, pageSize, customPageSize, searchOpps, filterExecutive, period, selectedMonth, rangeStart, rangeEnd]);

  const closeModal = useCallback(() => {
    setShowModal(false); setFormError(""); setRutError(""); setEmailError("");
    setSelectedClient(null); setIsNewCompany(false); setShowDropdown(false); setShowNewContact(false); setForm(emptyForm);
  }, []);

  useEffect(() => {
    if (!showModal) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") closeModal(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [showModal, closeModal]);

  const selectClient = (client: ClientOption) => {
    setSelectedClient(client); setForm(f => ({ ...f, company: client.name, contact: "" })); setShowDropdown(false); setIsNewCompany(false);
  };

  const filteredClients = form.company.trim()
    ? clients.filter(c => c.name.toLowerCase().includes(form.company.toLowerCase().trim())).slice(0, 6)
    : [];

  const persistMove = async (opportunityId: string, stage: string, probability: number) => {
    try {
      const res = await fetch("/api/opportunities/move", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ opportunityId, stage, probability }) });
      if (res.ok) {
        showToast("success", stage === "FRACASADO" ? "Negocio marcado como fracasado" : "Etapa actualizada");
      } else {
        showToast("error", "No se pudo actualizar la etapa. Intenta nuevamente.");
        fetchOpportunities();
      }
    } catch { showToast("error", "No se pudo actualizar la etapa. Intenta nuevamente."); fetchOpportunities(); }
  };

  // itemId = clave de fila en la UI (puede ser un id de Quote/QuoteProject en columnas-registro);
  // apiId = opportunityId real a persistir contra el backend. Deben ir separados porque en
  // Cotizaciones Generadas / Ventas / Facturado ambos ya no son el mismo valor.
  const handleMoveStage = (colId: string, itemId: string, apiId: string, targetStage: string, prob: number) => {
    const srcCol = columns[colId];
    const dstCol = columns[targetStage];
    if (!srcCol || !dstCol) return;
    const item = srcCol.items.find(i => i.id === itemId);
    if (!item) return;
    setColumns({
      ...columns,
      [colId]:       { ...srcCol, items: srcCol.items.filter(i => i.id !== itemId) },
      [targetStage]: { ...dstCol, items: [...dstCol.items, { ...item, probability: prob }] },
    });
    persistMove(apiId, targetStage, prob);
    if (targetStage !== colId) setSelectedStage(targetStage);
    // Los registros históricos (ledger) no se recalculan en el update optimista;
    // se resincronizan solos en el próximo refresh (fetchOpportunities).
  };

  const handleFail = (colId: string, itemId: string, apiId: string) => handleMoveStage(colId, itemId, apiId, "FRACASADO", 0);

  const handleDelete = async (colId: string, itemId: string, apiId: string) => {
    if (!window.confirm("¿Seguro que deseas eliminar este negocio? Esta acción no se puede deshacer.")) return;

    // Optimistic UI update
    const srcCol = columns[colId];
    if (srcCol) {
      setColumns({
        ...columns,
        [colId]: { ...srcCol, items: srcCol.items.filter(i => i.id !== itemId) }
      });
    }

    try {
      const res = await fetch(`/api/opportunities/${apiId}`, { method: "DELETE" });
      if (res.ok) {
        showToast("success", "Negocio eliminado");
      } else {
        showToast("error", "No se pudo eliminar el negocio.");
        fetchOpportunities();
      }
    } catch {
      showToast("error", "No se pudo eliminar el negocio.");
      fetchOpportunities();
    }
  };

  const handleAdd = async () => {
    setFormError(""); setIsSubmitting(true);
    try {
      let resolvedClientId: string | null = selectedClient?.id ?? null;
      if (isNewCompany) {
        if (!form.company.trim()) { setFormError("El nombre de la empresa es obligatorio."); setIsSubmitting(false); return; }
        if (form.newRut.trim() && !validateRut(form.newRut)) { setFormError("El RUT ingresado no es válido."); setIsSubmitting(false); return; }
        if (form.newContactEmail.trim() && !validateEmail(form.newContactEmail)) { setFormError("El correo del contacto no es válido."); setIsSubmitting(false); return; }
        const clientRes = await fetch("/api/clients", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({
          name: form.company.trim(), rut: form.newRut.trim() || undefined, industry: form.newIndustry, size: form.newSize, fleetSize: form.newFleetSize,
          vehicleCount: form.newVehicles ? parseInt(form.newVehicles, 10) : 0, region: form.newRegion || "", provincia: form.newProvince || "", comuna: form.newComuna || "",
          address: form.newAddress.trim() || undefined, fleetRenewalMonths: form.newRenewalValue ? (form.newRenewalUnit === "años" ? Number(form.newRenewalValue) * 12 : Number(form.newRenewalValue)) : null,
          assigneeName: form.assignee || undefined, userId: authUser?.id,
          primaryContact: form.newContactName.trim() ? { name: form.newContactName.trim(), email: form.newContactEmail.trim() || "", phone: form.newContactPhone.trim() || undefined, role: form.newContactRole.trim() || undefined } : undefined,
        }) });
        if (!clientRes.ok) { const err = await clientRes.json(); setFormError(err.error || "Error al registrar la empresa"); setIsSubmitting(false); return; }
        const newClient: any = await clientRes.json();
        resolvedClientId = newClient.id;
        setClients(prev => [...prev, { id: newClient.id, name: newClient.name, rut: newClient.rut || null, industry: newClient.industry, contacts: newClient.contacts || [] }]);
      }
      if (!resolvedClientId && !isNewCompany) { setFormError("Selecciona una empresa del listado o regístrala como nueva."); setIsSubmitting(false); return; }
      const res = await fetch("/api/opportunities", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({
        clientId: resolvedClientId || undefined, company: form.company.trim(), description: form.description.trim() || undefined,
        amount: 0, probability: 10, date: new Date().toLocaleDateString("es-CL", { day: "2-digit", month: "short", year: "numeric" }),
        contact: (isNewCompany || showNewContact) && form.newContactName.trim() ? form.newContactName.trim() : form.contact || undefined,
        assignee: form.assignee || undefined, stage: "PROSPECTO",
      }) });
      if (res.ok) {
        const newOpp = await res.json();
        await fetch("/api/activities", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ opportunityId: newOpp.id, type: form.activityType, description: form.description.trim() || `${form.activityType} — ${form.company.trim()}`, date: form.date || undefined, assigneeName: form.assignee || undefined }) });
        if (!isNewCompany && selectedClient && showNewContact && form.newContactName.trim()) {
          const primary = selectedClient.contacts.find(c => (c as any).isPrimary);
          const others  = selectedClient.contacts.filter(c => !(c as any).isPrimary);
          await fetch(`/api/clients/${selectedClient.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ primaryContact: primary ? { name: primary.name, email: primary.email, phone: primary.phone, role: primary.role } : undefined, additionalContacts: [...others.map(c => ({ name: c.name, email: c.email, phone: c.phone, role: c.role })), { name: form.newContactName.trim(), email: form.newContactEmail.trim() || "", phone: form.newContactPhone.trim() || undefined, role: form.newContactRole.trim() || undefined }] }) });
        }
        showToast("success", "Negocio creado exitosamente");
        if (isNewCompany && resolvedClientId) { closeModal(); router.push(`/clientes/${resolvedClientId}`); }
        else { await fetchOpportunities(); closeModal(); }
      } else { const err = await res.json(); setFormError(err.error || "Error al crear la oportunidad"); }
    } catch { setFormError("Error de conexión. Intenta nuevamente."); } finally { setIsSubmitting(false); }
  };

  const fmt = (v: number) => new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 }).format(v);

  // KPIs

  // Parser flexible para el campo legacy Opportunity.date (string libre, sin formato fijo)
  const parseFlexibleDate = (targetDate: string): Date | null => {
    if (/^\d{4}-\d{2}-\d{2}/.test(targetDate)) {
      // Cubre tanto "YYYY-MM-DD" como ISO completo ("YYYY-MM-DDTHH:mm:ss.sssZ")
      const d = new Date(targetDate);
      return isNaN(d.getTime()) ? null : d;
    }
    const match = targetDate.match(/^(\d{2})\s+([a-zA-Z]+)\.?\s+(\d{4})$/);
    if (match) {
      const day = Number(match[1]);
      const monthStr = match[2].toLowerCase().substring(0, 3);
      const year = Number(match[3]);
      const monthMap: Record<string, number> = {
        'ene': 0, 'feb': 1, 'mar': 2, 'abr': 3, 'may': 4, 'jun': 5,
        'jul': 6, 'ago': 7, 'sep': 8, 'oct': 9, 'nov': 10, 'dic': 11
      };
      return new Date(year, monthMap[monthStr] ?? 0, day);
    }
    if (targetDate.includes("/")) {
      const parts = targetDate.split("/");
      if (parts.length === 3) return new Date(Number(parts[2]), Number(parts[1]) - 1, Number(parts[0]));
    }
    return null;
  };

  // Cada columna se filtra por SU fecha real de hito, no por la fecha de creación
  // del negocio-sombra ni por la estimación manual de compra del vendedor.
  const getTargetDate = (item: OpportunityItem, stageId: string): string | undefined => {
    switch (stageId) {
      case "PROSPECTO":          return item.clientCreatedAt || item.date;
      case "REUNION_REALIZADA":  return item.contactedAt || item.date;
      // Cotizaciones Generadas / Ventas / Facturado son registro histórico (ver
      // fetchOpportunities): item.date YA es la fecha real de ese hito puntual.
      case "COTIZACION_ENVIADA":
      case "ORDEN_COMPRA":
      case "FACTURADO":          return item.date;
      case "FRACASADO":          return item.stageChangedAt || item.date;
      default:                   return item.date;
    }
  };

  // ── Filtrar items según roles, ejecutivo, fechas y búsqueda ────────────
  const filterItems = (items: OpportunityItem[], stageId: string): OpportunityItem[] => {
    return items.filter(item => {
      // Rol: vendedor ve solo sus negocios
      if (!isAdminOrJefatura && authUser?.id) {
        if (item.assigneeId && item.assigneeId !== authUser.id) return false;
      }
      // Filtro ejecutivo (solo admin/jefatura) — por ID, no por nombre
      if (isAdminOrJefatura && filterExecutive && item.assigneeId !== filterExecutive) return false;
      // Filtro fechas basado en period — cada columna usa su propia fecha de hito
      const targetDate = getTargetDate(item, stageId);
      const itemDateObj = targetDate ? parseFlexibleDate(targetDate) : null;

      const now = new Date();
      let dateFrom: Date | null = null;
      let dateTo: Date | null = null;

      if (period === "dia") {
        dateFrom = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        dateTo = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59);
      } else if (period === "semana") {
        const day = now.getDay();
        const diff = now.getDate() - day + (day === 0 ? -6 : 1);
        dateFrom = new Date(now.getFullYear(), now.getMonth(), diff);
        dateTo = new Date(dateFrom.getFullYear(), dateFrom.getMonth(), dateFrom.getDate() + 6, 23, 59, 59);
      } else if (period === "mes") {
        const [y, m] = selectedMonth.split("-");
        dateFrom = new Date(Number(y), Number(m) - 1, 1);
        dateTo = new Date(Number(y), Number(m), 0, 23, 59, 59);
      } else if (period === "rango") {
        if (rangeStart) {
          const [y, m, d] = rangeStart.split("-");
          dateFrom = new Date(Number(y), Number(m) - 1, Number(d));
        }
        if (rangeEnd) {
          const [y, m, d] = rangeEnd.split("-");
          dateTo = new Date(Number(y), Number(m) - 1, Number(d), 23, 59, 59);
        }
      }

      // Solo hay restricción real de período si dateFrom/dateTo quedaron seteados
      // (siempre pasa en día/semana/mes; en rango solo si el usuario eligió fechas).
      if (dateFrom || dateTo) {
        // Sin fecha real conocida para este item: no se puede confirmar que caiga
        // dentro del período — se EXCLUYE (antes "pasaba" incorrectamente en
        // cualquier período seleccionado, mostrando ventas/facturaciones viejas
        // sin fecha en meses donde no correspondía).
        if (!itemDateObj || isNaN(itemDateObj.getTime())) return false;
        if (dateFrom && itemDateObj < dateFrom) return false;
        if (dateTo && itemDateObj > dateTo) return false;
      }
      // Búsqueda de texto
      if (searchOpps.trim()) {
        const q = searchOpps.toLowerCase();
        const match = item.company.toLowerCase().includes(q) ||
          item.rut.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q) ||
          item.contact.toLowerCase().includes(q) ||
          item.assignee.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  };

  // Columnas filtradas para sidebar y panel
  const filteredColumns: Record<string, Column> = Object.fromEntries(
    Object.entries(columns).map(([k, col]) => [k, { ...col, items: filterItems(col.items, k) }])
  );

  const currentCol = filteredColumns[selectedStage];
  const ALL_SIDEBAR_STAGES = [...VISIBLE_STAGES, "FRACASADO"];

  const actualPageSize = pageSize === "custom" ? (parseInt(customPageSize, 10) || 10) : pageSize;
  const totalItems = currentCol?.items ?? [];
  const startIndex = (currentPage - 1) * actualPageSize;
  const paginatedItems = totalItems.slice(startIndex, startIndex + actualPageSize);
  const totalPages = Math.max(1, Math.ceil(totalItems.length / actualPageSize));

  // Ejecutivos para el filtro (admin/jefatura) — viene de /api/users, no de los negocios
  // ya existentes, para que aparezcan todos los ejecutivos aunque aún no tengan negocios.
  const allExecutives = [...executors].sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div className="flex flex-col flex-1 h-full min-h-0 gap-6 animate-in fade-in slide-in-from-bottom-4 duration-700 w-full min-w-0">

      {/* ── Encabezado ── */}
      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 shrink-0">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight flex items-center gap-3" style={{ color: "var(--heading-text)" }}>
            <Layers className="text-corporate-blue w-8 h-8 shrink-0" />
            Negocios
          </h1>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-sm" style={{ color: "var(--muted-text)" }}>
            <Zap className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            Motor reactivo — las etapas avanzan automáticamente por disparadores
            {lastUpdated && <span className="text-xs opacity-50">· sincronizado {lastUpdated.toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" })}</span>}
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <button type="button" onClick={() => fetchOpportunities()} disabled={isRefreshing} title="Sincronizar"
            className="p-2.5 rounded-lg transition-all" style={{ color: "var(--muted-text)", border: "1px solid var(--card-border)" }}
            onMouseEnter={e => { e.currentTarget.style.color = "var(--heading-text)"; }}
            onMouseLeave={e => { e.currentTarget.style.color = "var(--muted-text)"; }}>
            <RefreshCw className={`w-4 h-4 ${isRefreshing ? "animate-spin" : ""}`} />
          </button>
          <button
            onClick={() => setTramitesModalOpen(true)}
            className="h-10 px-3 rounded-xl font-semibold text-sm border inline-flex items-center gap-1.5 transition-colors"
            style={{ background: "var(--card-bg)", color: "var(--card-text)", borderColor: "var(--card-border)" }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = "rgba(255,92,0,0.08)";
              e.currentTarget.style.borderColor = "rgba(255,92,0,0.4)";
              e.currentTarget.style.color = "#ff5c00";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = "var(--card-bg)";
              e.currentTarget.style.borderColor = "var(--card-border)";
              e.currentTarget.style.color = "var(--card-text)";
            }}
          >
            <Calculator className="w-4 h-4" /> Calculadora de Trámites
          </button>
          <button onClick={() => setShowModal(true)} className="px-5 py-2.5 bg-corporate-blue hover:bg-corporate-blueDark text-white rounded-lg font-medium shadow-[0_0_15px_rgba(0,77,230,0.35)] transition-all flex items-center gap-2 text-sm">
            <Plus className="w-4 h-4" /> Nuevo Negocio
          </button>
        </div>
      </div>

      {/* ── Barra de filtros ── */}
      <div className="flex flex-wrap items-center gap-3 p-4 rounded-xl shrink-0" style={{ background: "var(--card-bg)", border: "1px solid var(--card-border)" }}>
        {/* Buscador */}
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 pointer-events-none" style={{ color: "var(--muted-text)" }} />
          <input type="text" value={searchOpps} onChange={e => setSearchOpps(e.target.value)}
            placeholder="Buscar empresa, contacto, descripción..."
            className="w-full pl-9 pr-3 py-2 text-sm rounded-lg focus:outline-none focus:ring-2 focus:ring-corporate-blue"
            style={{ background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)" }} />
        </div>
        {/* Filtro ejecutivo (solo admin/jefatura) */}
        {isAdminOrJefatura && allExecutives.length > 0 && (
          <select value={filterExecutive} onChange={e => setFilterExecutive(e.target.value)}
            className="py-2 px-3 text-sm rounded-lg focus:outline-none focus:ring-2 focus:ring-corporate-blue"
            style={{ background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)", minWidth: 160 }}>
            <option value="">Todos los ejecutivos</option>
            {allExecutives.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}
          </select>
        )}
        
        {/* Selector de periodo */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg overflow-hidden border" style={{ borderColor: "var(--card-border)" }}>
            {(["dia", "semana", "mes", "rango"] as const).map(p => (
              <button key={p} onClick={() => setPeriod(p)}
                className="px-3 py-1.5 text-xs font-semibold transition-all"
                style={{ background: period === p ? "#004de6" : "var(--card-bg)", color: period === p ? "#ffffff" : "var(--muted-text)" }}
              >
                {p === "dia" ? "Día" : p === "semana" ? "Semana" : p === "mes" ? "Mes" : "Rango"}
              </button>
            ))}
          </div>
          {period === "mes" && (
            <select
              value={selectedMonth}
              onChange={e => setSelectedMonth(e.target.value)}
              className="py-1.5 px-2 text-xs rounded-lg focus:outline-none focus:ring-2 focus:ring-corporate-blue"
              style={{ background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)" }}
            >
              {Array.from({ length: 12 }, (_, i) => {
                const d = new Date();
                d.setMonth(d.getMonth() - i);
                const yyyy = d.getFullYear();
                const mm = String(d.getMonth() + 1).padStart(2, "0");
                return (
                  <option key={`${yyyy}-${mm}`} value={`${yyyy}-${mm}`}>
                    {new Intl.DateTimeFormat("es-CL", { month: "long", year: "numeric" }).format(d)}
                  </option>
                );
              })}
            </select>
          )}
          {period === "rango" && (
            <div className="flex items-center gap-1">
              <input type="date" value={rangeStart} onChange={e => setRangeStart(e.target.value)}
                className="text-xs rounded-lg px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-corporate-blue"
                style={{ background: "var(--input-bg)", border: "1px solid var(--card-border)", color: "var(--heading-text)" }}
              />
              <span className="text-xs" style={{ color: "var(--muted-text)" }}>—</span>
              <input type="date" value={rangeEnd} onChange={e => setRangeEnd(e.target.value)}
                className="text-xs rounded-lg px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-corporate-blue"
                style={{ background: "var(--input-bg)", border: "1px solid var(--card-border)", color: "var(--heading-text)" }}
              />
            </div>
          )}
        </div>

        {/* Limpiar filtros */}
        {(searchOpps || filterExecutive || (period === "rango" && (rangeStart || rangeEnd))) && (
          <button onClick={() => { setSearchOpps(""); setFilterExecutive(""); setPeriod("mes"); setRangeStart(""); setRangeEnd(""); }}
            className="flex items-center gap-1 text-xs px-3 py-2 rounded-lg transition-all"
            style={{ background: "rgba(239,68,68,0.08)", color: "#f87171", border: "1px solid rgba(239,68,68,0.2)" }}>
            <X className="w-3 h-3" /> Limpiar
          </button>
        )}
      </div>

      {/* ── Path de Salesforce (Pure Arrow Design) ── */}
      <div className="flex w-full shrink-0 h-[3.25rem] rounded-xl overflow-x-auto sm:overflow-hidden bg-transparent scrollbar-thin">
        {ALL_SIDEBAR_STAGES.map((stageId, index) => {
          const meta    = stageId === "FRACASADO" ? { title: "Perdidas" } : STAGE_META[stageId];
          const count   = filteredColumns[stageId]?.items.length ?? 0;
          
          const activeIndex = ALL_SIDEBAR_STAGES.indexOf(selectedStage);
          const isActive = index === activeIndex;
          const isCompleted = index < activeIndex && selectedStage !== "FRACASADO";
          const isLost = stageId === "FRACASADO";
          const isFirst = index === 0;
          const isLast = index === ALL_SIDEBAR_STAGES.length - 1;

          // Inner Core: Physical hardware feel
          let bgClass = "bg-white dark:bg-zinc-800 hover:bg-slate-50 dark:hover:bg-zinc-700 shadow-sm";
          let textClass = "text-slate-500 dark:text-zinc-400 font-medium";
          let badgeClass = "bg-slate-100 dark:bg-zinc-900 text-slate-500 dark:text-zinc-400 ring-1 ring-black/5 dark:ring-white/10";
          let dot: React.ReactNode = <span className={`w-1.5 h-1.5 rounded-full ${DOT_COLOR[stageId]}`} />;

          // Lógica de colores (Activo Semántico, Inactivos Gris Claro)
          if (isActive) {
            if (stageId === "PROSPECTO") {
              bgClass = "bg-[#64748B] shadow-[0_2px_8px_rgba(100,116,139,0.3)]";
            } else if (stageId === "REUNION_REALIZADA") {
              bgClass = "bg-[#2563EB] shadow-[0_2px_8px_rgba(37,99,235,0.3)]";
            } else if (stageId === "COTIZACION_ENVIADA") {
              bgClass = "bg-[#F97316] shadow-[0_2px_8px_rgba(249,115,22,0.3)]";
            } else if (stageId === "ORDEN_COMPRA") {
              bgClass = "bg-[#10B981] shadow-[0_2px_8px_rgba(16,185,129,0.3)]";
            } else if (stageId === "FACTURADO") {
              bgClass = "bg-[#A855F7] shadow-[0_2px_8px_rgba(168,85,247,0.3)]";
            } else {
              bgClass = "bg-[#EF4444] shadow-[0_2px_8px_rgba(239,68,68,0.3)]";
            }
            textClass = "!text-white font-semibold tracking-[-0.01em]";
            badgeClass = "bg-black/20 !text-white ring-1 ring-white/20 shadow-sm";
            dot = null;
          } else {
            // Todas las inactivas (pasadas y futuras) tienen gris clarito para resaltar sobre el fondo
            bgClass = "bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700";
            textClass = "text-slate-700 dark:!text-white font-medium";
            badgeClass = "bg-black/10 dark:bg-black/40 text-inherit";
            
            if (isCompleted) {
              dot = <CheckCircle2 className="w-3.5 h-3.5 opacity-100 text-emerald-600 dark:text-emerald-400" />;
            }
          }

          // Chevron Geometry with a 2px gap (-16px margin vs 18px clip)
          let clipPath = "polygon(0 0, calc(100% - 18px) 0, 100% 50%, calc(100% - 18px) 100%, 0 100%, 18px 50%)";
          if (isFirst) clipPath = "polygon(0 0, calc(100% - 18px) 0, 100% 50%, calc(100% - 18px) 100%, 0 100%)";
          if (isLast)  clipPath = "polygon(0 0, 100% 0, 100% 100%, 0 100%, 18px 50%)";

          return (
            <button key={stageId} onClick={() => setSelectedStage(stageId)}
              className={`relative flex-1 min-w-[135px] sm:min-w-0 flex items-center justify-center h-full text-[13px] transition-all duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] ${isActive ? "scale-100" : "active:scale-[0.98]"} ${bgClass} ${textClass} ${!isFirst ? "-ml-[16px]" : ""} ${!isFirst ? "pl-[26px]" : "pl-3"} pr-[26px]`}
              style={{ zIndex: 10 - index, clipPath }}>
              
              <div className="flex items-center gap-2">
                {dot}
                <span className="truncate">{meta.title}</span>
                <span className={`px-2 py-0.5 rounded-[0.4rem] text-[11px] font-bold transition-colors ${badgeClass}`}>
                  {count}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* ── Leyenda de disparadores (Horizontal) ── */}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 px-4 py-2.5 text-[11px] rounded-xl border shrink-0" style={{ background: "var(--card-bg)", borderColor: "var(--card-border)", color: "var(--muted-text)" }}>
        <span className="font-semibold flex items-center gap-1.5">
          <Zap className="w-3 h-3 text-amber-400" /> Motor automático:
        </span>
        {VISIBLE_STAGES.filter(s => STAGE_META[s].triggerLabel).map(s => (
          <span key={s} className="flex items-center opacity-80">
            <span className={`inline-block w-1.5 h-1.5 rounded-full mr-1.5 ${DOT_COLOR[s]}`} />
            {STAGE_META[s].triggerLabel}
          </span>
        ))}
      </div>

      {/* ── Layout: Panel de contenido ── */}
      <div className="flex flex-col flex-1 min-h-0 w-full min-w-0">
        <div className="flex-1 min-w-0 flex flex-col rounded-[1.25rem] overflow-hidden backdrop-blur-xl shadow-sm transition-all duration-300" style={{ background: "var(--card-bg)", border: "1px solid var(--card-border)" }}>

          {/* Cabecera del panel */}
          <div className="px-5 py-4 flex shrink-0 items-center justify-between" style={{ borderBottom: "1px solid var(--card-border)", background: "var(--table-header-bg)" }}>
            <div className="flex items-center gap-3">
              <span className={`w-3 h-3 rounded-full ${DOT_COLOR[selectedStage] || "bg-slate-400"}`} />
              <div>
                <h2 className="font-semibold text-sm" style={{ color: "var(--heading-text)" }}>
                  {selectedStage === "FRACASADO" ? "Perdidas" : STAGE_META[selectedStage]?.title}
                </h2>
                <p className="text-xs" style={{ color: "var(--muted-text)" }}>
                  {selectedStage === "FRACASADO" ? "Oportunidades cerradas sin éxito" : STAGE_META[selectedStage]?.subtitle}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              {currentCol && currentCol.items.reduce((a, i) => a + i.amount, 0) > 0 && (
                <span className="text-sm font-bold" style={{ color: "var(--heading-text)" }}>
                  {fmt(currentCol.items.reduce((a, i) => a + i.amount, 0))}
                </span>
              )}
              <span className="text-xs font-semibold px-2 py-0.5 rounded-full" style={{ background: "var(--badge-bg)", color: "var(--muted-text)", border: "1px solid var(--card-border)" }}>
                {currentCol?.items.length ?? 0} {(currentCol?.items.length ?? 0) === 1 ? "negocio" : "negocios"}
              </span>
            </div>
          </div>

          {/* Tabla de items */}
          {!currentCol || currentCol.items.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center py-16 text-center">
              <Wallet className="w-10 h-10 mb-3 opacity-20" style={{ color: "var(--muted-text)" }} />
              <p className="text-sm font-medium" style={{ color: "var(--muted-text)" }}>Sin oportunidades en esta etapa</p>
              <p className="text-xs mt-1 opacity-60" style={{ color: "var(--muted-text)" }}>
                {selectedStage === "PROSPECTO" ? "Crea un nuevo negocio para comenzar" : "Las oportunidades avanzan automáticamente por el motor de disparadores"}
              </p>
              {selectedStage === "PROSPECTO" && (
                <button onClick={() => setShowModal(true)} className="mt-4 px-4 py-2 bg-corporate-blue text-white text-sm font-medium rounded-lg hover:bg-corporate-blueDark transition-all flex items-center gap-1.5">
                  <Plus className="w-4 h-4" /> Nuevo Negocio
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="flex-1 overflow-y-auto overflow-x-auto">
            <table className="w-full text-left table-fixed" style={{ borderCollapse: "collapse", minWidth: 900 }}>
              <thead>
                <tr className="text-xs font-semibold uppercase tracking-wider" style={{ borderBottom: "1px solid var(--card-border)", color: "var(--muted-text)", background: "var(--table-header-bg)" }}>
                  <th className="px-4 py-3 w-[25%]" style={{ background: "var(--table-header-bg)" }}>Empresa / RUT</th>
                  <th className="px-4 py-3 w-[15%]" style={{ background: "var(--table-header-bg)" }}>Descripción</th>
                  <th className="px-4 py-3 w-[8%] text-center" style={{ background: "var(--table-header-bg)" }}>Flota</th>
                  <th className="px-4 py-3 w-[10%] text-right" style={{ background: "var(--table-header-bg)" }}>Monto</th>
                  {selectedStage !== "ORDEN_COMPRA" && selectedStage !== "FACTURADO" && selectedStage !== "FRACASADO" && (
                    <th className="px-4 py-3 w-[10%] text-center" style={{ background: "var(--table-header-bg)" }}>Prob.</th>
                  )}
                  <th className="px-4 py-3 w-[12%]" style={{ background: "var(--table-header-bg)" }}>F. Cierre</th>
                  <th className="px-4 py-3 w-[15%]" style={{ background: "var(--table-header-bg)" }}>Contacto / Asignado</th>
                  <th className="px-4 py-3 w-[12%]" style={{ background: "var(--table-header-bg)" }} />
                </tr>
              </thead>
              <tbody>
                {paginatedItems.map(item => {
                  const isWon  = selectedStage === "ORDEN_COMPRA" || selectedStage === "FACTURADO";
                  const isFail = selectedStage === "FRACASADO";
                  // Cotizaciones Generadas / Ventas / Facturado son registro histórico: solo son
                  // editables/accionables cuando la fila coincide con la etapa VIVA actual del
                  // negocio (currentStage) — evita mutar el negocio equivocado con item.id, que
                  // ahí es un id de Quote/QuoteProject, no de Opportunity.
                  // Todas las filas (incluidas Ingresados/Contactados) son ahora registro
                  // histórico por defecto; solo son accionables si coinciden con la etapa
                  // VIVA real del negocio del cliente (y existe una oportunidad real que mover).
                  const isLiveCard = !!item.opportunityId && item.currentStage === selectedStage;
                  const actionOppId = item.opportunityId || item.id;
                  return (
                    <tr key={item.id} className="transition-colors"
                      style={{ borderBottom: "1px solid var(--card-border)" }}
                      onMouseEnter={e => { e.currentTarget.style.background = "var(--table-row-hover)"; }}
                      onMouseLeave={e => { e.currentTarget.style.background = "transparent"; }}>

                      {/* Empresa */}
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          {isWon && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                          <div className="min-w-0">
                            <p className="text-sm font-semibold truncate" style={{ color: "var(--heading-text)" }}>{item.company}</p>
                            {item.rut && <p className="text-xs font-mono" style={{ color: "var(--muted-text)" }}>{item.rut}</p>}
                          </div>
                        </div>
                      </td>

                      {/* Descripción */}
                      <td className="px-4 py-3">
                        <p className="text-xs truncate italic" style={{ color: "var(--muted-text)" }} title={item.description}>
                          {item.description || "—"}
                        </p>
                      </td>

                      {/* Flota */}
                      <td className="px-4 py-3 text-center">
                        {item.vehicles > 0 ? (
                          <span className="flex items-center justify-center gap-1 text-xs" style={{ color: "var(--muted-text)" }}>
                            <Car className="w-3 h-3 shrink-0" />
                            <strong style={{ color: "var(--heading-text)" }}>{item.vehicles}</strong>
                          </span>
                        ) : <span className="text-xs" style={{ color: "var(--muted-text)" }}>—</span>}
                      </td>

                      {/* Monto */}
                      <td className="px-4 py-3 text-right">
                        <span className="text-sm font-bold" style={{ color: item.amount > 0 ? "var(--heading-text)" : "var(--muted-text)" }}>
                          {item.amount > 0 ? fmt(item.amount) : "—"}
                        </span>
                      </td>

                      {/* Probabilidad — solo etapas activas */}
                      {!isWon && !isFail && (
                        <td className="px-4 py-3" style={{ width: 110 }}>
                          <div className="flex items-center gap-2">
                            <div className="flex-1 h-1.5 rounded-full overflow-hidden" style={{ background: "var(--card-border)" }}>
                              <div className={`h-full rounded-full ${item.probability >= 60 ? "bg-emerald-500" : item.probability >= 40 ? "bg-amber-500" : "bg-slate-500"}`}
                                style={{ width: `${item.probability}%` }} />
                            </div>
                            <span className={`text-xs font-semibold shrink-0 ${item.probability >= 60 ? "text-emerald-400" : item.probability >= 40 ? "text-amber-400" : "text-slate-400"}`}>
                              {item.probability}%
                            </span>
                          </div>
                        </td>
                      )}

                      {/* Fecha cierre — de solo lectura en filas de registro histórico
                          (Cotizaciones Generadas / Ventas / Facturado fuera de su etapa viva).
                          En Ventas/Facturado, Jefatura/Admin sí puede corregir la fecha real
                          del hito (ej. venta cerrada en julio pero recién movida en el CRM
                          en agosto) directamente contra el QuoteProject. */}
                      <td className="px-4 py-3">
                        {!isLiveCard && item.recordId && isAdminOrJefatura && (selectedStage === "ORDEN_COMPRA" || selectedStage === "FACTURADO") ? (
                          <label className="flex items-center gap-1 text-xs cursor-pointer" style={{ color: "var(--muted-text)" }} title="Corregir fecha real del hito">
                            <Calendar className="w-3 h-3 shrink-0" />
                            <input type="date" aria-label="Corregir fecha real"
                              defaultValue={item.date && /^\d{4}-\d{2}-\d{2}$/.test(item.date) ? item.date : ""}
                              onBlur={async e => {
                                const newDate = e.target.value;
                                if (!newDate || newDate === item.date) return;
                                const field = selectedStage === "ORDEN_COMPRA" ? "stageCompraRealAt" : "stageFacturadoAt";
                                try {
                                  await fetch(`/api/quote-projects/${item.recordId}`, {
                                    method: "PATCH",
                                    headers: { "Content-Type": "application/json" },
                                    body: JSON.stringify({ [field]: newDate }),
                                  });
                                  fetchOpportunities(true);
                                } catch {}
                              }}
                              className="bg-transparent border-0 outline-none text-xs cursor-pointer hover:underline w-28"
                              style={{ color: "var(--muted-text)" }} />
                          </label>
                        ) : !isLiveCard ? (
                          <span className="flex items-center gap-1 text-xs" style={{ color: "var(--muted-text)" }}>
                            <Calendar className="w-3 h-3 shrink-0" />{item.date || "—"}
                          </span>
                        ) : (
                          <label className="flex items-center gap-1 text-xs cursor-pointer" style={{ color: "var(--muted-text)" }}>
                            <Calendar className="w-3 h-3 shrink-0" />
                            <input type="date" aria-label="Fecha cierre"
                              defaultValue={item.date && /^\d{4}-\d{2}-\d{2}$/.test(item.date) ? item.date : ""}
                              onBlur={async e => {
                                const newDate = e.target.value;
                                if (!newDate || newDate === item.date) return;
                                try { await fetch(`/api/opportunities/${actionOppId}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ date: newDate }) }); fetchOpportunities(true); } catch {}
                              }}
                              className="bg-transparent border-0 outline-none text-xs cursor-pointer hover:underline w-28"
                              style={{ color: "var(--muted-text)" }} />
                          </label>
                        )}
                      </td>

                      {/* Contacto / Asignado */}
                      <td className="px-4 py-3">
                        <div className="text-xs space-y-0.5" style={{ color: "var(--muted-text)" }}>
                          {item.contact  && <p className="flex items-center gap-1 truncate"><User className="w-3 h-3 shrink-0" />{item.contact}</p>}
                          {item.assignee && <p className="flex items-center gap-1 truncate"><TrendingUp className="w-3 h-3 shrink-0" />{item.assignee}</p>}
                          {!item.contact && !item.assignee && <span>—</span>}
                        </div>
                      </td>

                      {/* Acciones — de solo lectura en filas de registro histórico (Cotizaciones
                          Generadas / Ventas / Facturado fuera de su etapa viva): esas filas
                          representan una Quote/QuoteProject puntual, no "el negocio" completo. */}
                      <td className="px-4 py-3 text-right">
                        {!isLiveCard ? (
                          <span className="text-xs" style={{ color: "var(--muted-text)" }}>Registro histórico</span>
                        ) : (
                        <div className="flex flex-wrap items-center justify-end gap-2">
                          {selectedStage !== "FRACASADO" && selectedStage !== "FACTURADO" && (
                            <>
                              <MoveStageDropdown currentStage={selectedStage} onMove={(stage, prob) => handleMoveStage(selectedStage, item.id, actionOppId, stage, prob)} isAdminOrJefatura={isAdminOrJefatura} />
                              <button onClick={() => handleFail(selectedStage, item.id, actionOppId)}
                                className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium transition-all hover:bg-red-500/10 hover:text-red-500 hover:border-red-500/30"
                                style={{ color: "#ef4444", border: "1px solid rgba(239,68,68,0.2)" }}>
                                <XCircle className="w-3 h-3 shrink-0" /> Fracasar
                              </button>
                            </>
                          )}
                          {isAdminOrJefatura && (
                            <button onClick={() => handleDelete(selectedStage, item.id, actionOppId)}
                              title="Eliminar negocio"
                              className="flex items-center justify-center p-1.5 rounded-lg transition-all hover:bg-red-500/10 hover:text-red-500 hover:border-red-500/30 ml-1"
                              style={{ color: "var(--muted-text)", border: "1px solid transparent" }}>
                              <Trash2 className="w-4 h-4 shrink-0" />
                            </button>
                          )}
                        </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            </div>

            {/* Controles de paginación */}
            {totalItems.length > 0 && (
              <div className="px-5 py-4 flex flex-col sm:flex-row items-center justify-between gap-4 border-t" style={{ borderColor: "var(--card-border)", background: "var(--table-header-bg)" }}>
                <div className="flex items-center gap-3 text-xs" style={{ color: "var(--muted-text)" }}>
                  <span>Mostrar:</span>
                  <select
                    value={pageSize}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === "custom") {
                        setPageSize("custom");
                      } else {
                        setPageSize(Number(val));
                      }
                    }}
                    className="py-1 px-2 text-xs rounded border outline-none focus:ring-1 focus:ring-corporate-blue"
                    style={{ background: "var(--input-bg)", borderColor: "var(--input-border)", color: "var(--input-text)" }}
                  >
                    <option value={5}>5</option>
                    <option value={10}>10</option>
                    <option value={15}>15</option>
                    <option value={20}>20</option>
                    <option value="custom">Personalizado</option>
                  </select>

                  {pageSize === "custom" && (
                    <input
                      type="number"
                      min="1"
                      value={customPageSize}
                      onChange={(e) => setCustomPageSize(e.target.value)}
                      className="w-16 py-1 px-2 text-xs rounded border outline-none focus:ring-1 focus:ring-corporate-blue text-center"
                      style={{ background: "var(--input-bg)", borderColor: "var(--input-border)", color: "var(--input-text)" }}
                      placeholder="Cant."
                    />
                  )}

                  <span className="ml-2 font-medium">
                    Mostrando {startIndex + 1}-{Math.min(startIndex + actualPageSize, totalItems.length)} de {totalItems.length} negocios
                  </span>
                </div>

                {totalPages > 1 && (
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                      disabled={currentPage === 1}
                      className="p-1.5 rounded transition-all disabled:opacity-40 disabled:cursor-not-allowed border"
                      style={{ color: "var(--muted-text)", borderColor: "var(--card-border)" }}
                      title="Anterior"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    
                    {Array.from({ length: totalPages }).map((_, i) => {
                      const p = i + 1;
                      const isCurrent = p === currentPage;
                      return (
                        <button
                          key={p}
                          onClick={() => setCurrentPage(p)}
                          className={`w-7 h-7 rounded text-xs font-bold transition-all border ${
                            isCurrent 
                              ? "bg-corporate-blue text-white border-corporate-blue" 
                              : "text-slate-400 hover:text-slate-200 border-dark-border"
                          }`}
                        >
                          {p}
                        </button>
                      );
                    })}

                    <button
                      onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                      disabled={currentPage === totalPages}
                      className="p-1.5 rounded transition-all disabled:opacity-40 disabled:cursor-not-allowed border"
                      style={{ color: "var(--muted-text)", borderColor: "var(--card-border)" }}
                      title="Siguiente"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            )}
            </>
          )}
        </div>
      </div>

      {/* ── Modal Nueva Oportunidad ── */}
      {showModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className={`rounded-2xl w-full shadow-2xl animate-in zoom-in-95 duration-200 flex flex-col ${isNewCompany ? "max-w-lg max-h-[90vh] overflow-hidden" : "max-w-md overflow-visible"}`}
            style={{ background: "var(--card-bg)", border: "1px solid var(--card-border)" }}>

            <div className="flex items-center justify-between p-6 pb-4 shrink-0" style={{ borderBottom: "1px solid var(--card-border)" }}>
              <h3 className="text-xl font-semibold flex items-center gap-2" style={{ color: "var(--heading-text)" }}>
                {isNewCompany ? <><Building2 className="w-5 h-5 text-corporate-blue" />Registrar Empresa y Oportunidad</> : <><Plus className="w-5 h-5 text-corporate-blue" />Nueva Oportunidad</>}
              </h3>
              <button onClick={closeModal} className="transition-colors" style={{ color: "var(--muted-text)" }}
                onMouseEnter={e => { e.currentTarget.style.color = "var(--heading-text)"; }}
                onMouseLeave={e => { e.currentTarget.style.color = "var(--muted-text)"; }}>
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className={`flex-1 p-6 space-y-4 ${isNewCompany ? "overflow-y-auto" : "overflow-visible"}`}>

              {/* Estado 1: Buscar empresa */}
              {!selectedClient && !isNewCompany && (
                <div>
                  <label className="text-xs font-medium uppercase tracking-wider mb-1.5 block" style={{ color: "var(--muted-text)" }}>Empresa *</label>
                  <div className="relative">
                    <input type="text" value={form.company} onChange={e => { setForm({ ...form, company: e.target.value }); setShowDropdown(true); }} onFocus={() => { if (form.company.trim()) setShowDropdown(true); }} onBlur={() => setTimeout(() => setShowDropdown(false), 150)}
                      placeholder="Escribe para buscar o registrar empresa..." autoFocus
                      className="w-full rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-corporate-blue transition-all"
                      style={{ background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)" }} />
                    {showDropdown && form.company.trim() && (
                      <div className="absolute z-20 top-full left-0 right-0 mt-1 rounded-xl shadow-2xl overflow-hidden border" style={{ background: "var(--dropdown-bg)", borderColor: "var(--card-border)" }}>
                        {filteredClients.map(client => (
                          <button key={client.id} type="button" onMouseDown={() => selectClient(client)} className="w-full text-left px-4 py-2.5 transition-colors flex items-center gap-3" style={{ borderBottom: "1px solid var(--card-border)" }} onMouseEnter={e => { e.currentTarget.style.background = "var(--table-row-hover)"; }} onMouseLeave={e => { e.currentTarget.style.background = "transparent"; }}>
                            <div className="w-7 h-7 rounded-lg bg-corporate-blue/10 flex items-center justify-center shrink-0"><Building2 className="w-3.5 h-3.5 text-corporate-blue" /></div>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium truncate" style={{ color: "var(--heading-text)" }}>{client.name}</p>
                              <p className="text-xs truncate" style={{ color: "var(--muted-text)" }}>{client.industry}{client.rut ? ` · ${client.rut}` : ""}</p>
                            </div>
                          </button>
                        ))}
                        <button type="button" onMouseDown={() => { setIsNewCompany(true); setShowDropdown(false); }} className="w-full text-left px-4 py-2.5 transition-colors flex items-center gap-3" onMouseEnter={e => { e.currentTarget.style.background = "var(--table-row-hover)"; }} onMouseLeave={e => { e.currentTarget.style.background = "transparent"; }}>
                          <div className="w-7 h-7 rounded-lg bg-corporate-orange/10 flex items-center justify-center shrink-0"><Plus className="w-3.5 h-3.5 text-corporate-orange" /></div>
                          <div>
                            <p className="text-sm font-medium" style={{ color: "var(--heading-text)" }}>Registrar «{form.company}» como nueva empresa</p>
                            <p className="text-xs" style={{ color: "var(--muted-text)" }}>Completa nombre, rubro y contacto</p>
                          </div>
                        </button>
                      </div>
                    )}
                  </div>
                  {!form.company.trim() && <p className="text-xs mt-2 opacity-60" style={{ color: "var(--muted-text)" }}>Escribe para buscar entre los clientes registrados o crear un nuevo prospecto.</p>}
                </div>
              )}

              {/* Estado 2: Cliente existente */}
              {selectedClient && !isNewCompany && (
                <>
                  <div className="flex items-center gap-2 px-3 py-2 rounded-xl border bg-emerald-500/5 border-emerald-500/20">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-emerald-600 truncate">{selectedClient.name}</p>
                      {selectedClient.rut && <p className="text-xs" style={{ color: "var(--muted-text)" }}>{selectedClient.rut} · {selectedClient.industry}</p>}
                    </div>
                    <button type="button" onClick={() => { setSelectedClient(null); setForm({ ...form, company: selectedClient.name, contact: "" }); }} className="shrink-0 opacity-50 hover:opacity-100" style={{ color: "var(--muted-text)" }}><X className="w-3.5 h-3.5" /></button>
                  </div>
                  <div>
                    <label className="text-xs font-medium uppercase tracking-wider mb-1.5 block" style={{ color: "var(--muted-text)" }}>Tipo de actividad *</label>
                    <select value={form.activityType} onChange={e => setForm({ ...form, activityType: e.target.value })} className="w-full rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-corporate-blue" style={{ background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)" }}>
                      {ACTIVITY_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-medium uppercase tracking-wider mb-1.5 block" style={{ color: "var(--muted-text)" }}>Comentarios / Observaciones</label>
                    <input type="text" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} placeholder="Motivo del contacto..." className="w-full rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-corporate-blue" style={{ background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)" }} />
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs font-medium uppercase tracking-wider" style={{ color: "var(--muted-text)" }}>Contacto</label>
                      {!showNewContact && <button type="button" onClick={() => setShowNewContact(true)} className="flex items-center gap-1 text-xs font-medium text-corporate-blue hover:text-corporate-orange"><Plus className="w-3 h-3" /> Registrar nuevo</button>}
                    </div>
                    {!showNewContact ? (
                      selectedClient.contacts.length > 0 ? (
                        <select value={form.contact} onChange={e => setForm({ ...form, contact: e.target.value })} className="w-full rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-corporate-blue" style={{ background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)" }}>
                          <option value="">Sin asignar</option>
                          {selectedClient.contacts.map(c => <option key={c.id} value={c.name}>{c.name}{c.role ? ` (${c.role})` : ""}</option>)}
                        </select>
                      ) : (
                        <input type="text" value={form.contact} onChange={e => setForm({ ...form, contact: e.target.value })} placeholder="Nombre del contacto" className="w-full rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-corporate-blue" style={{ background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)" }} />
                      )
                    ) : (
                      <div className="space-y-3 p-3 rounded-xl border" style={{ borderColor: "var(--card-border)", background: "var(--badge-bg)" }}>
                        <button type="button" onClick={() => setShowNewContact(false)} className="flex items-center gap-1.5 text-xs font-medium" style={{ color: "var(--muted-text)" }} onMouseEnter={e => { e.currentTarget.style.color = "var(--heading-text)"; }} onMouseLeave={e => { e.currentTarget.style.color = "var(--muted-text)"; }}><ChevronLeft className="w-3 h-3" /> Usar contacto existente</button>
                        <div className="grid grid-cols-2 gap-3">
                          <input type="text" value={form.newContactName} onChange={e => setForm({ ...form, newContactName: e.target.value })} placeholder="Nombre *" className="rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-corporate-blue" style={{ background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)" }} />
                          <input type="text" value={form.newContactRole} onChange={e => setForm({ ...form, newContactRole: e.target.value })} placeholder="Cargo" className="rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-corporate-blue" style={{ background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)" }} />
                          <div>
                            <input type="email" value={form.newContactEmail} onChange={e => { setEmailError(""); setForm({ ...form, newContactEmail: e.target.value }); }} onBlur={() => { if (form.newContactEmail && !validateEmail(form.newContactEmail)) setEmailError("Correo inválido"); }} placeholder="usuario@dominio.com" className="w-full rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-corporate-blue" style={{ background: "var(--input-bg)", border: `1px solid ${emailError ? "#f87171" : "var(--input-border)"}`, color: "var(--input-text)" }} />
                            {emailError && <p className="text-xs mt-1 text-red-400">{emailError}</p>}
                          </div>
                          <input type="text" value={form.newContactPhone} onChange={e => setForm({ ...form, newContactPhone: formatChileanPhone(e.target.value) })} placeholder="+56 9 xxxx xxxx" className="rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-corporate-blue" style={{ background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)" }} />
                        </div>
                      </div>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs font-medium uppercase tracking-wider mb-1.5 block" style={{ color: "var(--muted-text)" }}>Fecha actividad</label>
                      <input type="date" value={form.date} onChange={e => setForm({ ...form, date: e.target.value })} className="w-full rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-corporate-blue" style={{ background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)" }} />
                    </div>
                    <div>
                      <label className="text-xs font-medium uppercase tracking-wider mb-1.5 block" style={{ color: "var(--muted-text)" }}>Asignado a</label>
                      <select value={form.assignee} onChange={e => setForm({ ...form, assignee: e.target.value })} className="w-full rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-corporate-blue" style={{ background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)" }}>
                        <option value="">Seleccionar ejecutivo</option>
                        {executors.map(exec => <option key={exec.id} value={exec.name}>{exec.name}</option>)}
                      </select>
                    </div>
                  </div>
                </>
              )}

              {/* Estado 3: Nueva empresa */}
              {isNewCompany && (
                <>
                  <button type="button" onClick={() => { setIsNewCompany(false); setShowDropdown(false); }} className="flex items-center gap-1.5 text-xs font-medium" style={{ color: "var(--muted-text)" }} onMouseEnter={e => { e.currentTarget.style.color = "var(--heading-text)"; }} onMouseLeave={e => { e.currentTarget.style.color = "var(--muted-text)"; }}><ChevronLeft className="w-3.5 h-3.5" /> Buscar otra empresa</button>
                  <div className="flex items-center gap-2"><Building2 className="w-4 h-4 text-corporate-blue shrink-0" /><span className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--heading-text)" }}>Datos de la empresa</span></div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs font-medium uppercase tracking-wider mb-1.5 block" style={{ color: "var(--muted-text)" }}>Razón Social *</label>
                      <input type="text" value={form.company} onChange={e => setForm({ ...form, company: e.target.value })} placeholder="ACME SpA" className="w-full rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-corporate-blue" style={{ background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)" }} />
                    </div>
                    <div>
                      <label className="text-xs font-medium uppercase tracking-wider mb-1.5 block" style={{ color: "var(--muted-text)" }}>RUT</label>
                      <input type="text" value={form.newRut} onChange={e => { setRutError(""); setForm({ ...form, newRut: formatRut(e.target.value) }); }} onBlur={() => { if (form.newRut && !validateRut(form.newRut)) setRutError("RUT inválido"); }} placeholder="76.xxx.xxx-x" className="w-full rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-corporate-blue" style={{ background: "var(--input-bg)", border: `1px solid ${rutError ? "#f87171" : "var(--input-border)"}`, color: "var(--input-text)" }} />
                      {rutError && <p className="text-xs mt-1 text-red-400">{rutError}</p>}
                    </div>
                  </div>
                  <div>
                    <label className="text-xs font-medium uppercase tracking-wider mb-1.5 block" style={{ color: "var(--muted-text)" }}>Rubro</label>
                    <SiiActivitySelector
                      value={form.newIndustry}
                      onChange={val => setForm({ ...form, newIndustry: val })}
                      placeholder="Seleccionar rubro del SII..."
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium uppercase tracking-wider mb-1.5 block" style={{ color: "var(--muted-text)" }}>Vehículos actuales</label>
                    <input type="number" value={form.newVehicles} onChange={e => { const v = parseInt(e.target.value, 10) || 0; setForm({ ...form, newVehicles: e.target.value, newFleetSize: v >= 99 ? "Tramo 3 — Grandes Cuentas (99+)" : v >= 6 ? "Tramo 2 (6–98)" : v >= 1 ? "Tramo 1 (1–5)" : "Sin especificar", newSize: v >= 99 ? "Gran Empresa" : v >= 6 ? "Mediana" : v >= 1 ? "Pequeña" : "Sin especificar" }); }} placeholder="0" min="0" className="w-full rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-corporate-blue" style={{ background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)" }} />
                    <p className="text-xs mt-1 opacity-60" style={{ color: "var(--muted-text)" }}>El tamaño de empresa y el tramo se calculan automáticamente.</p>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs font-medium uppercase tracking-wider mb-1.5 block" style={{ color: "var(--muted-text)" }}>Tamaño empresa</label>
                      <select value={form.newSize} onChange={e => setForm({ ...form, newSize: e.target.value })} className="w-full rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-corporate-blue" style={{ background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)" }}>
                        {["Sin especificar","Pequeña","Mediana","Gran Empresa"].map(s => <option key={s} value={s}>{s}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="text-xs font-medium uppercase tracking-wider mb-1.5 block" style={{ color: "var(--muted-text)" }}>Tramo de flota</label>
                      <select value={form.newFleetSize} onChange={e => setForm({ ...form, newFleetSize: e.target.value })} className="w-full rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-corporate-blue" style={{ background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)" }}>
                        {["Sin especificar","Tramo 1 (1–5)","Tramo 2 (6–98)","Tramo 3 — Grandes Cuentas (99+)"].map(s => <option key={s} value={s}>{s}</option>)}
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="text-xs font-medium uppercase tracking-wider mb-1.5 block" style={{ color: "var(--muted-text)" }}>Región</label>
                    <select value={form.newRegion} onChange={e => setForm({ ...form, newRegion: e.target.value, newProvince: "", newComuna: "" })} className="w-full rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-corporate-blue" style={{ background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)" }}>
                      <option value="">Seleccionar región...</option>
                      {CHILE_REGIONES.map(r => <option key={r.name} value={r.name}>{r.name}</option>)}
                    </select>
                  </div>
                  {(() => {
                    const reg = CHILE_REGIONES.find(r => r.name === form.newRegion);
                    const provs = reg?.provincias ?? [];
                    const prov = provs.find(p => p.name === form.newProvince);
                    const comunas = prov?.comunas ?? [];
                    return (
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="text-xs font-medium uppercase tracking-wider mb-1.5 block" style={{ color: "var(--muted-text)" }}>Provincia</label>
                          <select value={form.newProvince} disabled={!form.newRegion} onChange={e => setForm({ ...form, newProvince: e.target.value, newComuna: "" })} className="w-full rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-corporate-blue disabled:opacity-40" style={{ background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)" }}>
                            <option value="">Seleccionar provincia...</option>
                            {provs.map(p => <option key={p.name} value={p.name}>{p.name}</option>)}
                          </select>
                        </div>
                        <div>
                          <label className="text-xs font-medium uppercase tracking-wider mb-1.5 block" style={{ color: "var(--muted-text)" }}>Comuna</label>
                          <select value={form.newComuna} disabled={!form.newProvince} onChange={e => setForm({ ...form, newComuna: e.target.value })} className="w-full rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-corporate-blue disabled:opacity-40" style={{ background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)" }}>
                            <option value="">Seleccionar comuna...</option>
                            {comunas.map(c => <option key={c.name} value={c.name}>{c.name}</option>)}
                          </select>
                        </div>
                      </div>
                    );
                  })()}
                  <div>
                    <label className="text-xs font-medium uppercase tracking-wider mb-1.5 block" style={{ color: "var(--muted-text)" }}>Dirección</label>
                    <input type="text" value={form.newAddress} onChange={e => setForm({ ...form, newAddress: e.target.value })} placeholder="Av. Principal 123" className="w-full rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-corporate-blue" style={{ background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)" }} />
                  </div>
                  <div>
                    <label className="text-xs font-medium uppercase tracking-wider mb-1.5 block" style={{ color: "var(--muted-text)" }}>Renovación de flota cada</label>
                    <div className="grid grid-cols-[1fr_140px] gap-3">
                      <input type="number" min="1" value={form.newRenewalValue} onChange={e => setForm({ ...form, newRenewalValue: e.target.value })} placeholder="Ej: 24" className="w-full rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-corporate-blue" style={{ background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)" }} />
                      <select value={form.newRenewalUnit} onChange={e => setForm({ ...form, newRenewalUnit: e.target.value as "meses" | "años" })} className="w-full rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-corporate-blue" style={{ background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)" }}>
                        <option value="meses">Meses</option>
                        <option value="años">Años</option>
                      </select>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 pt-1"><User className="w-4 h-4 text-corporate-blue shrink-0" /><span className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--heading-text)" }}>Contacto principal</span><span className="text-xs opacity-50" style={{ color: "var(--muted-text)" }}>(opcional)</span></div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs font-medium uppercase tracking-wider mb-1.5 block" style={{ color: "var(--muted-text)" }}>Nombre</label>
                      <input type="text" value={form.newContactName} onChange={e => setForm({ ...form, newContactName: e.target.value })} placeholder="Juan Pérez" className="w-full rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-corporate-blue" style={{ background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)" }} />
                    </div>
                    <div>
                      <label className="text-xs font-medium uppercase tracking-wider mb-1.5 block" style={{ color: "var(--muted-text)" }}>Cargo</label>
                      <input type="text" value={form.newContactRole} onChange={e => setForm({ ...form, newContactRole: e.target.value })} placeholder="Jefe de Flota" className="w-full rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-corporate-blue" style={{ background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)" }} />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs font-medium uppercase tracking-wider mb-1.5 block" style={{ color: "var(--muted-text)" }}>Email</label>
                      <input type="email" value={form.newContactEmail} onChange={e => { setEmailError(""); setForm({ ...form, newContactEmail: e.target.value }); }} onBlur={() => { if (form.newContactEmail && !validateEmail(form.newContactEmail)) setEmailError("Correo inválido"); }} placeholder="usuario@dominio.com" className="w-full rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-corporate-blue" style={{ background: "var(--input-bg)", border: `1px solid ${emailError ? "#f87171" : "var(--input-border)"}`, color: "var(--input-text)" }} />
                      {emailError && <p className="text-xs mt-1 text-red-400">{emailError}</p>}
                    </div>
                    <div>
                      <label className="text-xs font-medium uppercase tracking-wider mb-1.5 block" style={{ color: "var(--muted-text)" }}>Teléfono</label>
                      <input type="text" value={form.newContactPhone} onChange={e => setForm({ ...form, newContactPhone: formatChileanPhone(e.target.value) })} placeholder="+56 9 xxxx xxxx" className="w-full rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-corporate-blue" style={{ background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)" }} />
                    </div>
                  </div>
                  <div className="flex items-center gap-2 pt-2" style={{ borderTop: "1px solid var(--card-border)" }}><Activity className="w-4 h-4 text-corporate-orange shrink-0" /><span className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--heading-text)" }}>Actividad inicial</span></div>
                  <div>
                    <label className="text-xs font-medium uppercase tracking-wider mb-1.5 block" style={{ color: "var(--muted-text)" }}>Tipo *</label>
                    <select value={form.activityType} onChange={e => setForm({ ...form, activityType: e.target.value })} className="w-full rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-corporate-blue" style={{ background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)" }}>
                      {ACTIVITY_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-medium uppercase tracking-wider mb-1.5 block" style={{ color: "var(--muted-text)" }}>Comentarios / Observaciones</label>
                    <input type="text" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} placeholder="Motivo del contacto..." className="w-full rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-corporate-blue" style={{ background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)" }} />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs font-medium uppercase tracking-wider mb-1.5 block" style={{ color: "var(--muted-text)" }}>Fecha actividad</label>
                      <input type="date" value={form.date} onChange={e => setForm({ ...form, date: e.target.value })} className="w-full rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-corporate-blue" style={{ background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)" }} />
                    </div>
                    <div>
                      <label className="text-xs font-medium uppercase tracking-wider mb-1.5 block" style={{ color: "var(--muted-text)" }}>Asignado a</label>
                      <select value={form.assignee} onChange={e => setForm({ ...form, assignee: e.target.value })} className="w-full rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-corporate-blue" style={{ background: "var(--input-bg)", border: "1px solid var(--input-border)", color: "var(--input-text)" }}>
                        <option value="">Seleccionar ejecutivo</option>
                        {executors.map(exec => <option key={exec.id} value={exec.name}>{exec.name}</option>)}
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

            <div className="p-6 pt-4 shrink-0" style={{ borderTop: "1px solid var(--card-border)" }}>
              {formError && (
                <div className="mb-3 flex items-center gap-2 px-3 py-2 rounded-lg bg-red-500/10 text-red-400 text-xs">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />{formError}
                </div>
              )}
              <div className="flex justify-end gap-3">
                <button onClick={closeModal} className="px-4 py-2 text-sm" style={{ color: "var(--muted-text)" }}>Cancelar</button>
                <button onClick={handleAdd} disabled={(!selectedClient && !isNewCompany) || (isNewCompany && !form.company.trim()) || isSubmitting}
                  className="px-5 py-2.5 bg-corporate-blue hover:bg-corporate-blueDark text-white rounded-lg font-medium transition-all disabled:opacity-50 disabled:cursor-not-allowed text-sm flex items-center gap-2">
                  {isSubmitting ? <><Loader2 className="w-4 h-4 animate-spin" />Guardando...</> : isNewCompany ? "Registrar y crear oportunidad" : "Agregar Oportunidad"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {tramitesModalOpen && (
        <CalculadoraTramitesModal
          isOpen={tramitesModalOpen}
          onClose={() => setTramitesModalOpen(false)}
        />
      )}
    </div>
  );
}
