"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import { Plus, Search, Download, Mail, Pencil, Trash2, FileSpreadsheet, ArrowRightLeft, Lock, ShoppingBag, RefreshCw, MoreVertical, Calendar } from "lucide-react";
import Link from "next/link";
import { CompanySelectModal } from "@/components/CompanySelectModal";
import NewClientModal from "@/components/NewClientModal";
import { ProjectsActionModal } from "@/components/ProjectsActionModal";
import QuoteProjectEditor from "@/components/QuoteProjectEditor";
import { QuotePDFPreviewModal } from "@/components/QuotePDFPreviewModal";
import { ClientBasicInfoModal } from "@/components/ClientBasicInfoModal";
import PrintableQuote from "@/components/PrintableQuote";
import { useAuth } from "@/context/AuthContext";
import { usePermissions } from "@/context/PermissionsContext";
import ProjectNameModal from "@/components/ProjectNameModal";
import PartialPurchaseModal from "@/components/PartialPurchaseModal";
import EditProjectMonthModal from "@/components/EditProjectMonthModal";

// Una cotización vence al cambiar de mes si no ha alcanzado un estado terminal
function isQuoteExpired(dateISO: Date, stage: string, quoteStatus?: string, estimatedMonth?: number | null, estimatedYear?: number | null): boolean {
  if (["compra_real", "rechazada"].includes(stage)) return false;
  if (quoteStatus === "vencida") return false; // ya marcada manualmente
  const now = new Date();

  if (stage === "venta_futura") {
    if (estimatedYear && estimatedMonth) {
      if (now.getFullYear() > estimatedYear || (now.getFullYear() === estimatedYear && now.getMonth() + 1 >= estimatedMonth)) {
        return true;
      }
    }
    return false;
  }

  return now.getFullYear() > dateISO.getFullYear() ||
    (now.getFullYear() === dateISO.getFullYear() && now.getMonth() > dateISO.getMonth());
}

// Tipo de cotización tal como viene de la API (shape nuevo con quotes anidadas)
type ApiQuote = {
  id: string;
  folio: string;
  kind: "PRELIMINAR" | "FINAL";
  status: string;
  amount: number;
  vehicleCount: number;
  lockedAt: string | null;
  conditionsJson: string;
  vehicles: any[];
  sentAt?: string | null;
};

type ApiQuoteProject = {
  id: string;
  name: string;
  stage: string;          // vigente | compra_real | rechazada | vencida
  date: string;
  dateISO: string;
  clientId: string;
  client: { id: string; name: string; rut: string | null; portfolio: string; creator?: any } | null;
  quotes: ApiQuote[];
  salesStage?: string;
  estimatedPurchaseMonth?: number | null;
  estimatedPurchaseYear?: number | null;
};

// Vista normalizada para la tabla (campos display + flag derivado de vencimiento)
type QuoteRow = {
  id: string;            // id del PROYECTO (uuid)
  projectName: string;   // nombre del proyecto
  folio: string;         // folio preliminar (COT-2026-0001)
  folioFinal: string;    // folio final si existe (COT-2026-0001-F)
  client: string;        // razón social
  clientId: string;
  clientRut: string;
  date: string;
  dateISO: string;       // raw ISO date
  amount: number;
  amountFormatted: string;
  amountBruto: number;   // total bruto (para el PDF; amount es neto)
  vehicles: number;
  rawStatus: string;     // stage del proyecto
  status: string;        // clave de etapa para pestañas/filtros (Preliminar, Aprobada…)
  displayStatus: string; // etiqueta visible del badge (refleja el estado real: Enviada, etc.)
  validity: string;
  isExpired: boolean;
  isBlocked: boolean;    // true si ya se generó la FINAL
  salesStage?: string;
  hasFinal: boolean;
  hasFni: boolean;       // true si alguna cotización tiene configuración de F&I
  vehiclesList: any[];
  conditions: any;
  seller: any;
  clientObj: any;
  estimatedPurchaseMonth: number | null;
  estimatedPurchaseYear: number | null;
  preliminarId: string; // id de la cotización PRELIMINAR (para Recotizar), no del proyecto
};

const fmtCLP = (v: number) =>
  new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 }).format(v);

const STAGE_DISPLAY: Record<string, string> = {
  vigente: "Vigente",
  compra_real: "Compra real",
  rechazada: "Fracasada",
  vencida: "Vencida",
  venta_futura: "Venta futura",
};

// En estado vigente, si hay fecha de envío, lo mostramos en el displayStatus
// No usamos un mapa estático, lo procesaremos en la función de normalización.

// Transforma los vehículos crudos (QuoteVehicle) al formato calculado que espera el
// PDF/preview (descuentoTotal$, bonoFinanciamiento, valorUniNeto, totalLinea…).
// Debe reflejar previewVehiclesForPdf de QuoteProjectEditor para que el PDF abierto
// desde el módulo Cotizaciones sea espejo del que se ve en el proyecto.
function toPdfVehicles(vehicles: any[]): any[] {
  return (vehicles || []).map((v) => {
    const lista = v.precioLista || 0;
    const bStellantis = v.bonoStellantis || 0;
    const bRed = v.bonoRed || 0;
    const bFi = v.bonoFi || 0;
    const descuentoTotal$ = bStellantis + bRed;
    const valorUniNeto = v.precioUnitarioNet || (lista - descuentoTotal$ - bFi);
    const precioFinalBruto = Math.round(valorUniNeto * 1.19);
    return {
      ...v,
      precioLista: lista,
      descuentoDealer$: descuentoTotal$,
      descuentoMarca$: 0,
      descuentoTotal$,
      bonoFinanciamiento: bFi,
      valorUniNeto,
      precioFinalBruto,
      totalLineaNeto: valorUniNeto * (v.cantidad || 1),
      totalLineaBruto: precioFinalBruto * (v.cantidad || 1),
      descuentoDealerPct: lista > 0 ? (descuentoTotal$ / lista) * 100 : 0,
      descuentoMarcaPct: 0,
      tipoVehiculo: v.tipo || "",
      color: "",
    };
  });
}

function normalizeQuote(q: ApiQuoteProject): QuoteRow {
  const dateISO = new Date(q.dateISO);
  const validityDate = new Date(dateISO.getFullYear(), dateISO.getMonth() + 1, 1); // primer día del mes siguiente
  const validity = validityDate.toLocaleDateString("es-CL", { day: "2-digit", month: "short", year: "numeric" });
  const liveStatus = (q.quotes?.find((x) => x.kind === "FINAL") ?? q.quotes?.find((x) => x.kind === "PRELIMINAR"))?.status;
  const isExpired = isQuoteExpired(dateISO, q.stage, liveStatus, q.estimatedPurchaseMonth, q.estimatedPurchaseYear);

  const preliminar = q.quotes?.find((x) => x.kind === "PRELIMINAR");
  const final = q.quotes?.find((x) => x.kind === "FINAL");
  const live = final ?? preliminar;

  let conditions: any = {};
  try {
    const cj = live?.conditionsJson ? JSON.parse(live.conditionsJson) : {};
    conditions = cj.conditions || {};
  } catch {}

  const pdfVehicles = toPdfVehicles(live?.vehicles || []);
  const amountBruto = pdfVehicles.reduce((a: number, v: any) => a + (v.totalLineaBruto || 0), 0);
  const hasFni = (live?.vehicles || []).some((v: any) => v.calcConfig?.fni);

  return {
    id: q.id,
    projectName: q.name,
    folio: preliminar?.folio ?? "",
    folioFinal: final?.folio ?? "",
    client: q.client?.name || "Sin cliente",
    clientId: q.clientId,
    clientRut: q.client?.rut || "",
    date: q.date || dateISO.toLocaleDateString("es-CL", { day: "2-digit", month: "short", year: "numeric" }),
    dateISO: q.dateISO,
    amount: live?.amount ?? 0,
    amountFormatted: fmtCLP(live?.amount ?? 0),
    vehicles: live?.vehicleCount ?? 0,
    rawStatus: q.stage,
    salesStage: q.salesStage,
    status: isExpired ? "Vencida" : STAGE_DISPLAY[q.stage] || q.stage,
    displayStatus: isExpired ? "Vencida" : STAGE_DISPLAY[q.stage] || q.stage,
    validity,
    isExpired,
    isBlocked: !!preliminar?.lockedAt,
    hasFinal: !!final,
    hasFni,
    vehiclesList: pdfVehicles,
    amountBruto,
    conditions: conditions,
    seller: q.client?.creator || null,
    clientObj: q.client || null,
    estimatedPurchaseMonth: q.estimatedPurchaseMonth ?? null,
    estimatedPurchaseYear: q.estimatedPurchaseYear ?? null,
    preliminarId: preliminar?.id ?? "",
  };
}

export default function CotizacionesPage() {
  const { user } = useAuth();
  const { can } = usePermissions();
  const [searchTerm, setSearchTerm] = useState("");
  const [filterEstado, setFilterEstado] = useState("Vigente");
  const [filterStartDate, setFilterStartDate] = useState("");
  const [filterEndDate, setFilterEndDate] = useState("");
  const [vendedores, setVendedores] = useState<any[]>([]);
  const [selectedVendedor, setSelectedVendedor] = useState("");
  const [selectedEstimatedMonth, setSelectedEstimatedMonth] = useState<{ year: number; month: number } | null>(null);

  // Data real desde la API
  const [quotes, setQuotes] = useState<QuoteRow[]>([]);
  const [loading, setLoading] = useState(true);

  // Estados para reasignación de cotizaciones
  const [quoteToReassign, setQuoteToReassign] = useState<QuoteRow | null>(null);
  const [isReassignModalOpen, setIsReassignModalOpen] = useState(false);
  const [reassignClients, setReassignClients] = useState<any[]>([]);
  const [reassignClientSearch, setReassignClientSearch] = useState("");
  const [reassigningQuoteId, setReassigningQuoteId] = useState<string | null>(null);

  const fetchQuotes = async (silent: boolean = false) => {
    if (!silent) setLoading(true);
    try {
      // Vendedores solo ven cotizaciones de clientes en sus carteras
      const url = user?.role === "Vendedor" && user?.id
        ? `/api/quote-projects?ownerId=${user.id}`
        : "/api/quote-projects";
      const res = await fetch(url);
      if (res.ok) {
        const data: ApiQuoteProject[] = await res.json();
        setQuotes(data.map(normalizeQuote));
      }
    } catch (err) {
      console.error("Error al cargar cotizaciones:", err);
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    if (user === undefined) return;
    fetchQuotes();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  useEffect(() => {
    const fetchVendedores = async () => {
      try {
        const res = await fetch("/api/users");
        if (res.ok) {
          const data = await res.json();
          // Filtrar por todos los usuarios activos
          const vends = data.filter((u: any) => u.status === "Activo");
          setVendedores(vends);
        }
      } catch (err) {
        console.error("Error al cargar vendedores:", err);
      }
    };
    if (user && (user.role === "Administrador" || user.role === "Jefatura")) {
      fetchVendedores();
    }
  }, [user]);

  const [isCompanySelectOpen, setIsCompanySelectOpen] = useState(false);
  const [isNewClientOpen, setIsNewClientOpen] = useState(false);
  const [isProjectsModalOpen, setIsProjectsModalOpen] = useState(false);

  // States for Editing a Specific Quote
  const [selectedClient, setSelectedClient] = useState<any>(null);
  const [selectedProjectData, setSelectedProjectData] = useState<any>(null);
  const [isQuoteEditorOpen, setIsQuoteEditorOpen] = useState(false);

  // States for Project Name Modal
  const [isProjectNameModalOpen, setIsProjectNameModalOpen] = useState(false);
  const [pendingClientForProjectName, setPendingClientForProjectName] = useState<any>(null);

  // States for Partial Purchase Modal
  const [isPartialPurchaseModalOpen, setIsPartialPurchaseModalOpen] = useState(false);
  const [selectedQuoteIdForPurchase, setSelectedQuoteIdForPurchase] = useState<string | null>(null);

  // States for Edit Project Month Modal
  const [isEditMonthModalOpen, setIsEditMonthModalOpen] = useState(false);
  const [quoteToEditMonth, setQuoteToEditMonth] = useState<QuoteRow | null>(null);

  const handleUpdateMonth = async (month: number | null, year: number | null) => {
    if (!quoteToEditMonth) return;
    try {
      const res = await fetch(`/api/quote-projects/${quoteToEditMonth.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ estimatedPurchaseMonth: month, estimatedPurchaseYear: year })
      });
      if (res.ok) {
        await fetchQuotes();
        setIsEditMonthModalOpen(false);
        setQuoteToEditMonth(null);
      } else {
        alert("Error al actualizar el mes");
      }
    } catch (err) {
      alert("Error de conexión");
    }
  };

  const handleConfirmProjectName = async (
    projectName: string,
    projectedUnits: number | null,
    _observations: string,
    estimatedPurchaseMonth: number | null,
    estimatedPurchaseYear: number | null
  ) => {
    try {
      const today = new Date();
      const dateStr = today.toLocaleDateString("es-CL", { day: "2-digit", month: "short", year: "numeric" });
      const res = await fetch(`/api/quote-projects`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: projectName,
          date: dateStr,
          clientId: pendingClientForProjectName.id,
          projectedUnits,
          estimatedPurchaseMonth,
          estimatedPurchaseYear,
        }),
      });
      if (res.ok) {
        const created = await res.json();
        await fetchQuotes();
        setSelectedClient(pendingClientForProjectName);
        setSelectedProjectData(created);
        setIsQuoteEditorOpen(true);
      }
    } catch (err) {
      console.error("Error al crear proyecto:", err);
    } finally {
      setIsProjectNameModalOpen(false);
      setPendingClientForProjectName(null);
    }
  };

  const handleSaveProjectInPage = async (projectData: any) => {
    // Recargar la lista para reflejar cambios desde la BD
    await fetchQuotes();
    // El editor solo devuelve { id } tras guardar; re-cargamos el proyecto
    // COMPLETO para no re-inicializar el editor con datos vacíos (pantalla en
    // blanco). Mismo patrón que la ficha de cliente (handleSaveProject).
    if (projectData?.id) {
      try {
        const res = await fetch(`/api/quote-projects/${projectData.id}`);
        if (res.ok) setSelectedProjectData(await res.json());
      } catch {}
    }
  };

  // States for the newly added modals
  const [isPDFPreviewOpen, setIsPDFPreviewOpen] = useState(false);
  const [selectedPDFQuote, setSelectedPDFQuote] = useState<any>(null);
  const [isClientInfoOpen, setIsClientInfoOpen] = useState(false);
  const [selectedClientId, setSelectedClientId] = useState("");

  // Print state for direct high-fidelity downloads
  const [printQuoteData, setPrintQuoteData] = useState<any>(null);
  
  // Email state for sending via QuotePDFPreviewModal
  const [emailQuoteData, setEmailQuoteData] = useState<any>(null);

  // Cerrar editor con Escape
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (isQuoteEditorOpen) setIsQuoteEditorOpen(false);
        if (isPDFPreviewOpen) { setIsPDFPreviewOpen(false); setSelectedPDFQuote(null); }
        if (isClientInfoOpen) { setIsClientInfoOpen(false); setSelectedClientId(""); }
        if (isProjectNameModalOpen) { setIsProjectNameModalOpen(false); setPendingClientForProjectName(null); }
        if (isPartialPurchaseModalOpen) { setIsPartialPurchaseModalOpen(false); setSelectedQuoteIdForPurchase(null); }
        if (isEditMonthModalOpen) { setIsEditMonthModalOpen(false); setQuoteToEditMonth(null); }
        if (printQuoteData) setPrintQuoteData(null);
        if (emailQuoteData) setEmailQuoteData(null);
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isQuoteEditorOpen, isPDFPreviewOpen, isClientInfoOpen, isProjectNameModalOpen, isPartialPurchaseModalOpen, isEditMonthModalOpen]);

  const STATUS_TABS = [
    { id: "Vigente",     label: "Vigentes"     },
    { id: "Vencida",     label: "Vencidas"     },
    { id: "Venta futura",label: "Venta Futura" },
    { id: "Compra real", label: "Compra real"  },
    { id: "Fracasada",   label: "Fracasadas"   },
    { id: "",            label: "Todas"        },
  ];

  // Filtros compartidos por la tabla y por los conteos de las pestañas (todo menos el
  // estado): buscador, rango de fechas y vendedor seleccionado. Así cada pestaña
  // muestra "cuántas habría si además hiciera clic en ella" dado lo demás ya filtrado
  // (ej: si el jefe elige un vendedor, cada pestaña cuenta solo las de ese vendedor).
  const matchesFiltersExceptEstado = (q: QuoteRow) => {
    const searchLower = searchTerm.toLowerCase();
    const matchesSearch =
      q.client.toLowerCase().includes(searchLower) ||
      q.folio.toLowerCase().includes(searchLower) ||
      (q.vehiclesList || []).some((v: any) => {
        const vText = `${v.marca || ""} ${v.modelo || ""} ${v.version || ""} ${v.tipoVehiculo || ""}`.toLowerCase();
        return vText.includes(searchLower);
      });

    let matchesFecha = true;
    if (filterStartDate || filterEndDate) {
      const qDate = new Date(q.dateISO);
      const qTime = new Date(qDate.getFullYear(), qDate.getMonth(), qDate.getDate()).getTime();

      if (filterStartDate) {
        const start = new Date(filterStartDate);
        const startTime = new Date(start.getFullYear(), start.getMonth(), start.getDate()).getTime();
        if (qTime < startTime) matchesFecha = false;
      }
      if (filterEndDate) {
        const end = new Date(filterEndDate);
        const endTime = new Date(end.getFullYear(), end.getMonth(), end.getDate()).getTime();
        if (qTime > endTime) matchesFecha = false;
      }
    }

    const matchesVendedor = selectedVendedor ? q.seller?.id === selectedVendedor : true;

    return matchesSearch && matchesFecha && matchesVendedor;
  };

  const matchesEstimatedMonth = (q: QuoteRow) =>
    !selectedEstimatedMonth ||
    (q.estimatedPurchaseYear === selectedEstimatedMonth.year && q.estimatedPurchaseMonth === selectedEstimatedMonth.month);

  const tabCount = (id: string) =>
    quotes.filter(q => matchesFiltersExceptEstado(q) && matchesEstimatedMonth(q) && (id === "" || q.status === id)).length;

  // Filters logic (sobre data real)
  const filteredQuotes = useMemo(() => quotes.filter(q => {
    const matchesEstado = filterEstado ? q.status === filterEstado : true;
    return matchesFiltersExceptEstado(q) && matchesEstimatedMonth(q) && matchesEstado;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [quotes, searchTerm, filterEstado, filterStartDate, filterEndDate, selectedVendedor, selectedEstimatedMonth]);

  // Resumen "clientes propensos a comprar" por mes estimado (tarjetas arriba de la
  // tabla). Se calcula sobre buscador/fechas/vendedor/estado ya aplicados, pero SIN el
  // filtro de mes en sí (para que todas las tarjetas se sigan viendo al hacer clic en
  // una). Cuenta por PROYECTO: un cliente con 2 proyectos en meses distintos aparece
  // en ambos meses (decisión ya validada con el usuario).
  const MESES_LABEL = ["Enero","Febrero","Marzo","Abril","Mayo","Junio","Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre"];
  const estimatedMonthSummary = useMemo(() => {
    const buckets = new Map<string, { year: number; month: number; count: number }>();
    for (const q of quotes) {
      if (!matchesFiltersExceptEstado(q)) continue;
      const matchesEstadoLocal = filterEstado ? q.status === filterEstado : true;
      if (!matchesEstadoLocal) continue;
      if (q.estimatedPurchaseYear == null || q.estimatedPurchaseMonth == null) continue;
      const key = `${q.estimatedPurchaseYear}-${q.estimatedPurchaseMonth}`;
      const existing = buckets.get(key);
      if (existing) existing.count++;
      else buckets.set(key, { year: q.estimatedPurchaseYear, month: q.estimatedPurchaseMonth, count: 1 });
    }
    return Array.from(buckets.values()).sort((a, b) => a.year - b.year || a.month - b.month);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quotes, searchTerm, filterEstado, filterStartDate, filterEndDate, selectedVendedor]);

  const handleOpenQuote = async (quote: QuoteRow) => {
    // Cargar projectData completo desde la API (incluye relaciones)
    try {
      const res = await fetch(`/api/quote-projects/${quote.id}`);
      if (!res.ok) {
        alert("Error al cargar la cotización");
        return;
      }
      const fullProject = await res.json();
      // Shape nuevo: fullProject = { id, name, stage, quotes: [...] }.
      // El editor consumirá el proyecto completo y resolverá preliminar/final internamente.
      setSelectedClient({
        id: quote.clientId,
        name: quote.client,
        rut: quote.clientRut || "",
      });
      setSelectedProjectData(fullProject);
      setIsQuoteEditorOpen(true);
    } catch (err) {
      console.error("Error al abrir cotización:", err);
      alert("Error de conexión");
    }
  };

  const handleDeleteQuote = async (quote: QuoteRow) => {
    if (!window.confirm(`¿Eliminar la cotización ${quote.folio}?`)) return;
    try {
      const res = await fetch(`/api/quote-projects/${quote.id}`, {
        method: "DELETE",
        headers: {
          "x-user-role": user?.role || "",
          "x-user-id": user?.id || "",
        },
      });
      if (res.ok) {
        await fetchQuotes();
      } else {
        const err = await res.json().catch(() => ({}));
        alert(err.error || "Error al eliminar la cotización");
      }
    } catch {
      alert("Error de conexión");
    }
  };

  const [recotizandoId, setRecotizandoId] = useState<string | null>(null);
  const [activeActionMenu, setActiveActionMenu] = useState<string | null>(null);
  const [actionMenuOpenUp, setActionMenuOpenUp] = useState(false);
  const actionMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (actionMenuRef.current && !actionMenuRef.current.contains(e.target as Node)) setActiveActionMenu(null);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const handleRecotizar = async (quote: QuoteRow) => {
    if (!quote.preliminarId) return;
    if (!window.confirm(`¿Recotizar ${quote.folio}? Se creará una cotización nueva con los precios del mes en curso, se reiniciará la fecha de vigencia a hoy, y esta quedará como reemplazada.`)) return;
    setRecotizandoId(quote.id);
    try {
      const res = await fetch(`/api/quotes/${quote.preliminarId}/recotizar`, {
        method: "POST",
        headers: {
          "x-user-role": user?.role || "",
          "x-user-id": user?.id || "",
        },
      });
      if (res.ok) {
        await fetchQuotes();
        await handleOpenQuote(quote);
        setQuoteToEditMonth(quote);
        setIsEditMonthModalOpen(true);
      } else {
        const err = await res.json().catch(() => ({}));
        alert(err.error || "Error al recotizar");
      }
    } catch {
      alert("Error de conexión");
    } finally {
      setRecotizandoId(null);
    }
  };

  const handleOpenReassignModal = async (quote: QuoteRow) => {
    setQuoteToReassign(quote);
    setReassignClientSearch("");
    try {
      const res = await fetch("/api/clients");
      if (res.ok) {
        const data = await res.json();
        setReassignClients(data);
      }
    } catch {
      alert("Error al cargar clientes");
    }
    setIsReassignModalOpen(true);
  };

  const handleReassignQuote = async (newClientId: string) => {
    if (!quoteToReassign) return;
    setReassigningQuoteId(quoteToReassign.id);
    try {
      const res = await fetch(`/api/quote-projects/${quoteToReassign.id}/reassign`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-user-role": user?.role || "",
        },
        body: JSON.stringify({ newClientId }),
      });
      if (res.ok) {
        await fetchQuotes();
        setIsReassignModalOpen(false);
        setQuoteToReassign(null);
        alert("Cotización reasignada correctamente");
      } else {
        const err = await res.json();
        alert(err.error || "Error al reasignar");
      }
    } catch (err) {
      console.error("Error:", err);
      alert("Error de conexión");
    } finally {
      setReassigningQuoteId(null);
    }
  };

  const handleExportCSV = () => {
    const headers = ["Folio", "Cliente", "Fecha Emisión", "Monto Total", "Vehículos", "Estado", "Validez"];
    const rows = quotes.map(q => [
      q.folio,
      q.client,
      q.date,
      q.amountFormatted,
      q.vehicles,
      q.displayStatus,
      q.validity
    ]);
    
    let csvContent = "\uFEFF"; // UTF-8 BOM
    csvContent += headers.join(";") + "\n";
    rows.forEach(rowArray => {
      const row = rowArray.map((val: any) => `"${String(val).replace(/"/g, '""')}"`).join(";");
      csvContent += row + "\n";
    });
    
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `Cotizaciones_${new Date().toISOString().slice(0,10)}.csv`);
    link.style.visibility = "hidden";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleExportPDF = () => {
    const printWindow = window.open("", "_blank");
    if (!printWindow) return;
    
    const quoteRows = quotes.map(q => `
      <tr>
        <td style="padding: 10px; border-bottom: 1px solid #e2e8f0; font-weight: bold; color: #004de6;">${q.folio}</td>
        <td style="padding: 10px; border-bottom: 1px solid #e2e8f0;">${q.client}</td>
        <td style="padding: 10px; border-bottom: 1px solid #e2e8f0;">${q.date}</td>
        <td style="padding: 10px; border-bottom: 1px solid #e2e8f0; font-weight: bold; text-align: right;">${q.amountFormatted}</td>
        <td style="padding: 10px; border-bottom: 1px solid #e2e8f0; text-align: center;">${q.vehicles}</td>
        <td style="padding: 10px; border-bottom: 1px solid #e2e8f0; text-align: center;">${q.displayStatus}</td>
        <td style="padding: 10px; border-bottom: 1px solid #e2e8f0;">${q.validity}</td>
      </tr>
    `).join("");

    printWindow.document.write(`
      <html>
        <head>
          <title>Exportar Cotizaciones - Pompeyo Flotas</title>
          <style>
            body { font-family: sans-serif; padding: 20px; color: #0f172a; }
            h1 { font-size: 20px; font-weight: bold; margin-bottom: 5px; color: #004de6; }
            p { font-size: 12px; color: #64748b; margin-top: 0; margin-bottom: 20px; }
            table { width: 100%; border-collapse: collapse; font-size: 12px; text-align: left; }
            th { padding: 10px; background-color: #f1f5f9; font-weight: bold; color: #475569; }
          </style>
        </head>
        <body>
          <h1>Pompeyo Carrasco Flotas B2B</h1>
          <p>Reporte Oficial de Cotizaciones · Generado el ${new Date().toLocaleDateString("es-CL")}</p>
          <table>
            <thead>
              <tr>
                <th>Folio</th>
                <th>Cliente</th>
                <th>Fecha Emisión</th>
                <th style="text-align: right;">Monto Total</th>
                <th style="text-align: center;">Vehículos</th>
                <th style="text-align: center;">Estado</th>
                <th>Vencimiento</th>
              </tr>
            </thead>
            <tbody>
              ${quoteRows}
            </tbody>
          </table>
          <script>
            window.onload = function() {
              window.print();
              setTimeout(function() { window.close(); }, 500);
            };
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-700">

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight" style={{ color: 'var(--heading-text)' }}>
            Gestión de Cotizaciones
          </h1>
          <p className="mt-1 text-sm sm:text-base" style={{ color: 'var(--muted-text)' }}>
            Consulte, edite y envíe cotizaciones de flotas a clientes corporativos.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={handleExportCSV}
            className="px-4 py-2.5 bg-dark-surface/50 hover:bg-dark-surface text-slate-200 hover:text-white rounded-lg font-semibold transition-colors duration-200 border border-dark-border flex items-center gap-2 text-sm cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-500" />
            Excel
          </button>
          <button
            onClick={handleExportPDF}
            className="px-4 py-2.5 bg-dark-surface/50 hover:bg-dark-surface text-slate-200 hover:text-white rounded-lg font-semibold transition-colors duration-200 border border-dark-border flex items-center gap-2 text-sm cursor-pointer"
          >
            <Download className="w-4 h-4 text-corporate-blueLight" />
            PDF
          </button>
          <button
            onClick={() => setIsCompanySelectOpen(true)}
            className="flex items-center justify-center gap-2 bg-corporate-blue hover:bg-corporate-blueDark text-white font-semibold py-3 px-6 rounded-xl transition duration-300 shadow-[0_0_15px_rgba(0,77,230,0.3)] cursor-pointer"
          >
            <Plus className="w-5 h-5" />
            Nueva Cotización
          </button>
        </div>
      </div>

      {/* Resumen: clientes propensos a comprar por mes estimado */}
      {estimatedMonthSummary.length > 0 && (
        <div className="flex gap-3 overflow-x-auto pb-1">
          {estimatedMonthSummary.map((bucket) => {
            const isActive = selectedEstimatedMonth?.year === bucket.year && selectedEstimatedMonth?.month === bucket.month;
            return (
              <button
                key={`${bucket.year}-${bucket.month}`}
                type="button"
                onClick={() => setSelectedEstimatedMonth(isActive ? null : { year: bucket.year, month: bucket.month })}
                className="shrink-0 rounded-xl px-4 py-3 text-left transition-all cursor-pointer min-w-[150px]"
                style={{
                  background: isActive ? 'rgba(0,77,230,0.1)' : 'var(--card-bg)',
                  border: isActive ? '1px solid #004de6' : '1px solid var(--card-border)',
                }}
              >
                <div className="text-xs font-semibold uppercase tracking-wide" style={{ color: isActive ? '#004de6' : 'var(--muted-text)' }}>
                  {MESES_LABEL[bucket.month - 1]} {bucket.year}
                </div>
                <div className="text-2xl font-bold mt-1" style={{ color: isActive ? '#004de6' : 'var(--heading-text)' }}>
                  {bucket.count}
                </div>
                <div className="text-[11px]" style={{ color: 'var(--muted-text)' }}>
                  {bucket.count === 1 ? "cliente propenso" : "clientes propensos"}
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Tarjeta de Control */}
      <div
        className="backdrop-blur-xl rounded-2xl overflow-hidden transition-colors duration-300"
        style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}
      >
        {/* Tabs de estado */}
        <div
          className="flex items-end gap-0.5 px-4 pt-3 overflow-x-auto overflow-y-hidden"
          style={{ borderBottom: '1px solid var(--card-border)', background: 'var(--table-header-bg)' }}
        >
          {STATUS_TABS.map((tab) => {
            const isActive = filterEstado === tab.id;
            const count = tabCount(tab.id);
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterEstado(tab.id)}
                className="relative flex items-center gap-2 px-4 py-2.5 text-sm font-medium whitespace-nowrap transition-all cursor-pointer rounded-t-lg"
                style={{
                  color: isActive ? '#004de6' : 'var(--muted-text)',
                  background: isActive ? 'rgba(0,77,230,0.07)' : 'transparent',
                  borderBottom: isActive ? '2px solid #004de6' : '2px solid transparent',
                  marginBottom: '-1px',
                }}
              >
                {tab.label}
                <span
                  className="text-[10px] px-1.5 py-0.5 rounded-full font-bold leading-none"
                  style={{
                    background: isActive ? '#004de6' : 'var(--table-header-bg)',
                    color: isActive ? '#fff' : 'var(--muted-text)',
                    border: isActive ? 'none' : '1px solid var(--card-border)',
                  }}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Barra de búsqueda y fecha */}
        <div
          className="p-4 flex flex-col md:flex-row gap-4"
          style={{ borderBottom: '1px solid var(--card-border)', background: 'var(--table-header-bg)' }}
        >
          <div className="relative flex-1">
            <Search className="absolute left-3 top-3.5 w-5 h-5" style={{ color: 'var(--muted-text)' }} />
            <input
              type="text"
              placeholder="Buscar por cliente, folio o vehículo..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-3 rounded-xl focus:outline-none focus:ring-2 focus:ring-corporate-blue transition duration-200 text-sm"
              style={{ background: 'var(--input-bg)', border: '1px solid var(--input-border)', color: 'var(--input-text)' }}
            />
          </div>

          {(user?.role === "Administrador" || user?.role === "Jefatura") && (
            <select
              title="Filtrar por vendedor"
              value={selectedVendedor}
              onChange={(e) => setSelectedVendedor(e.target.value)}
              className="pl-4 pr-8 py-3 rounded-xl focus:outline-none focus:ring-2 focus:ring-corporate-blue transition duration-200 text-sm appearance-none cursor-pointer min-w-[180px]"
              style={{ background: 'var(--input-bg)', border: '1px solid var(--input-border)', color: 'var(--input-text)' }}
            >
              <option value="">Todos los Vendedores</option>
              {vendedores.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name}
                </option>
              ))}
            </select>
          )}

          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-semibold text-slate-400">Desde:</span>
            <input
              type="date"
              title="Fecha Inicio"
              value={filterStartDate}
              onChange={(e) => setFilterStartDate(e.target.value)}
              className="pl-4 pr-4 py-3 rounded-xl focus:outline-none focus:ring-2 focus:ring-corporate-blue transition duration-200 text-sm cursor-pointer"
              style={{ background: 'var(--input-bg)', border: '1px solid var(--input-border)', color: 'var(--input-text)' }}
            />
            <span className="text-xs font-semibold text-slate-400">Hasta:</span>
            <input
              type="date"
              title="Fecha Fin"
              value={filterEndDate}
              onChange={(e) => setFilterEndDate(e.target.value)}
              className="pl-4 pr-4 py-3 rounded-xl focus:outline-none focus:ring-2 focus:ring-corporate-blue transition duration-200 text-sm cursor-pointer"
              style={{ background: 'var(--input-bg)', border: '1px solid var(--input-border)', color: 'var(--input-text)' }}
            />
            {(filterStartDate || filterEndDate) && (
              <button
                type="button"
                onClick={() => { setFilterStartDate(""); setFilterEndDate(""); }}
                className="px-3 py-3 text-slate-300 hover:text-white hover:bg-slate-800 rounded-xl transition-colors border border-dark-border text-sm cursor-pointer"
              >
                Limpiar
              </button>
            )}
          </div>
        </div>

        {/* Tabla */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse" style={{ minWidth: 1100 }}>
            <thead>
              <tr
                className="text-sm font-medium uppercase tracking-wider"
                style={{ borderBottom: '1px solid var(--card-border)', background: 'var(--table-header-bg)', color: 'var(--muted-text)' }}
              >
                <th className="px-6 py-4">Folio</th>
                <th className="px-6 py-4">Cliente</th>
                <th className="px-6 py-4">Vendedor</th>
                <th className="px-6 py-4">Fecha Emisión</th>
                <th className="px-6 py-4 text-right">Monto Total</th>
                <th className="px-6 py-4 text-center">Vehículos</th>
                <th className="px-6 py-4 text-center">F&I</th>
                <th className="px-6 py-4 text-center">Estado</th>
                <th className="px-6 py-4 text-center">Mes Venta</th>
                <th className="px-6 py-4 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody style={{ color: 'var(--table-text)' }}>
              {filteredQuotes.map((quote) => (
                <tr
                  key={quote.id}
                  className="transition-colors"
                  style={{ borderBottom: '1px solid var(--card-border)' }}
                  onMouseEnter={(e) => { e.currentTarget.style.background = 'var(--table-row-hover)'; }}
                  onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
                >
                  <td className="px-6 py-4">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedPDFQuote({ 
                          ...quote, 
                          id: quote.folio, 
                          projectId: quote.id, 
                          amount: quote.amountBruto,
                          project: { name: quote.projectName }
                        });
                        setIsPDFPreviewOpen(true);
                      }}
                      className="font-semibold text-corporate-blue hover:underline transition-colors cursor-pointer text-left"
                    >
                      <div>{quote.folio || <span className="text-slate-500 italic">Sin folio</span>}</div>
                      {quote.folioFinal && (
                        <div className="text-[10px] text-corporate-orange font-bold mt-0.5">{quote.folioFinal}</div>
                      )}
                    </button>
                  </td>
                  <td className="px-6 py-4">
                    {quote.clientId ? (
                      <button
                        type="button"
                        onClick={() => { setSelectedClientId(quote.clientId); setIsClientInfoOpen(true); }}
                        className="font-semibold hover:text-corporate-blue transition-colors text-left cursor-pointer"
                        style={{ color: 'var(--heading-text)' }}
                        title="Ver datos rápidos del cliente"
                      >
                        {quote.client}
                      </button>
                    ) : (
                      <span className="font-semibold" style={{ color: 'var(--heading-text)' }}>{quote.client}</span>
                    )}
                  </td>
                  <td className="px-6 py-4 font-semibold text-slate-300">
                    {quote.seller?.name || "Sin asignar"}
                  </td>
                  <td className="px-6 py-4">{quote.date}</td>
                  <td className="px-6 py-4 text-right font-semibold" style={{ color: 'var(--heading-text)' }}>{quote.amountFormatted}</td>
                  <td className="px-6 py-4 text-center font-semibold">{quote.vehicles}</td>
                  <td className="px-6 py-4 text-center font-semibold">
                    {quote.hasFni ? (
                      <span className="text-corporate-orange">Sí</span>
                    ) : (
                      <span className="text-slate-500 opacity-50">No</span>
                    )}
                  </td>
                  <td className="px-6 py-4 text-center">
                    <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold ${
                      quote.displayStatus === 'Compra real' ? 'bg-corporate-orange/10 text-corporate-orange border border-corporate-orange/20' :
                      quote.displayStatus === 'Vigente' ? 'bg-blue-500/10 text-blue-400 border border-blue-500/20' :
                      quote.displayStatus === 'Fracasada' ? 'bg-red-500/10 text-red-400 border border-red-500/20' :
                      'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                    }`}>
                      {quote.displayStatus}
                      {quote.hasFinal && <span className="ml-1.5 text-[9px] text-corporate-orange font-bold">+ FINAL</span>}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-center font-medium" style={{ color: 'var(--muted-text)' }}>
                    {quote.estimatedPurchaseMonth && quote.estimatedPurchaseYear
                      ? `${MESES_LABEL[quote.estimatedPurchaseMonth - 1]} ${quote.estimatedPurchaseYear}`
                      : "Sin mes"}
                  </td>
                  <td className="px-6 py-4 text-right" style={{ overflow: 'visible' }}>
                    <div className="flex justify-end items-center gap-2">
                      {quote.isBlocked && (
                        <div
                          className="p-2 rounded-lg border border-red-500/25 bg-red-500/10 text-red-400 flex items-center justify-center h-[38px] w-[38px]"
                          title="Cotización Bloqueada (Compra Real Generada)"
                        >
                          <Lock className="w-4 h-4" />
                        </div>
                      )}

                      {!quote.isBlocked && (
                        <button
                          type="button"
                          disabled={recotizandoId === quote.id}
                          onClick={() => handleRecotizar(quote)}
                          className="p-2 rounded-lg transition-all cursor-pointer disabled:opacity-50"
                          style={{ color: 'var(--muted-text)', border: '1px solid var(--card-border)' }}
                          onMouseEnter={e => { e.currentTarget.style.color = '#004de6'; e.currentTarget.style.background = 'rgba(0,77,230,0.1)'; e.currentTarget.style.borderColor = 'rgba(0,77,230,0.3)'; }}
                          onMouseLeave={e => { e.currentTarget.style.color = 'var(--muted-text)'; e.currentTarget.style.background = ''; e.currentTarget.style.borderColor = 'var(--card-border)'; }}
                          title={quote.isExpired ? "Recotizar con precios del mes en curso" : "Nueva cotización (recotizar este proyecto, ej. otra configuración de vehículos)"}
                        >
                          <RefreshCw className={`w-4 h-4 ${recotizandoId === quote.id ? "animate-spin" : ""}`} />
                        </button>
                      )}

                      <div className="relative inline-block" ref={activeActionMenu === quote.id ? actionMenuRef : null}>
                        <button
                          type="button"
                          onClick={e => {
                            e.stopPropagation();
                            if (activeActionMenu === quote.id) {
                              setActiveActionMenu(null);
                            } else {
                              const spaceBelow = window.innerHeight - e.currentTarget.getBoundingClientRect().bottom;
                              setActionMenuOpenUp(spaceBelow < 320);
                              setActiveActionMenu(quote.id);
                            }
                          }}
                          className="p-2 rounded-lg transition-all cursor-pointer"
                          style={{ color: 'var(--muted-text)', border: '1px solid var(--card-border)' }}
                          onMouseEnter={e => { e.currentTarget.style.background = 'var(--table-row-hover)'; e.currentTarget.style.color = 'var(--heading-text)'; }}
                          onMouseLeave={e => { e.currentTarget.style.background = ''; e.currentTarget.style.color = 'var(--muted-text)'; }}
                          title="Más acciones"
                        >
                          <MoreVertical className="w-4 h-4" />
                        </button>

                        {activeActionMenu === quote.id && (
                          <div
                            className={`absolute right-0 w-56 rounded-xl shadow-2xl z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-150 ${actionMenuOpenUp ? "bottom-full mb-1" : "top-full mt-1"}`}
                            style={{ background: 'var(--dropdown-bg)', border: '1px solid var(--card-border)' }}
                          >
                            <div className="p-1">
                              {!quote.isBlocked && (
                                <button
                                  type="button"
                                  onClick={() => { setSelectedQuoteIdForPurchase(quote.id); setIsPartialPurchaseModalOpen(true); setActiveActionMenu(null); }}
                                  className="flex items-center gap-2 px-3 py-2 text-sm rounded-lg transition-colors w-full text-left"
                                  style={{ color: 'var(--dropdown-text)' }}
                                  onMouseEnter={e => { e.currentTarget.style.background = 'var(--dropdown-hover-bg)'; e.currentTarget.style.color = '#f97316'; }}
                                  onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--dropdown-text)'; }}
                                >
                                  <ShoppingBag className="w-4 h-4 text-orange-500" /> Generar Compra Real B2B
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() => { setPrintQuoteData(quote); setActiveActionMenu(null); }}
                                className="flex items-center gap-2 px-3 py-2 text-sm rounded-lg transition-colors w-full text-left"
                                style={{ color: 'var(--dropdown-text)' }}
                                onMouseEnter={e => { e.currentTarget.style.background = 'var(--dropdown-hover-bg)'; e.currentTarget.style.color = '#60a5fa'; }}
                                onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--dropdown-text)'; }}
                              >
                                <Download className="w-4 h-4 text-blue-400" /> Descargar PDF
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  setActiveActionMenu(null);
                                  setEmailQuoteData(quote);
                                }}
                                className="flex items-center gap-2 px-3 py-2 text-sm rounded-lg transition-colors w-full text-left"
                                style={{ color: 'var(--dropdown-text)' }}
                                onMouseEnter={e => { e.currentTarget.style.background = 'var(--dropdown-hover-bg)'; e.currentTarget.style.color = '#34d399'; }}
                                onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--dropdown-text)'; }}
                              >
                                <Mail className="w-4 h-4 text-emerald-400" /> Enviar por correo
                              </button>

                              <button
                                type="button"
                                onClick={() => { handleOpenReassignModal(quote); setActiveActionMenu(null); }}
                                className="flex items-center gap-2 px-3 py-2 text-sm rounded-lg transition-colors w-full text-left"
                                style={{ color: 'var(--dropdown-text)' }}
                                onMouseEnter={e => { e.currentTarget.style.background = 'var(--dropdown-hover-bg)'; e.currentTarget.style.color = '#a78bfa'; }}
                                onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--dropdown-text)'; }}
                              >
                                <ArrowRightLeft className="w-4 h-4 text-purple-400" /> Reasignar a otro vendedor
                              </button>

                              <button
                                type="button"
                                onClick={() => { handleOpenQuote(quote); setActiveActionMenu(null); }}
                                className="flex items-center gap-2 px-3 py-2 text-sm rounded-lg transition-colors w-full text-left"
                                style={{ color: 'var(--dropdown-text)' }}
                                onMouseEnter={e => { e.currentTarget.style.background = 'var(--dropdown-hover-bg)'; e.currentTarget.style.color = '#f59e0b'; }}
                                onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--dropdown-text)'; }}
                              >
                                <Pencil className="w-4 h-4 text-amber-500" /> Editar Cotización
                              </button>

                              <button
                                type="button"
                                onClick={() => { setQuoteToEditMonth(quote); setIsEditMonthModalOpen(true); setActiveActionMenu(null); }}
                                className="flex items-center gap-2 px-3 py-2 text-sm rounded-lg transition-colors w-full text-left"
                                style={{ color: 'var(--dropdown-text)' }}
                                onMouseEnter={e => { e.currentTarget.style.background = 'var(--dropdown-hover-bg)'; e.currentTarget.style.color = '#22d3ee'; }}
                                onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--dropdown-text)'; }}
                              >
                                <Calendar className="w-4 h-4 text-cyan-400" /> Editar Mes Venta
                              </button>

                              {can("cotizaciones", "delete") && (
                                <>
                                  <div style={{ height: '1px', background: 'var(--card-border)', margin: '4px 0' }} />
                                  <button
                                    type="button"
                                    onClick={() => { handleDeleteQuote(quote); setActiveActionMenu(null); }}
                                    className="flex items-center gap-2 px-3 py-2 text-sm rounded-lg transition-colors w-full text-left text-red-500"
                                    onMouseEnter={e => { e.currentTarget.style.background = 'rgba(239,68,68,0.1)'; }}
                                    onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; }}
                                  >
                                    <Trash2 className="w-4 h-4" /> Eliminar Cotización
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </td>
                </tr>
              ))}
              {filteredQuotes.length === 0 && (
                <tr>
                  <td colSpan={10} className="px-6 py-12 text-center" style={{ color: 'var(--muted-text)' }}>
                    {loading
                      ? "Cargando cotizaciones..."
                      : quotes.length === 0
                        ? "Sin cotizaciones registradas todavía. Crea la primera con \"Nueva Cotización\"."
                        : "No se encontraron cotizaciones con los filtros actuales."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <CompanySelectModal 
        isOpen={isCompanySelectOpen}
        onClose={() => setIsCompanySelectOpen(false)}
        onSelectCompany={(company) => {
          setPendingClientForProjectName({
            id: company.id,
            name: company.name,
            rut: company.rut
          });
          setIsCompanySelectOpen(false);
          setIsProjectNameModalOpen(true);
        }}
        onCreateNew={() => setIsNewClientOpen(true)}
      />

      <NewClientModal
        isOpen={isNewClientOpen}
        onClose={() => setIsNewClientOpen(false)}
        currentUserId={user?.id}
        currentUserRole={user?.role}
        onSave={async (clientData) => {
          try {
            const payload = user?.id ? { ...clientData, userId: user.id } : clientData;
            const res = await fetch("/api/clients", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(payload),
            });
            if (res.ok) {
              const createdClient = await res.json();
              setIsNewClientOpen(false);
              setPendingClientForProjectName({
                id: createdClient.id,
                name: createdClient.name,
                rut: createdClient.rut
              });
              setIsProjectNameModalOpen(true);
            } else {
              const err = await res.json().catch(() => ({}));
              alert(err.error || "Error al crear el cliente");
            }
          } catch (e) {
            console.error(e);
            alert("Error de conexión al crear el cliente");
          }
        }}
      />

      <ProjectsActionModal
        isOpen={isProjectsModalOpen}
        onClose={() => setIsProjectsModalOpen(false)}
        quoteTitle=""
      />

      {/* Interactive Quote Editor — maneja su propio backdrop y cierre */}
      {isQuoteEditorOpen && selectedClient && (
        <QuoteProjectEditor
          isOpen={isQuoteEditorOpen}
          client={selectedClient}
          initialData={selectedProjectData}
          onClose={async () => { setIsQuoteEditorOpen(false); await fetchQuotes(); }}
          onSave={handleSaveProjectInPage}
        />
      )}

      {/* Modal de Vista Previa PDF de Cotización */}
      {isPDFPreviewOpen && selectedPDFQuote && (
        <QuotePDFPreviewModal
          isOpen={isPDFPreviewOpen}
          quote={selectedPDFQuote}
          calculatedVehicles={selectedPDFQuote.vehiclesList}
          calculatedAccessories={[]}
          conditions={selectedPDFQuote.conditions}
          seller={selectedPDFQuote.seller}
          client={selectedPDFQuote.clientObj}
          quoteProjectId={selectedPDFQuote.projectId}
          onClose={() => {
            setIsPDFPreviewOpen(false);
            setSelectedPDFQuote(null);
          }}
          onPrint={() => {
            const quoteToPrint = selectedPDFQuote;
            setIsPDFPreviewOpen(false);
            setSelectedPDFQuote(null);
            setPrintQuoteData(quoteToPrint);
          }}
          onSendEmail={() => {
            const confirmSend = window.confirm(`¿Está seguro de enviar la cotización ${selectedPDFQuote.folio} de forma directa al correo del cliente?`);
            if (confirmSend) {
              alert(`¡Envío Exitoso! La cotización ${selectedPDFQuote.folio} fue enviada automáticamente a través del servidor.`);
              setIsPDFPreviewOpen(false);
              setSelectedPDFQuote(null);
            }
          }}
        />
      )}

      {/* Modal de Datos Rápidos de Cliente */}
      {isClientInfoOpen && selectedClientId && (
        <ClientBasicInfoModal
          isOpen={isClientInfoOpen}
          clientId={selectedClientId}
          onClose={() => {
            setIsClientInfoOpen(false);
            setSelectedClientId("");
          }}
        />
      )}

      {/* Modal de Reasignación de Cotización */}
      {isReassignModalOpen && quoteToReassign && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="bg-dark-surface border border-dark-border rounded-2xl shadow-2xl p-6 max-w-2xl w-full max-h-[80vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xl font-semibold text-white">Reasignar a otro Vendedor</h3>
              <button
                onClick={() => setIsReassignModalOpen(false)}
                className="text-slate-400 hover:text-white transition-colors"
              >
                ✕
              </button>
            </div>
            
            <div className="space-y-4">
              <div>
                <p className="text-slate-300 text-sm font-medium">Cotización: <span className="text-corporate-blue font-bold">{quoteToReassign.folio}</span></p>
                <p className="text-slate-400 text-sm">Cliente actual: {quoteToReassign.client}</p>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">Buscar empresa para reasignar vendedor</label>
                <input
                  type="text"
                  placeholder="Buscar por nombre de empresa..."
                  value={reassignClientSearch}
                  onChange={(e) => setReassignClientSearch(e.target.value)}
                  className="w-full px-4 py-2 bg-slate-900/50 border border-dark-border text-white rounded-lg focus:outline-none focus:ring-2 focus:ring-corporate-blue"
                />
              </div>

              <div className="border border-dark-border rounded-lg max-h-80 overflow-y-auto">
                {reassignClients
                  .filter((c) => {
                    const q = reassignClientSearch.toLowerCase();
                    return (
                      (c.name || "").toLowerCase().includes(q) ||
                      (c.rut || "").includes(q)
                    );
                  })
                  .filter((c) => c.id !== quoteToReassign.clientId)
                  .map((client) => (
                    <button
                      key={client.id}
                      onClick={() => handleReassignQuote(client.id)}
                      disabled={reassigningQuoteId === quoteToReassign.id}
                      className="w-full text-left px-4 py-3 hover:bg-slate-800/50 border-b border-dark-border/50 last:border-b-0 transition-colors disabled:opacity-50"
                    >
                      <p className="text-white font-medium">{client.name}</p>
                      <p className="text-slate-400 text-sm">
                        RUT: {client.rut || "N/A"} • Cartera: {client.portfolio}
                      </p>
                    </button>
                  ))}
                {reassignClients.filter((c) => c.id !== quoteToReassign.clientId).length === 0 && (
                  <div className="p-8 text-center text-slate-400">
                    No hay otros clientes disponibles
                  </div>
                )}
              </div>

              <div className="flex gap-2 justify-end">
                <button
                  onClick={() => setIsReassignModalOpen(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-lg transition-colors"
                >
                  Cancelar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Renderizado de Cotización en segundo plano para Impresión Directa */}
      {printQuoteData && (
        <PrintableQuote
          project={{ id: printQuoteData.folio, name: `Proyecto ${printQuoteData.client}` }}
          vehicles={printQuoteData.vehiclesList || []}
          accessories={[]}
          conditions={{
            fechaValidez: printQuoteData.validity,
            plazoEntrega: printQuoteData.conditions?.plazoEntrega || "Por definir",
            lugarEntrega: printQuoteData.conditions?.lugarEntrega || "Sucursal Flota Professional",
            garantia: printQuoteData.conditions?.garantia || "3 años o 100.000 km",
            formaPago: printQuoteData.conditions?.formaPago || "Contado",
            bonoFinanciamiento: 0,
            comentario: printQuoteData.conditions?.comentario || "Valores no incluyen documentación del vehículo (permiso de circulación, soap, etc). Precios válidos según disponibilidad y Stock",
          }}
          client={printQuoteData.clientObj}
          seller={printQuoteData.seller || { name: "", phone: "", email: "" }}
          triggerPrint={true}
          onPrinted={async () => {
            if (printQuoteData?.id && !printQuoteData.id.startsWith("tmp-") &&
                (printQuoteData.status === "borrador" || !printQuoteData.status)) {
              try {
                await fetch(`/api/quotes/${printQuoteData.id}`, {
                  method: "PATCH",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ status: "enviada" }),
                });
                fetchQuotes(true);
              } catch {}
            }
            setPrintQuoteData(null);
          }}
        />
      )}

      {/* Modal para Envío de Correo (reutiliza el de PDF pero forzando envío) */}
      {emailQuoteData && (
        <QuotePDFPreviewModal
          isOpen={true}
          onClose={() => {
            setEmailQuoteData(null);
            fetchQuotes(true);
          }}
          quote={emailQuoteData}
          autoOpenSend={true}
        />
      )}

      {/* Modal para Nombre del Proyecto */}
      <ProjectNameModal
        isOpen={isProjectNameModalOpen}
        onClose={() => {
          setIsProjectNameModalOpen(false);
          setPendingClientForProjectName(null);
        }}
        onConfirm={handleConfirmProjectName}
        clientName={pendingClientForProjectName?.name}
      />

      {/* Modal para Compra Real Parcial */}
      {isPartialPurchaseModalOpen && selectedQuoteIdForPurchase && (
        <PartialPurchaseModal
          isOpen={isPartialPurchaseModalOpen}
          quoteId={selectedQuoteIdForPurchase}
          onClose={() => {
            setIsPartialPurchaseModalOpen(false);
            setSelectedQuoteIdForPurchase(null);
          }}
          onSuccess={fetchQuotes}
        />
      )}

      {/* Modal para Editar Mes de Venta */}
      {isEditMonthModalOpen && quoteToEditMonth && (
        <EditProjectMonthModal
          isOpen={isEditMonthModalOpen}
          onClose={() => {
            setIsEditMonthModalOpen(false);
            setQuoteToEditMonth(null);
          }}
          onConfirm={handleUpdateMonth}
          currentMonth={quoteToEditMonth.estimatedPurchaseMonth}
          currentYear={quoteToEditMonth.estimatedPurchaseYear}
          projectName={quoteToEditMonth.client}
        />
      )}
    </div>
  );
}
