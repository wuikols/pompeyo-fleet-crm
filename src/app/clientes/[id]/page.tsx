"use client";

import {
  Building2, MapPin, Briefcase, Car, Mail, Phone, User, Edit2, Trash2, ArrowLeft,
  Clock, Lock, Calendar, ShoppingBag, Plus, Globe, Hash, Users, X,
  Search, Filter, ChevronLeft, ChevronRight, MapPinned, Send, FileText, RefreshCw,
  CheckSquare, Printer, FolderOpen, Upload, Download, AlertCircle, CheckCircle2,
  PackageOpen, MailIcon, Check, RotateCcw, ArrowRightLeft, ChevronDown
} from "lucide-react";
import { DOC_TEMPLATES, CATEGORY_COLOR } from "@/lib/docTemplates";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useRef, useEffect, use, useMemo } from "react";
import NewClientModal from "@/components/NewClientModal";
import DeletionRequestModal from "@/components/DeletionRequestModal";
import PremiumDateTimePicker from "@/components/PremiumDateTimePicker";
import ScheduleEventCard from "@/components/ScheduleEventCard";
import QuoteProjectEditor from "@/components/QuoteProjectEditor";
import { useAuth } from "@/context/AuthContext";
import OrdenCompraTab from "@/components/OrdenCompraTab";
import NotaVentaTab from "@/components/NotaVentaTab";
import MinutasTab from "@/components/MinutasTab";
import FnITab from "@/components/FnITab";
import ProjectNameModal from "@/components/ProjectNameModal";
import PartialPurchaseModal from "@/components/PartialPurchaseModal";
import PortfolioTransferModal from "@/components/PortfolioTransferModal";
import { formatPhone } from "@/lib/utils/formatters";
import GlobalTimeline from "@/components/GlobalTimeline";
import { NON_CONTACT_ACTIVITY_TYPES, ALL_ACTIVITY_TYPES } from "@/lib/activity-types";
import ConfirmModal from "@/components/ConfirmModal";

function getTramo(vehicles: number): string {
  if (vehicles >= 99) return "Tramo 3 — Grandes Cuentas";
  if (vehicles >= 6) return "Tramo 2";
  if (vehicles >= 1) return "Tramo 1";
  return "Sin especificar";
}

const roleOptions = [
  "Gerente",
  "Subgerente",
  "Encargado de Compras",
  "Jefe de Flota",
  "Asistente Administrativo",
  "Secretaria",
  "Junior",
  "Otro"
];

export default function ClientDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const { user } = useAuth();
  // Estado inicial vacío — los datos reales se cargan desde la BD vía useEffect.
  // Las arrays vacías evitan mostrar datos ficticios mientras se carga.
  const mockClient = {
    id: id,
    rut: "",
    name: "Cargando...",
    industry: "",
    size: "",
    fleetSize: "",
    vehiclesCount: 0,
    region: "",
    provincia: "",
    comuna: "",
    address: "",
    website: "",
    portfolio: "Sin asignar",
    status: "Activo",
    fleetRenewalMonths: null as number | null,
    lastPurchaseDate: null as string | null,
    contacts: [] as any[],
    recentQuotes: [] as any[],
    recentProjects: [] as any[],
    tasks: [] as any[],
    assignedSeller: null as { name: string; email: string; phone: string } | null,
    purchases: [] as any[],
    omnicalHistory: [] as any[],
    schedule: [] as any[],
    createdAt: null as string | null,
  };

  const minutaInitial = {
    motivo: "",
    fecha: new Date().toISOString().split("T")[0],
    horaInicio: "",
    horaFin: "",
    modalidad: "Presencial",
    participantesPompeyo: [user?.name ?? "Vendedor Asignado"],
    participantesCliente: [] as number[],
    participantesExternos: [] as string[],
    resumen: "",
    vehiculos: [] as { tipo: string; marca: string; modelo: string; version: string; anio: number; cantidad: number; precioRef: number; notas: string }[],
    acuerdos: [] as { acuerdo: string; responsable: string; fechaLimite: string }[],
    proximosPasos: "",
    observaciones: "",
  };

  const [activeTab, setActiveTab] = useState("datos_basicos");
  const [negociosSubTab, setNegociosSubTab] = useState<"cotizaciones" | "f_and_i" | "minutas" | "orden_compra" | "nota_venta" | "historial_ventas" | "ventas">("cotizaciones");
  const [hoveredTab, setHoveredTab] = useState<string | null>(null);
  const [datosSubTab, setDatosSubTab] = useState<"empresa" | "contactos" | "expedientes">("empresa");
  const [isSavingInteraction, setIsSavingInteraction] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);
  const [confirmDialog, setConfirmDialog] = useState<{ message: string; onConfirm: () => void } | null>(null);

  // Expedientes state
  const [clientFiles, setClientFiles] = useState<any[]>([]);
  const [filesLoading, setFilesLoading] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [newFileName, setNewFileName] = useState("");
  const [fileUploadError, setFileUploadError] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [tplUploadId, setTplUploadId] = useState<string | null>(null); // which template slot is being uploaded
  const tplFileInputRef = useRef<HTMLInputElement>(null);
  // Send folder email
  const [showSendModal, setShowSendModal] = useState(false);
  const [sendEmail, setSendEmail] = useState("");
  const [sendName, setSendName] = useState("");
  const [sending, setSending] = useState(false);
  const [sendResult, setSendResult] = useState<{ ok?: boolean; error?: string } | null>(null);
  const [selectedSendFileIds, setSelectedSendFileIds] = useState<string[]>([]);

  const fetchClientFiles = async () => {
    if (!id) return;
    setFilesLoading(true);
    try {
      const res = await fetch(`/api/clients/${id}/files`);
      if (res.ok) setClientFiles(await res.json());
    } catch {} finally { setFilesLoading(false); }
  };

  useEffect(() => { if (datosSubTab === "expedientes") fetchClientFiles(); }, [datosSubTab, id]);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isQuoteEditorOpen, setIsQuoteEditorOpen] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showReassignModal, setShowReassignModal] = useState(false);

  // Modal de éxito al guardar datos del cliente
  const [showClientSavedModal, setShowClientSavedModal] = useState(false);

  // Solicitudes de cambio de datos
  const [changeRequests, setChangeRequests] = useState<any[]>([]);
  const [reviewingRequest, setReviewingRequest] = useState<any | null>(null);
  const fetchChangeRequests = async () => {
    if (!id) return;
    try {
      const res = await fetch(`/api/client-change-requests?clientId=${id}`);
      if (res.ok) {
        const data = await res.json();
        setChangeRequests(Array.isArray(data) ? data : []);
      }
    } catch {}
  };
  useEffect(() => { fetchChangeRequests(); }, [id]);
  const [editingProjectId, setEditingProjectId] = useState<string | null>(null);
  const [selectedProjectData, setSelectedProjectData] = useState<any>(null);
  const [contacts, setContacts] = useState(mockClient.contacts);
  const [showAddContact, setShowAddContact] = useState(false);
  const [editingContactId, setEditingContactId] = useState<string | number | null>(null);
  const [newContact, setNewContact] = useState({ name: "", role: "", email: "", phone: "", isPrimary: false });
  const [deleteContactId, setDeleteContactId] = useState<string | number | null>(null);

  // Estados para Modal de Nombre de Proyecto y Compra Parcial
  const [isProjectNameModalOpen, setIsProjectNameModalOpen] = useState(false);
  const [projectNameForNewQuote, setProjectNameForNewQuote] = useState("");
  const [isPartialPurchaseModalOpen, setIsPartialPurchaseModalOpen] = useState(false);
  const [selectedQuoteIdForPurchase, setSelectedQuoteIdForPurchase] = useState<string | null>(null);

  // Proyectos / cotizaciones del cliente — se cargan desde la BD (no mock).
  const [savedProjects, setSavedProjects] = useState<any[]>([]);

  // Helper para recargar proyectos
  const fetchProjects = () => {
    if (!id) return;
    fetch(`/api/quote-projects?clientId=${id}`)
      .then((r) => r.ok ? r.json() : [])
      .then((data: any[]) => {
        // Mapear los QuoteProject (shape nuevo con quotes anidadas) al formato que usa la ficha.
        // Por ahora se muestra la PRELIMINAR como cotización activa; el editor 2-columnas
        // (TODO sesión siguiente) reemplazará completamente este mapeo.
        const mapped = (Array.isArray(data) ? data : []).map((q: any) => {
          const quotes: any[] = Array.isArray(q.quotes) ? q.quotes : [];
          const preliminar = quotes.find((x) => x.kind === "PRELIMINAR");
          const final = quotes.find((x) => x.kind === "FINAL");
          const live = final ?? preliminar;
          let conditions: any = undefined;
          try {
            const cj = live?.conditionsJson ? JSON.parse(live.conditionsJson) : {};
            conditions = cj.conditions;
          } catch {}
          return {
            id: q.id,
            folio: preliminar?.folio || "",
            folioFinal: final?.folio || "",
            name: q.name,
            vehicleCount: live?.vehicleCount ?? 0,
            amount: live?.amount ?? 0,
            status: q.stage,           // vigente | compra_real | rechazada | vencida
            stage: q.stage,
            statusLabel: q.stage,
            sentAt: live?.sentAt ?? null,
            date: q.date,
            dateISO: q.dateISO,
            hasFinal: !!final,
            isBlocked: !!preliminar?.lockedAt,
            vehicles: live?.vehicles || [],
            accessories: [],
            conditions,
            quotes: q.quotes,
            client: q.client,
            estimatedPurchaseMonth: q.estimatedPurchaseMonth,
            estimatedPurchaseYear: q.estimatedPurchaseYear,
          };
        });
        setSavedProjects(mapped);
      })
      .catch(() => {});
  };

  const handleConfirmProjectName = async (
    projectName: string, 
    projectedUnits: number | null, 
    observations: string,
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
          clientId: id,
          projectedUnits,
          estimatedPurchaseMonth,
          estimatedPurchaseYear,
        }),
      });
      if (res.ok) {
        const created = await res.json();
        await fetchProjects();
        addChangeLog(`Se añadió nuevo proyecto: "${projectName}"`);

        // Guardar observaciones como interacción si el usuario escribió algo
        if (observations) {
          await fetch("/api/activities", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              clientId: id,
              type: "Nota",
              description: `[Proyecto: ${projectName}] ${observations}`,
              date: new Date().toISOString(),
              userId: user?.id,
            }),
          });
        }

        setSelectedProjectData(created);
        setIsQuoteEditorOpen(true);
      }
    } catch (err) {
      console.error("Error al crear proyecto:", err);
    } finally {
      setIsProjectNameModalOpen(false);
    }
  };

  // Cargar proyectos reales desde /api/quote-projects al montar + polling cada 20s
  // (pausado mientras el editor está abierto para no pisar la edición en curso)
  useEffect(() => {
    fetchProjects();
    const onFocus = () => { if (!isQuoteEditorOpen) fetchProjects(); };
    window.addEventListener("focus", onFocus);
    return () => {
      window.removeEventListener("focus", onFocus);
    };
  }, [id, isQuoteEditorOpen]);

  const fetchInteractions = () => {
    const fmtEsCl = (iso: string) => {
      const d = new Date(iso);
      if (isNaN(d.getTime())) return iso;
      return d.toLocaleDateString("es-CL", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
    };

    Promise.all([
      fetch(`/api/activities?clientId=${id}`).then(r => r.ok ? r.json() : []),
      fetch(`/api/minutas?clientId=${id}`).then(r => r.ok ? r.json() : [])
    ])
      .then(([acts, mins]) => {
        const mappedActs = (Array.isArray(acts) ? acts : []).map(a => ({
          id: a.id,
          type: a.type,
          description: a.description,
          dateIso: a.date || a.createdAt || new Date().toISOString(),
          date: a.date ? fmtEsCl(a.date) : "",
          user: a.user?.name || "Usuario",
        }));

        const mappedMins = (Array.isArray(mins) ? mins : []).filter(m => m.status && m.status !== "borrador").map(m => {
          let creatorName = "Usuario";
          try {
            const pPompeyo = typeof m.participantesPompeyo === 'string' ? JSON.parse(m.participantesPompeyo || '[]') : (m.participantesPompeyo || []);
            if (pPompeyo[0]) creatorName = pPompeyo[0];
          } catch (e) {
            console.error("Error parsing participantesPompeyo:", e);
          }

          const dateIso = m.createdAt || (m.fecha ? new Date(m.fecha + "T12:00:00").toISOString() : new Date().toISOString());

          return {
            id: `minuta-${m.id}`,
            type: "Minuta",
            description: `📋 [Minuta ${m.folio}] Motivo: ${m.motivo || 'N/A'}. Modalidad: ${m.modalidad || 'Presencial'}. Resumen: ${m.resumen || 'Sin resumen.'}`,
            dateIso,
            date: dateIso ? fmtEsCl(dateIso) : m.fecha,
            user: creatorName,
            minutaId: m.id,
          };
        });

        const merged = [...mappedActs, ...mappedMins].sort((a, b) => {
          return new Date(b.dateIso).getTime() - new Date(a.dateIso).getTime();
        });

        setInteractions(merged);
      })
      .catch((err) => console.error("Error combining activities and minutas:", err));
  };

  const fetchSchedule = () => {
    // Scope por rol: un Vendedor solo ve sus propias gestiones; Jefatura, Gerencia
    // y Administrador ven todas las del cliente (la API aplica el filtro server-side).
    const params = new URLSearchParams({ clientId: String(id) });
    if (user?.id) params.set("viewerId", user.id);
    if (user?.role) params.set("viewerRole", user.role);
    fetch(`/api/schedule?${params.toString()}`)
      .then(r => r.ok ? r.json() : [])
      .then((items: any[]) => {
        if (!Array.isArray(items)) return;
        const mapped = items.map(s => ({
          id: s.id,
          type: s.type,
          date: s.date,
          time: s.time || "",
          description: s.description,
          location: s.location || "",
          status: s.status || "pendiente",
          completedAt: s.completedAt ?? null,
          minutaId: s.minuta?.id ?? null,
          assigneeId: s.assigneeId ?? null,
          assignee: s.assignee ?? null,
          createdBy: s.createdBy ?? null,
          history: Array.isArray(s.history) ? s.history : [],
        }));
        setScheduleItems(mapped);
      })
      .catch((err) => console.error("Error fetching schedule items:", err));
  };

  // Agenda general del usuario: todas sus gestiones (asignadas o creadas), de
  // cualquier cliente. Permite ver la carga real de un día sin importar el cliente.
  const fetchMyAgenda = () => {
    if (!user?.id) return;
    const params = new URLSearchParams({ assigneeId: user.id });
    if (user.role) { params.set("viewerId", user.id); params.set("viewerRole", user.role); }
    fetch(`/api/schedule?${params.toString()}`)
      .then(r => r.ok ? r.json() : [])
      .then((items: any[]) => {
        if (!Array.isArray(items)) return;
        const mapped = items.map(s => ({
          id: s.id,
          clientId: s.clientId,
          clientName: s.client?.name || "Cliente",
          type: s.type,
          date: s.date,
          time: s.time || "",
          description: s.description,
          status: s.status || "pendiente",
        }));
        setMyAgendaItems(mapped);
      })
      .catch((err) => console.error("Error fetching my agenda:", err));
  };

  // Cargar interacciones / changelog / agenda desde la BD (visibles para todos los usuarios)
  useEffect(() => {
    if (!id) return;
    const fmtEsCl = (iso: string) => {
      const d = new Date(iso);
      if (isNaN(d.getTime())) return iso;
      return d.toLocaleDateString("es-CL", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
    };

    fetchInteractions();
    fetchSchedule();

    fetch(`/api/changelog?clientId=${id}`)
      .then(r => r.ok ? r.json() : [])
      .then((logs: any[]) => {
        if (!Array.isArray(logs) || logs.length === 0) return;
        const mapped = logs.map(l => ({
          id: l.id,
          action: l.action,
          user: l.userName,
          date: l.createdAt ? fmtEsCl(l.createdAt) : "",
        }));
        setChangeLogs(mapped);
      })
      .catch(() => {});
  }, [id]);

  // Agenda general del usuario (independiente del cliente actual) + re-scope de la
  // lista del cliente cuando ya conocemos el rol del usuario.
  useEffect(() => {
    fetchMyAgenda();
    if (id) fetchSchedule();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, user?.role]);

  // Navegación directa por query params (?tab=X&subtab=Y)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tab = params.get("tab");
    const subtab = params.get("subtab");
    const createMinutaForScheduleItemId = params.get("createMinutaForScheduleItemId");
    if (tab) {
      setActiveTab(tab);
      if (subtab) {
        setHistorialTab(subtab as any);
      }
    }
    if (createMinutaForScheduleItemId) {
      setInitialScheduleItemIdForMinuta(createMinutaForScheduleItemId);
      // Clean up URL parameter
      const newUrl = window.location.pathname + window.location.search
        .replace(/[?&]createMinutaForScheduleItemId=[^&]+/, '')
        .replace(/^&/, '?');
      window.history.replaceState({}, '', newUrl);
    }
  }, []);

const [projectSearch, setProjectSearch] = useState("");
  const [projectStatusFilter, setProjectStatusFilter] = useState("todos");
  const [deleteProjectId, setDeleteProjectId] = useState<string | null>(null);

  const [historialTab, setHistorialTab] = useState<"interacciones" | "agendamiento" | "minutas" | "cambios">("interacciones");
  const [initialScheduleItemIdForMinuta, setInitialScheduleItemIdForMinuta] = useState<string | null>(null);

  const [showNewInteraction, setShowNewInteraction] = useState(false);
  const [newInteraction, setNewInteraction] = useState({ type: "Llamada", description: "", date: "" });
  const [notifyAbsentSeller, setNotifyAbsentSeller] = useState(false);
  const [editingInteractionId, setEditingInteractionId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<{ type: string; description: string }>({ type: "", description: "" });
  
  // Interacciones, changelog y agendamiento se cargan desde la BD en el useEffect
  // de "Cargar interacciones / changelog / agenda desde la BD" (más arriba).
  const [interactions, setInteractions] = useState<any[]>([]);

  // Auto-scroll a ítem específico desde notificación (?scrollTo=ACTIVITY_ID)
  useEffect(() => {
    const scrollTo = new URLSearchParams(window.location.search).get("scrollTo");
    if (!scrollTo || interactions.length === 0) return;
    setHistorialTab("interacciones");
    const timer = setTimeout(() => {
      const el = document.getElementById(`activity-${scrollTo}`);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
        el.classList.add("highlight-pulse");
        setTimeout(() => el.classList.remove("highlight-pulse"), 2500);
      }
    }, 400);
    return () => clearTimeout(timer);
  }, [interactions]);

  const [filterHistorialType, setFilterHistorialType] = useState("todos");
  const [filterHistorialDate, setFilterHistorialDate] = useState("");
  const [changeLogs, setChangeLogs] = useState<any[]>([]);

  const addChangeLog = (action: string) => {
    const now = new Date();
    const date = now.toLocaleDateString("es-CL", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
    const userName = user?.name ?? "Usuario";
    setChangeLogs(prev => [{ id: Date.now(), action, user: userName, date }, ...prev]);
    // Fuente de verdad: BD (visible para todos los usuarios)
    fetch("/api/changelog", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ clientId: id, action, userName }),
    }).catch(() => { /* best-effort */ });
  };

  // Calendar / Agendamiento state
  const [calendarMonth, setCalendarMonth] = useState(new Date());
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  // Acordeón de "Tus otras gestiones" (otros clientes) en la agenda del día.
  const [otherAgendaOpen, setOtherAgendaOpen] = useState(false);
  const [showAgendamientoModal, setShowAgendamientoModal] = useState(false);
  // Guard para evitar doble creación al confirmar una gestión (doble click / doble invocación)
  const [savingGestion, setSavingGestion] = useState(false);
  const submittingGestionRef = useRef(false);

  const [scheduleItems, setScheduleItems] = useState<any[]>([]);
  // Agenda general del usuario (todas las gestiones suyas, de cualquier cliente).
  // Sirve para evaluar capacidad de atención en un día dado.
  const [myAgendaItems, setMyAgendaItems] = useState<any[]>([]);

  const [newEvent, setNewEvent] = useState<{ type: string; date: string; time: string; description: string; location: string; assigneeId: string; assignedRole: string }>({ type: "Reunión Sucursal", date: "", time: "", description: "", location: "", assigneeId: "", assignedRole: "" });

  // Reagendar: cambia fecha/hora del mismo evento sin crear uno nuevo
  const [rescheduleTarget, setRescheduleTarget] = useState<any | null>(null);
  const [rescheduleDraft,  setRescheduleDraft]  = useState<{ date: string; time: string; comment: string }>({ date: "", time: "", comment: "" });
  const confirmReschedule = async () => {
    if (!rescheduleTarget || !rescheduleDraft.date) return;
    try {
      const finalComment = rescheduleDraft.comment.trim() ? rescheduleDraft.comment.trim() : "Reagendado";
      
      // 1. Cerrar el agendamiento original como "reagendada" sin cambiar su fecha,
      //    añadiendo el comentario al final.
      const resOld = await fetch(`/api/schedule/${rescheduleTarget.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          status: "reagendada",
          description: `${rescheduleTarget.description} [REAGENDADO para ${rescheduleDraft.date}${rescheduleDraft.time ? ' ' + rescheduleDraft.time : ''}]`
        }),
      });

      if (resOld.ok) {
        addChangeLog(`Gestión reagendada: "${rescheduleTarget.type}" de ${rescheduleTarget.date} a ${rescheduleDraft.date}`);
        
        // 2. Crear un NUEVO agendamiento (tarjeta naranja nueva pendiente)
        await fetch("/api/schedule", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            clientId: id,
            type: rescheduleTarget.type,
            date: rescheduleDraft.date,
            time: rescheduleDraft.time || "09:00",
            description: finalComment,
            location: rescheduleTarget.location || "",
            createdBy: user?.name || "Usuario",
            createdById: user?.id || undefined,
            createdByRole: user?.role || undefined,
            assigneeId: rescheduleTarget.assigneeId || undefined,
            assignedRole: rescheduleTarget.assignedRole || undefined,
          }),
        });

        fetchSchedule();
        fetchMyAgenda();
        fetchInteractions();
      }
    } catch { /* la BD es la fuente */ }
    setRescheduleTarget(null);
    setRescheduleDraft({ date: "", time: "", comment: "" });
  };

  // Modal de comentario para completar/cancelar una gestión
  const [scheduleActionPending, setScheduleActionPending] = useState<{ item: any; targetStatus: "completada" | "cancelada" } | null>(null);
  const [scheduleActionComment, setScheduleActionComment] = useState("");

  // Estado de una gestión: etiqueta y colores para badge
  const statusMeta = (s?: string) => {
    switch (s) {
      case "completada": return { label: "Completada", color: "#10b981", bg: "rgba(16,185,129,0.10)", border: "rgba(16,185,129,0.25)" };
      case "cancelada":  return { label: "Cancelada",  color: "#ef4444", bg: "rgba(239,68,68,0.10)",  border: "rgba(239,68,68,0.25)" };
      default:            return { label: "Agendada",   color: "#3b82f6", bg: "rgba(0,77,230,0.08)",   border: "rgba(0,77,230,0.20)" };
    }
  };

  // Cambiar estado de una gestión (completar / cancelar / reabrir)
  const updateScheduleStatus = async (item: any, status: "completada" | "cancelada" | "pendiente", comment?: string) => {
    try {
      const verbo = status === "completada" ? "completada" : status === "cancelada" ? "cancelada" : "reabierta";
      const res = await fetch(`/api/schedule/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status,
          // Deja registro estructurado en el propio ScheduleItem (lo muestra ScheduleEventCard),
          // no solo en la Activity aparte que se puede borrar sin dejar rastro del comentario.
          historyEntry: { action: verbo, date: new Date().toISOString(), user: user?.name || "Usuario", comment: comment?.trim() || undefined },
        }),
      });
      if (res.ok) {
        addChangeLog(`Gestión ${verbo}: "${item.type}"${item.date ? ` (${item.date})` : ""}`);
        const finalComment = comment?.trim() ? comment.trim() : "Sin observación adicional";
        await fetch("/api/activities", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type: item.type,
            description: `[${verbo.charAt(0).toUpperCase() + verbo.slice(1)}] ${item.type}: ${finalComment}`,
            clientId: id,
            userId: user?.id ?? null,
          }),
        }).catch(() => {});
        fetchInteractions();
        fetchSchedule();
        fetchMyAgenda();
      }
    } catch { /* la BD es la fuente */ }
  };

  const confirmScheduleAction = async () => {
    if (!scheduleActionPending) return;
    await updateScheduleStatus(scheduleActionPending.item, scheduleActionPending.targetStatus, scheduleActionComment);
    setScheduleActionPending(null);
    setScheduleActionComment("");
  };

  // Lista de usuarios y cargos (para que jefatura/admin pueda asignar tareas)
  const [allUsers, setAllUsers] = useState<any[]>([]);
  const [allPositions, setAllPositions] = useState<string[]>([]);
  useEffect(() => {
    if (!user) return;
    const canAssign = ["Administrador", "Jefatura", "Gerencia"].includes(user.role);
    if (!canAssign) return;
    fetch("/api/users")
      .then((r) => r.ok ? r.json() : [])
      .then((data: any[]) => {
        if (!Array.isArray(data)) return;
        const active = data.filter((u: any) => u.status === "Activo");
        setAllUsers(active);
        setAllPositions(Array.from(new Set(active.map((u: any) => u.position).filter(Boolean))));
      })
      .catch(() => {});
  }, [user]);

  const [minuta, setMinuta] = useState<any>(minutaInitial);
  const [showMinutaPreview, setShowMinutaPreview] = useState(false);
  const [minutaSaved, setMinutaSaved] = useState(false);
  const minutaPreviewRef = useRef<HTMLDivElement>(null);

  const [clientData, setClientData] = useState<any>(mockClient);

  const clientInitialData = useMemo(() => {
    return { ...clientData, contacts };
  }, [clientData, contacts]);

  // Motor reactivo de oportunidades (Triggers)
  const triggerOpportunityUpdate = async (
    projectsList = savedProjects,
    currentMinuta = minuta,
    currentInteractions = interactions,
    currentSchedule = scheduleItems
  ) => {
    try {
      const res = await fetch("/api/opportunities");
      if (!res.ok) return;
      const opportunities = await res.json();
      
      const activeOpp = opportunities.find((opp: any) => opp.clientId === id && opp.stage !== "FRACASADO");
      if (!activeOpp) return;

      let newStage = activeOpp.stage;
      let newProbability = activeOpp.probability;
      let newAmount = activeOpp.amount;

      const activeProjects = projectsList.filter((p: any) => p.status !== "rechazada");
      const totalProjectAmount = activeProjects.reduce((sum: number, p: any) => sum + (Number(p.amount) || 0), 0);

      const hasApprovedProject = projectsList.some((p: any) => p.status === "compra_real");
      const hasNegociacionOrMinuta = projectsList.some((p: any) => p.status === "compra_real") || (currentMinuta && currentMinuta.motivo);
      const hasAnyProject = projectsList.length > 0;
      const hasAnyInteractionOrEvent = currentInteractions.length > 0 || currentSchedule.length > 0;

      if (hasApprovedProject) {
        newStage = "ORDEN_COMPRA";
        newProbability = 100;
        if (totalProjectAmount > 0) newAmount = totalProjectAmount;
      } else if (hasNegociacionOrMinuta) {
        newStage = "COTIZACION_ENVIADA";
        newProbability = 80;
        if (totalProjectAmount > 0) newAmount = totalProjectAmount;
      } else if (hasAnyProject) {
        newStage = "COTIZACION_ENVIADA";
        newProbability = 60;
        if (totalProjectAmount > 0) newAmount = totalProjectAmount;
      } else if (hasAnyInteractionOrEvent) {
        newStage = "REUNION_REALIZADA";
        newProbability = 30;
      }

      if (newStage !== activeOpp.stage || newProbability !== activeOpp.probability || newAmount !== activeOpp.amount) {
        await fetch(`/api/opportunities/${activeOpp.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            stage: newStage,
            probability: newProbability,
            amount: newAmount,
          }),
        });
      }
    } catch (e) {
      console.error("Error al actualizar la oportunidad automáticamente:", e);
    }
  };

  const fetchClientData = () => {
    fetch(`/api/clients/${id}`)
      .then(r => r.json())
      .then(data => {
        if (data.error) return;
        setClientData((prev: any) => ({
          ...prev,
          ...data,
          vehiclesCount: data.vehicles ?? 0,
        }));
        if (data.contacts) setContacts(data.contacts);

        // Asignación inicial al ejecutivo — fuente: BD (data.creator) o assignee de primera oportunidad
        fetch(`/api/opportunities`)
          .then(r => r.ok ? r.json() : [])
          .then((opps: any[]) => {
            const clientOpps = opps.filter((o: any) => o.clientId === id);
            if (data.creator?.name) {
              setClientData((prev: any) => ({
                ...prev,
                assignedSeller: {
                  name: data.creator.name,
                  email: data.creator.email ?? "",
                  phone: data.creator.phone ?? "",
                },
              }));
            } else {
              const opp = clientOpps.find((o: any) => o.assignee);
              if (opp?.assignee) {
                setClientData((prev: any) => ({
                  ...prev,
                  assignedSeller: { name: opp.assignee.name, email: opp.assignee.email ?? "", phone: opp.assignee.phone ?? "" },
                }));
              }
            }
          })
          .catch(() => {});
      })
      .catch(console.error);
  };

  useEffect(() => {
    fetchClientData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const handleSaveProject = async (project: any) => {
    try {
      if (project?.id) {
        const fullRes = await fetch(`/api/quote-projects/${project.id}`);
        if (fullRes.ok) {
          const full = await fullRes.json();
          setSelectedProjectData(full);
        }
      }
      // Recargar proyectos de la BD para actualizar la lista principal
      if (id) {
        const res = await fetch(`/api/quote-projects?clientId=${id}`);
        if (res.ok) {
          const data = await res.json();
          const mapped = data.map((q: any) => {
            const quotes: any[] = Array.isArray(q.quotes) ? q.quotes : [];
            const preliminar = quotes.find((x) => x.kind === "PRELIMINAR");
            const final = quotes.find((x) => x.kind === "FINAL");
            const live = final ?? preliminar;
            let conditions: any = undefined;
            try {
              const cj = live?.conditionsJson ? JSON.parse(live.conditionsJson) : {};
              conditions = cj.conditions;
            } catch {}
            return {
              id: q.id,
              folio: preliminar?.folio || "",
              folioFinal: final?.folio || "",
              name: q.name,
              vehicleCount: live?.vehicleCount ?? 0,
              amount: live?.amount ?? 0,
              status: q.stage,
              stage: q.stage,
              statusLabel: q.stage,
              liveStatus: live?.status ?? null,
              date: q.date,
              dateISO: q.dateISO,
              hasFinal: !!final,
              isBlocked: !!preliminar?.lockedAt,
              vehicles: live?.vehicles || [],
              accessories: [],
              conditions,
              quotes: q.quotes,
              client: q.client,
              estimatedPurchaseMonth: q.estimatedPurchaseMonth,
              estimatedPurchaseYear: q.estimatedPurchaseYear,
            };
          });
          setSavedProjects(mapped);
          triggerOpportunityUpdate(mapped, minuta);
        }
      }
    } catch (e) {
      console.error("Error al guardar proyecto:", e);
    }
  };

  const handleDeleteProject = async (projectId: string) => {
    const project = savedProjects.find(p => p.id === projectId);
    try {
      const res = await fetch(`/api/quote-projects/${projectId}`, { method: "DELETE" });
      if (res.ok) {
        const updated = savedProjects.filter(p => p.id !== projectId);
        setSavedProjects(updated);
        if (project) addChangeLog(`Se eliminó proyecto: "${project.name}" (${project.vehicleCount} vehículos)`);
        setDeleteProjectId(null);
        triggerOpportunityUpdate(updated, minuta);
      }
    } catch (e) {
      console.error("Error al eliminar proyecto:", e);
    }
  };

  const filteredProjects = savedProjects
    .filter(p => projectStatusFilter === "todos" || p.status === projectStatusFilter)
    .filter(p => p.name.toLowerCase().includes(projectSearch.toLowerCase()) || p.id.toLowerCase().includes(projectSearch.toLowerCase()))
    .sort((a, b) => new Date(b.dateISO).getTime() - new Date(a.dateISO).getTime());

  const filteredInteractions = interactions.filter((h: any) => {
    const matchType = filterHistorialType === "todos" || h.type === filterHistorialType;
    const matchDate = filterHistorialDate ? h.dateIso.includes(filterHistorialDate) : true;
    return matchType && matchDate;
  });

  const STATUS_COLORS: Record<string, string> = {
    vigente: "bg-blue-500/10 text-blue-400 border-blue-500/20",
    compra_real: "bg-green-500/10 text-green-400 border-green-500/20",
    rechazada: "bg-red-500/10 text-red-400 border-red-500/20",
    vencida: "bg-yellow-500/10 text-yellow-400 border-yellow-500/20",
  };
  const CARD_STATUS_STYLES: Record<string, string> = {
    vigente: "project-card-vigente",
    compra_real: "project-card-compra_real",
    rechazada: "project-card-rechazada",
    vencida: "project-card-vencida",
  };
  const STAGE_LABELS: Record<string, string> = {
    vigente: "Vigente",
    compra_real: "Compra real",
    rechazada: "Rechazada",
    vencida: "Vencida",
    VENTA_FUTURA: "Venta futura",
  };
  const projectBadge = (stage: string, sentAt?: string | null): { label: string; color: string } => {
    if (stage === "vigente" && sentAt) {
      return {
        label: `Enviada el ${new Date(sentAt).toLocaleDateString("es-CL", { day: "2-digit", month: "2-digit" })}`,
        color: STATUS_COLORS.vigente,
      };
    }
    return {
      label: STAGE_LABELS[stage] || stage,
      color: STATUS_COLORS[stage] || STATUS_COLORS.vigente,
    };
  };

  const fmt = (v: number) => new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP" }).format(v);

  const handleDeleteClient = async () => {
    try {
      const res = await fetch(`/api/clients/${id}`, { method: "DELETE" });
      if (res.ok) {
        window.location.href = "/clientes";
      } else {
        const data = await res.json();
        alert(data.error || "Error al eliminar el cliente");
      }
    } catch {
      alert("Error al eliminar el cliente");
    }
    setShowDeleteConfirm(false);
  };

  const persistContacts = async (updatedContacts: any[]) => {
    const primary = updatedContacts.find(c => c.isPrimary);
    const additionals = updatedContacts.filter(c => !c.isPrimary);

    const payload = {
      primaryContact: primary ? {
        id: typeof primary.id === "string" && primary.id.includes("-") ? primary.id : undefined,
        name: primary.name,
        email: primary.email || "",
        phone: primary.phone || null,
        role: primary.role || null,
      } : null,
      additionalContacts: additionals.map(c => ({
        id: typeof c.id === "string" && c.id.includes("-") ? c.id : undefined,
        name: c.name,
        email: c.email || "",
        phone: c.phone || null,
        role: c.role || null,
      }))
    };

    try {
      const res = await fetch(`/api/clients/${id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-user-id": user?.id || "",
        },
        body: JSON.stringify(payload),
      });
      if (res.status === 202) {
        const data = await res.json().catch(() => ({}));
        alert(`Solicitud enviada a jefatura. Los cambios se aplicarán cuando sean aprobados.\n\n${data.message || ""}`);
        // Revertir recargando desde la BD
        const fresh = await fetch(`/api/clients/${id}`).then(r => r.json()).catch(() => null);
        if (fresh && !fresh.error && fresh.contacts) {
          setContacts(fresh.contacts);
        }
      } else if (res.ok) {
        const data = await res.json();
        if (data.contacts) setContacts(data.contacts);
      } else {
        const data = await res.json().catch(() => ({}));
        alert(data.error || "Error al actualizar los contactos");
        const fresh = await fetch(`/api/clients/${id}`).then(r => r.json()).catch(() => null);
        if (fresh && !fresh.error && fresh.contacts) {
          setContacts(fresh.contacts);
        }
      }
    } catch (e) {
      console.error("Error al guardar contactos:", e);
      const fresh = await fetch(`/api/clients/${id}`).then(r => r.json()).catch(() => null);
      if (fresh && !fresh.error && fresh.contacts) {
        setContacts(fresh.contacts);
      }
    }
  };

  const handleSaveContact = async () => {
    if (!newContact.name.trim()) return;
    let updatedContacts = [];
    const willBePrimary = newContact.isPrimary;

    if (editingContactId !== null) {
      updatedContacts = contacts.map(c => c.id === editingContactId ? { ...c, ...newContact } : c);
      addChangeLog(`Se editó el contacto: ${newContact.name}`);
      setEditingContactId(null);
    } else {
      const tempId = Date.now().toString();
      updatedContacts = [...contacts, { ...newContact, id: tempId }];
      addChangeLog(`Se añadió contacto: ${newContact.name}${newContact.role ? ` (${newContact.role})` : ""}`);
    }

    if (willBePrimary) {
      const targetId = editingContactId !== null ? editingContactId : updatedContacts[updatedContacts.length - 1].id;
      updatedContacts = updatedContacts.map(c => ({
        ...c,
        isPrimary: c.id === targetId
      }));
    }

    setContacts(updatedContacts);
    setNewContact({ name: "", role: "", email: "", phone: "", isPrimary: false });
    setShowAddContact(false);
    await persistContacts(updatedContacts);
  };

  const handleEditContact = (contact: typeof contacts[0]) => {
    setEditingContactId(contact.id);
    setNewContact({ name: contact.name, role: contact.role || "", email: contact.email || "", phone: contact.phone ? formatPhone(contact.phone) : "", isPrimary: contact.isPrimary });
    setShowAddContact(true);
  };

  const handleDeleteContact = async (id: string | number) => {
    const removed = contacts.find(c => c.id === id);
    const updatedContacts = contacts.filter(c => c.id !== id);
    setContacts(updatedContacts);
    if (removed) addChangeLog(`Se eliminó el contacto: ${removed.name}`);
    setDeleteContactId(null);
    await persistContacts(updatedContacts);
  };
  const formatWhatsApp = (phone: string) => `https://wa.me/${phone.replace(/\D/g, "")}`;

  // Agendamiento helpers
  // Al seleccionar un día, NO abrimos el modal: el panel derecho muestra la agenda
  // de ese día. El modal se abre con el botón "Añadir Gestión".
  const handleDayClick = (day: number) => {
    const y = calendarMonth.getFullYear();
    const m = String(calendarMonth.getMonth() + 1).padStart(2, "0");
    const d = String(day).padStart(2, "0");
    // Selecciona el día y deja la fecha lista para "Añadir gestión este día".
    // El panel derecho muestra automáticamente la agenda de ese día.
    setSelectedDay(day);
    setOtherAgendaOpen(false); // colapsa el acordeón de otras gestiones al cambiar de día
    setNewEvent(prev => ({ ...prev, date: `${y}-${m}-${d}` }));
  };

  // Normaliza la fecha de una gestión a {y, m, d}. Soporta tanto el formato ISO
  // que persiste el backend ("2026-07-15") como el formato es-CL heredado
  // ("15 jul 2026" / "15 jul. 2026 09:00").
  const MONTH_ABBR_ES = ["ene","feb","mar","abr","may","jun","jul","ago","sep","oct","nov","dic"];
  const parseScheduleDate = (raw: string): { y: number; m: number; d: number } | null => {
    if (!raw) return null;
    const s = String(raw).trim();
    const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (iso) return { y: +iso[1], m: +iso[2], d: +iso[3] };
    const parts = s.split(/\s+/);
    if (parts.length >= 3) {
      const d = parseInt(parts[0], 10);
      const monthAbbr = parts[1].toLowerCase().replace(/\./g, "").slice(0, 3);
      const m = MONTH_ABBR_ES.indexOf(monthAbbr) + 1;
      const y = parseInt(parts[2], 10);
      if (d && m && y) return { y, m, d };
    }
    return null;
  };

  const getEventsForDay = (day: number) => {
    const y = calendarMonth.getFullYear();
    const m = calendarMonth.getMonth() + 1;
    return scheduleItems.filter((s: any) => {
      const p = parseScheduleDate(s.date);
      return !!p && p.d === day && p.m === m && p.y === y;
    });
  };

  // Todas las gestiones del usuario (cualquier cliente) en un día — para capacidad.
  const getMyAgendaForDay = (day: number) => {
    const y = calendarMonth.getFullYear();
    const m = calendarMonth.getMonth() + 1;
    return myAgendaItems.filter((s: any) => {
      const p = parseScheduleDate(s.date);
      return !!p && p.d === day && p.m === m && p.y === y;
    });
  };

  // Color de carga del día según cantidad de compromisos del usuario.
  const loadColor = (count: number) => {
    if (count >= 5) return "#ef4444"; // rojo — saturado
    if (count >= 3) return "#f59e0b"; // ámbar — alta
    return "#10b981";                 // verde — disponible
  };

  // Minuta helpers (la minuta por-proyecto vive en BD vía /api/minutas; este es
  // el estado inline para edición rápida — fuente: in-memory dentro de la sesión)
  const handleSaveMinuta = () => {
    setMinutaSaved(true);
    triggerOpportunityUpdate(savedProjects, minuta);
    setTimeout(() => setMinutaSaved(false), 3000);
  };

  const handlePrintMinuta = () => {
    const origin = window.location.origin;
    const fmtCLP = (n: number) => new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP" }).format(n);
    const fmtDate = (d: string) => d ? new Date(d + "T12:00:00").toLocaleDateString("es-CL", { weekday: "long", year: "numeric", month: "long", day: "numeric" }) : "Fecha por definir";

    const pompeyoParticipants = minuta.participantesPompeyo.filter(Boolean).map((p: any) => `<p style="margin:2px 0;font-size:13px;color:#475569">• ${p}</p>`).join("");
    const clientParticipants = contacts.filter((c: any) => minuta.participantesCliente.includes(c.id)).map((c: any) => `<p style="margin:2px 0;font-size:13px;color:#475569">• ${c.name} (${c.role})</p>`).join("");
    const externalParticipants = minuta.participantesExternos.filter(Boolean).map((e: any) => `<p style="margin:2px 0;font-size:13px;color:#475569">• ${e}</p>`).join("");

    const vehiculosRows = minuta.vehiculos.map((v: any) => `<tr><td>${v.marca}</td><td>${v.modelo}</td><td>${v.version}</td><td>${v.anio}</td><td>${v.cantidad}</td><td>${v.precioRef ? fmtCLP(v.precioRef) : "—"}</td><td>${v.notas || "—"}</td></tr>`).join("");
    const acuerdosRows = minuta.acuerdos.map((a: any) => `<tr><td>${a.acuerdo}</td><td>${a.responsable}</td><td>${a.fechaLimite || "—"}</td></tr>`).join("");

    const html = `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8">
<title>Minuta — ${clientData.name}</title>
<style>
  *{box-sizing:border-box}body{font-family:Arial,Helvetica,sans-serif;margin:0;padding:40px;color:#0f172a;background:#fff;font-size:14px;display:flex;flex-direction:column;min-height:100vh}
  .main-content{flex:1}
  .hdr{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #004DE6;padding-bottom:20px;margin-bottom:24px}
  .hdr-right{text-align:right}h1{font-size:22px;font-weight:900;margin:0;color:#0f172a}
  .subtitle{font-size:13px;color:#64748b;margin:4px 0 0}
  .logo{height:52px;width:auto}
  .parties{display:grid;grid-template-columns:1fr 1fr;gap:20px;margin-bottom:24px}
  .party{background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:14px}
  .party-label{font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:.05em;margin:0 0 6px}
  .party h3{margin:0 0 3px;font-size:15px;color:#0f172a}
  .party p{margin:0;font-size:12px;color:#475569}
  section{margin-bottom:22px}
  h3{font-size:11px;font-weight:700;text-transform:uppercase;color:#64748b;margin:0 0 10px;letter-spacing:.06em}
  .motivo{background:#eff6ff;border:1px solid #bfdbfe;border-radius:8px;padding:14px;margin-bottom:22px}
  .motivo .lbl{font-size:11px;font-weight:700;color:#2563eb;text-transform:uppercase;margin:0 0 4px}
  .motivo p{margin:0;font-weight:700;font-size:16px;color:#0f172a}
  .ptwo{display:grid;grid-template-columns:1fr 1fr;gap:16px}
  .ptwo .sublbl{font-size:12px;font-weight:700;color:#334155;margin-bottom:6px}
  p.body-text{font-size:13px;color:#475569;white-space:pre-wrap;margin:0}
  table{width:100%;border-collapse:collapse;font-size:12px}
  th{background:#f1f5f9;font-weight:700;font-size:10px;text-transform:uppercase;padding:7px 10px;border:1px solid #e2e8f0;text-align:left;letter-spacing:.04em}
  td{padding:7px 10px;border:1px solid #e2e8f0;color:#334155}
  .footer{margin-top:32px;padding-top:12px;border-top:1px solid #e2e8f0;display:flex;justify-content:space-between;font-size:11px;color:#94a3b8}
  @media print{body{padding:20px}@page{margin:1cm}}
</style></head><body>
<div class="main-content">
<div class="hdr">
  <img src="${origin}/logo-empresas-flotas-azul.png" class="logo" alt="Pompeyo Carrasco" />
  <div class="hdr-right">
    <h1>MINUTA DE REUNIÓN</h1>
    <p class="subtitle">${fmtDate(minuta.fecha)}</p>
    ${(minuta.horaInicio || minuta.horaFin) ? `<p class="subtitle">${minuta.horaInicio} — ${minuta.horaFin} · ${minuta.modalidad}</p>` : ""}
  </div>
</div>
<div class="parties">
  <div class="party">
    <p class="party-label">Pompeyo Carrasco Automóviles</p>
    <h3>${user?.name ?? "Vendedor Asignado"}</h3>
    <p>${user?.email ?? ""}</p>
    <p>${user?.position ?? ""} · ${user?.branch ?? ""}</p>
  </div>
  <div class="party">
    <p class="party-label">Cliente</p>
    <h3>${clientData.name}</h3>
    <p>RUT: ${clientData.rut} · ${clientData.address}</p>
    <p>${clientData.industry} · ${clientData.region}</p>
  </div>
</div>
${minuta.motivo ? `<div class="motivo"><p class="lbl">Motivo de la Reunión</p><p>${minuta.motivo}</p></div>` : ""}
${(pompeyoParticipants || clientParticipants || externalParticipants) ? `
<section><h3>Participantes</h3>
<div class="ptwo">
  <div><p class="sublbl">Por Pompeyo Carrasco:</p>${pompeyoParticipants}</div>
  <div><p class="sublbl">Por el Cliente:</p>${clientParticipants}${externalParticipants}</div>
</div></section>` : ""}
${minuta.resumen ? `<section><h3>Temas Tratados / Resumen</h3><p class="body-text">${minuta.resumen}</p></section>` : ""}
${minuta.vehiculos.length > 0 ? `
<section><h3>Vehículos de Interés Discutidos</h3>
<table><thead><tr><th>Marca</th><th>Modelo</th><th>Versión</th><th>Año</th><th>Cant.</th><th>Precio Ref.</th><th>Notas</th></tr></thead>
<tbody>${vehiculosRows}</tbody></table></section>` : ""}
${minuta.acuerdos.length > 0 ? `
<section><h3>Acuerdos y Compromisos</h3>
<table><thead><tr><th>Acuerdo</th><th>Responsable</th><th>Fecha Límite</th></tr></thead>
<tbody>${acuerdosRows}</tbody></table></section>` : ""}
${minuta.proximosPasos ? `<section><h3>Próximos Pasos</h3><p class="body-text">${minuta.proximosPasos}</p></section>` : ""}
${minuta.observaciones ? `<section><h3>Observaciones Adicionales</h3><p class="body-text">${minuta.observaciones}</p></section>` : ""}
</div>
<div class="footer">
  <span>Documento generado por CRM Pompeyo Carrasco Automóviles</span>
  <span>${new Date().toLocaleDateString("es-CL")}</span>
</div>
</body></html>`;

    const win = window.open("", "_blank");
    if (win) {
      win.document.write(html);
      win.document.close();
      win.focus();
      setTimeout(() => win.print(), 600);
    }
  };

  const TABS = [
    { key: "datos_basicos", label: "Datos Básicos", icon: <Building2 className="w-4 h-4" /> },
    { key: "negocios", label: "Negocios", icon: <Briefcase className="w-4 h-4" /> },
    { key: "historial", label: "Historial Unificado", icon: <Clock className="w-4 h-4" /> },
  ];

  const fmtFileSize = (bytes: number) => {
    if (!bytes) return "–";
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!newFileName.trim()) { setFileUploadError("Debes ingresar un nombre para el documento."); return; }
    if (file.size > 10 * 1024 * 1024) { setFileUploadError("El archivo supera el límite de 10 MB."); return; }
    setFileUploadError("");
    setUploadingFile(true);
    try {
      const reader = new FileReader();
      reader.onload = async (ev) => {
        const base64 = (ev.target?.result as string)?.split(",")[1];
        const res = await fetch(`/api/clients/${id}/files`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: newFileName.trim(),
            originalName: file.name,
            mimeType: file.type,
            sizeBytes: file.size,
            fileData: base64,
            uploadedById: user?.id,
            uploadedByName: user?.name,
          }),
        });
        if (res.ok) {
          setNewFileName("");
          if (fileInputRef.current) fileInputRef.current.value = "";
          await fetchClientFiles();
          addChangeLog(`Se adjuntó documento: "${newFileName.trim()}"`);
        } else {
          const d = await res.json();
          setFileUploadError(d.error || "Error al subir el archivo.");
        }
        setUploadingFile(false);
      };
      reader.readAsDataURL(file);
    } catch { setFileUploadError("Error al subir el archivo."); setUploadingFile(false); }
  };

  const handleDownloadFile = async (fileId: string, fileName: string, originalName: string, mimeType: string) => {
    try {
      const res = await fetch(`/api/clients/${id}/files/${fileId}`);
      if (!res.ok) return;
      const data = await res.json();
      const byteChars = atob(data.fileData);
      const byteArr = new Uint8Array(byteChars.length);
      for (let i = 0; i < byteChars.length; i++) byteArr[i] = byteChars.charCodeAt(i);
      const blob = new Blob([byteArr], { type: mimeType || "application/octet-stream" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = originalName || fileName; a.click();
      URL.revokeObjectURL(url);
    } catch {}
  };

  const handleDeleteFile = async (fileId: string, fileName: string) => {
    if (!confirm(`¿Eliminar el documento "${fileName}"?`)) return;
    try {
      await fetch(`/api/clients/${id}/files/${fileId}`, { method: "DELETE" });
      setClientFiles(prev => prev.filter(f => f.id !== fileId));
      addChangeLog(`Se eliminó documento: "${fileName}"`);
    } catch {}
  };

  // Upload file for a predefined template slot
  const handleTplFileUpload = async (e: React.ChangeEvent<HTMLInputElement>, tplName: string) => {
    const file = e.target.files?.[0];
    if (!file || !tplName) return;
    if (file.size > 10 * 1024 * 1024) { alert("El archivo supera el límite de 10 MB."); return; }
    setUploadingFile(true);
    const reader = new FileReader();
    reader.onload = async (ev) => {
      const base64 = (ev.target?.result as string)?.split(",")[1];
      try {
        const res = await fetch(`/api/clients/${id}/files`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: tplName,
            originalName: file.name,
            mimeType: file.type,
            sizeBytes: file.size,
            fileData: base64,
            uploadedById: user?.id,
            uploadedByName: user?.name,
          }),
        });
        if (res.ok) {
          await fetchClientFiles();
          addChangeLog(`Se adjuntó documento: "${tplName}"`);
        }
      } catch {} finally {
        setUploadingFile(false);
        setTplUploadId(null);
        if (tplFileInputRef.current) tplFileInputRef.current.value = "";
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSendFolder = async () => {
    if (!sendEmail.trim()) return;
    setSending(true);
    setSendResult(null);
    try {
      const res = await fetch(`/api/clients/${id}/files/send`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipientEmail: sendEmail.trim(),
          recipientName: sendName.trim(),
          fileIds: selectedSendFileIds,
          sellerEmail: user?.email,
          sellerName: user?.name,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setSendResult({ ok: true });
        addChangeLog(`Carpeta de documentos enviada a ${sendEmail.trim()}`);
      } else {
        setSendResult({ error: data.error || "Error al enviar." });
      }
    } catch { setSendResult({ error: "Error de red." }); }
    setSending(false);
  };

  const pendingSchedules = scheduleItems.filter((s: any) => s.status === "pendiente");
  let hasOverdueSchedule = false;
  let hasPendingSchedule = false;
  const _now = new Date();
  pendingSchedules.forEach((s: any) => {
    const d = new Date(`${s.date}T${s.time || "00:00"}:00`);
    if (d < _now) hasOverdueSchedule = true;
    else hasPendingSchedule = true;
  });

  return (
    <>
      <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-700 print:hidden">
        {/* Header */}
        <div className="flex flex-col gap-4">
          <Link href="/clientes" className="text-slate-400 hover:text-white flex items-center gap-2 w-fit transition-colors text-sm font-medium">
            <ArrowLeft className="w-4 h-4" />
            Volver al Listado de Clientes
          </Link>

          <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 bg-glass-gradient backdrop-blur-xl border border-dark-border rounded-2xl p-6 shadow-glass">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-xl bg-corporate-blueLight/20 flex items-center justify-center border border-corporate-blueLight/30 shrink-0">
                <Building2 className="w-8 h-8 text-corporate-blueLight" />
              </div>
              <div>
                <div className="flex items-center gap-3 mb-1">
                  <h1 className="text-2xl font-semibold text-white tracking-tight">{clientData.name}</h1>
                  <span className={`px-2.5 py-0.5 rounded-md text-xs font-bold tracking-wide ${
                    clientData.status === "Activo"
                      ? "bg-green-500/10 text-green-400 border border-green-500/20"
                      : "bg-red-500/10 text-red-400 border border-red-500/20"
                  }`}>{clientData.status}</span>
                </div>
                <p className="text-slate-400 font-medium">RUT: {clientData.rut} • {clientData.industry}</p>
              </div>
            </div>
            <div className="flex gap-2 shrink-0 items-center">
              {hasOverdueSchedule ? (
                <span className="animate-pulse flex items-center gap-2 px-4 py-2 rounded-lg bg-red-500/10 border border-red-500/20 text-red-500 text-sm font-medium">
                  <Clock className="w-4 h-4" /> Tarea Atrasada
                </span>
              ) : hasPendingSchedule ? (
                <span className="animate-pulse flex items-center gap-2 px-4 py-2 rounded-lg bg-corporate-orange/10 border border-corporate-orange/20 text-corporate-orange text-sm font-medium">
                  <Clock className="w-4 h-4" /> Tarea Pendiente
                </span>
              ) : null}
              <button onClick={() => setIsEditModalOpen(true)} className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-lg font-medium border border-dark-border transition-colors flex items-center gap-2">
                <Edit2 className="w-4 h-4 text-corporate-orange" />Editar Cliente
              </button>
              <button
                type="button"
                aria-label="Eliminar cliente"
                onClick={() => setShowDeleteConfirm(true)}
                className="btn-danger-icon"
              >
                <Trash2 className="w-5 h-5" />
              </button>
            </div>
            <DeletionRequestModal
              isOpen={showDeleteConfirm}
              onClose={() => setShowDeleteConfirm(false)}
              targetType="Client"
              targetIds={[id]}
              targetLabel={`Cliente: ${clientData.name}`}
              onSuccess={() => { setShowDeleteConfirm(false); router.push("/clientes"); }}
            />
          </div>
        </div>


        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column */}
          <div className="space-y-6">
            <div className="bg-slate-900/50 backdrop-blur-xl border border-dark-border rounded-2xl p-5">
              <h3 className="text-sm font-bold text-slate-300 uppercase tracking-wider mb-4 flex items-center gap-2">
                <Briefcase className="w-4 h-4 text-corporate-orange" />
                Detalles Comerciales
              </h3>
              <div className="space-y-4">
                <div className="p-3 bg-corporate-blue/5 border border-corporate-blue/20 rounded-xl mb-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm text-corporate-blueLight font-bold tracking-wider uppercase mb-1">Vendedor Asignado</p>
                      <p className="font-bold text-white">{clientData.assignedSeller?.name ?? "Sin asignar"}</p>
                    </div>
                    {(user?.role === "Administrador" || user?.role === "Jefatura" || !!user?.canReassignPortfolios) && (
                      <button
                        onClick={() => setShowReassignModal(true)}
                        title="Reasignar ejecutivo responsable"
                        className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all shrink-0 cursor-pointer"
                        style={{ background: "var(--badge-bg)", color: "var(--heading-text)", border: "1px solid var(--card-border)" }}
                      >
                        <ArrowRightLeft className="w-3.5 h-3.5 text-corporate-blue" /> Reasignar
                      </button>
                    )}
                  </div>
                  {clientData.assignedSeller?.email && (
                    <div className="flex items-center gap-3 mt-2 text-xs text-slate-400">
                      <span className="flex items-center gap-1"><Mail className="w-3 h-3" /> {clientData.assignedSeller.email}</span>
                    </div>
                  )}
                </div>

                <PortfolioTransferModal
                  isOpen={showReassignModal}
                  onClose={() => setShowReassignModal(false)}
                  clientIds={[id]}
                  onSuccess={() => {
                    setShowReassignModal(false);
                    fetchClientData();
                  }}
                />
                <div className="flex items-start gap-3">
                  <Briefcase className="w-5 h-5 text-slate-500 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm text-slate-400">Cartera</p>
                    <p className="font-medium text-white">{clientData.portfolio || "Sin asignar"}</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Car className="w-5 h-5 text-slate-500 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm text-slate-400">Tamaño de Flota</p>
                    <p className="font-medium text-white">
                      {clientData.vehiclesCount} vehículos
                      <span className="text-slate-500 text-sm font-normal ml-2">({getTramo(clientData.vehiclesCount)})</span>
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <RefreshCw className="w-5 h-5 text-slate-500 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm text-slate-400">Renovación de Flota</p>
                    {clientData.fleetRenewalMonths ? (
                      <>
                        <p className="font-medium text-white">
                          Cada {clientData.fleetRenewalMonths} {clientData.fleetRenewalMonths === 1 ? "mes" : "meses"}
                          {clientData.fleetRenewalMonths % 12 === 0 && clientData.fleetRenewalMonths >= 12 && (
                            <span className="text-slate-500 text-sm font-normal ml-1">
                              ({clientData.fleetRenewalMonths / 12} {clientData.fleetRenewalMonths === 12 ? "año" : "años"})
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {clientData.lastPurchaseDate
                            ? (() => {
                                const last = new Date(clientData.lastPurchaseDate);
                                const next = new Date(last);
                                next.setMonth(next.getMonth() + clientData.fleetRenewalMonths);
                                const diffMs = next.getTime() - Date.now();
                                const diffMonths = Math.round(diffMs / (1000 * 60 * 60 * 24 * 30.44));
                                const nextStr = next.toLocaleDateString("es-CL", { day: "2-digit", month: "short", year: "numeric" });
                                if (diffMs < 0) return `Renovación pendiente desde ${nextStr}`;
                                return `Próxima: ${nextStr} (en ${diffMonths} ${diffMonths === 1 ? "mes" : "meses"})`;
                              })()
                            : "Sin compras registradas — cuenta regresiva pendiente"}
                        </p>
                      </>
                    ) : (
                      <p className="text-sm text-slate-500 italic">No especificado</p>
                    )}
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <MapPin className="w-5 h-5 text-slate-500 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm text-slate-400">Dirección</p>
                    <p className="font-medium text-white">{clientData.address}</p>
                    <p className="text-sm text-slate-400">{clientData.comuna}, {clientData.region}</p>
                  </div>
                </div>
              </div>
            </div>

          </div>

          {/* Right Column */}
          <div className="lg:col-span-2 space-y-6">
            {/* Tabs */}
            <div className="flex gap-2 p-1 bg-slate-900/50 backdrop-blur-md rounded-xl border border-dark-border overflow-x-auto overflow-y-hidden custom-scrollbar">
              {TABS.map((tab) => (
                <button
                  key={tab.key}
                  onClick={() => setActiveTab(tab.key)}
                  className="px-4 py-2.5 rounded-lg text-sm font-bold tracking-wide transition-all whitespace-nowrap flex items-center gap-2"
                  style={{
                    color: activeTab === tab.key ? '#ffffff' : hoveredTab === tab.key ? 'var(--heading-text)' : 'var(--muted-text)',
                    background: activeTab === tab.key ? '#004de6' : hoveredTab === tab.key ? 'var(--table-row-hover)' : 'transparent',
                    boxShadow: activeTab === tab.key ? '0 4px 6px -1px rgba(0,0,0,0.1)' : 'none',
                  }}
                  onMouseEnter={() => setHoveredTab(tab.key)}
                  onMouseLeave={() => setHoveredTab(null)}
                >
                  {tab.icon}
                  {tab.label}
                </button>
              ))}
            </div>

            {/* ── Tab: Datos Básicos ── */}
            {activeTab === "datos_basicos" && (
              <div className="bg-slate-900/50 backdrop-blur-xl border border-dark-border rounded-2xl animate-in fade-in duration-300">

                {/* Sub-tabs */}
                <div className="flex border-b border-dark-border px-5">
                  {([
                    { key: "empresa", label: "Información de la Empresa", icon: <Building2 className="w-3.5 h-3.5" /> },
                    { key: "contactos", label: "Directorio de Contactos", icon: <Users className="w-3.5 h-3.5" /> },
                    { key: "expedientes", label: "Archivos", icon: <FolderOpen className="w-3.5 h-3.5" /> },
                  ] as const).map((st) => (
                    <button
                      key={st.key}
                      type="button"
                      onClick={() => setDatosSubTab(st.key)}
                      className="flex items-center gap-2 px-4 py-3.5 text-sm font-semibold transition-colors relative whitespace-nowrap"
                      style={{
                        color: datosSubTab === st.key ? "var(--heading-text)" : "var(--muted-text)",
                        borderBottom: datosSubTab === st.key ? "2px solid #004de6" : "2px solid transparent",
                        marginBottom: "-1px",
                      }}
                    >
                      {st.icon}
                      {st.label}
                      {false && (
                        <span className="ml-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-corporate-blue/10 text-corporate-blueLight border border-corporate-blue/20">
                          0
                        </span>
                      )}
                    </button>
                  ))}
                </div>

                {/* Sub-tab: Información de la Empresa */}
                {datosSubTab === "empresa" && (
                  <div className="p-5 animate-in fade-in duration-200">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {[
                        { icon: <Hash className="w-4 h-4" />, label: "RUT", value: clientData.rut },
                        { icon: <Briefcase className="w-4 h-4" />, label: "Industria", value: clientData.industry },
                        { icon: <Car className="w-4 h-4" />, label: "Flota", value: `${clientData.vehiclesCount} vehículos (${getTramo(clientData.vehiclesCount)})` },
                        { icon: <Globe className="w-4 h-4" />, label: "Región", value: clientData.region },
                        { icon: <MapPin className="w-4 h-4" />, label: "Provincia / Comuna", value: `${clientData.provincia} / ${clientData.comuna}` },
                        { icon: <MapPin className="w-4 h-4" />, label: "Dirección", value: clientData.address },
                        ...(clientData.website ? [{ icon: <Globe className="w-4 h-4" />, label: "Sitio Web", value: clientData.website, isLink: true }] : []),
                        { icon: <Briefcase className="w-4 h-4" />, label: "Cartera", value: clientData.portfolio },
                        { icon: <User className="w-4 h-4" />, label: "Vendedor Asignado", value: clientData.assignedSeller?.name ?? "Sin asignar" },
                      ].map((item: any, idx: number) => (
                        <div key={idx} className="flex items-start gap-3 p-3 bg-dark-surface/30 rounded-xl border border-dark-border/50">
                          <div className="text-slate-500 mt-0.5 shrink-0">{item.icon}</div>
                          <div className="min-w-0">
                            <p className="text-xs text-slate-500 font-medium uppercase tracking-wider">{item.label}</p>
                            {item.isLink && item.value ? (
                              <a href={item.value.startsWith("http") ? item.value : `https://${item.value}`} target="_blank" rel="noopener noreferrer"
                                className="font-medium text-corporate-blueLight hover:underline mt-0.5 truncate block">
                                {item.value}
                              </a>
                            ) : (
                              <p className="font-medium text-white mt-0.5">{item.value}</p>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                    {clientData.legalRepresentatives && clientData.legalRepresentatives.length > 0 && (
                      <div className="mt-6 border-t border-dark-border/50 pt-5">
                        <h4 className="text-sm font-bold text-corporate-blue uppercase tracking-wider flex items-center gap-2 mb-4">
                          <User className="w-4 h-4" />
                          Representantes Legales
                        </h4>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {clientData.legalRepresentatives.map((rep: any, idx: number) => (
                            <div key={idx} className="flex flex-col gap-1 p-3 bg-dark-surface/30 rounded-xl border border-dark-border/50">
                              <p className="text-xs text-slate-500 font-medium uppercase tracking-wider">Nombre</p>
                              <p className="font-medium text-white">{rep.name}</p>
                              <p className="text-xs text-slate-500 font-medium uppercase tracking-wider mt-1">RUT</p>
                              <p className="font-medium text-slate-300 text-sm">{rep.rut}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Sub-tab: Directorio de Contactos */}
                {datosSubTab === "contactos" && (
                  <div className="p-5 animate-in fade-in duration-200">
                    <div className="flex items-center justify-between mb-4">
                      <p className="text-sm text-slate-400">
                        {contacts.length === 0 ? "Sin contactos registrados." : `${contacts.length} contacto${contacts.length !== 1 ? "s" : ""} registrado${contacts.length !== 1 ? "s" : ""}.`}
                      </p>
                      {contacts.length < 3 ? (
                        <button
                          type="button"
                          onClick={() => { setEditingContactId(null); setNewContact({ name: "", role: "", email: "", phone: "", isPrimary: false }); setShowAddContact(true); }}
                          className="text-xs font-bold text-white bg-corporate-blue hover:bg-corporate-blueDark px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1.5 shadow-sm"
                        >
                          <Plus className="w-3.5 h-3.5" /> Nuevo Contacto
                        </button>
                      ) : (
                        <span className="text-xs text-slate-500 font-semibold italic">Límite de 3 contactos alcanzado</span>
                      )}
                    </div>

                    {showAddContact && (
                      <div className="p-4 bg-corporate-blue/5 border border-corporate-blue/20 rounded-xl mb-4 animate-in fade-in slide-in-from-top-2 duration-200">
                        <div className="flex items-center justify-between mb-3">
                          <p className="text-sm font-bold text-corporate-blueLight flex items-center gap-2">
                            <User className="w-4 h-4" />
                            {editingContactId ? "Editar Contacto" : "Nuevo Contacto"}
                          </p>
                          <button type="button" onClick={() => { setShowAddContact(false); setEditingContactId(null); }} className="text-slate-500 hover:text-white transition-colors p-1 hover:bg-slate-700 rounded-md">
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
                          <div>
                            <label className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider block mb-1">Nombre completo *</label>
                            <input type="text" placeholder="Ej: CARLOS MENDOZA" value={newContact.name} onChange={e => setNewContact({ ...newContact, name: e.target.value.toUpperCase() })} className="w-full bg-slate-900/50 border border-dark-border rounded-lg px-3 py-2 text-white focus:ring-2 focus:ring-corporate-blue outline-none text-sm placeholder:text-slate-600" />
                          </div>
                          <div>
                            <label className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider block mb-1">Cargo</label>
                            <select
                              value={newContact.role}
                              onChange={e => setNewContact({ ...newContact, role: e.target.value })}
                              className="w-full bg-slate-900/50 border border-dark-border rounded-lg px-3 py-2 text-slate-300 focus:ring-2 focus:ring-corporate-blue outline-none text-sm"
                            >
                              <option value="">Selecciona un cargo</option>
                              {roleOptions.map(r => (
                                <option key={r} value={r}>{r}</option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider block mb-1">Correo electrónico</label>
                            <input type="email" placeholder="correo@empresa.cl" value={newContact.email} onChange={e => setNewContact({ ...newContact, email: e.target.value })} className="w-full bg-slate-900/50 border border-dark-border rounded-lg px-3 py-2 text-white focus:ring-2 focus:ring-corporate-blue outline-none text-sm placeholder:text-slate-600" />
                          </div>
                          <div>
                            <label className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider block mb-1">Teléfono / WhatsApp</label>
                            <input type="tel" placeholder="+56 9 1234 5678" value={newContact.phone} onChange={e => setNewContact({ ...newContact, phone: formatPhone(e.target.value) })} className="w-full bg-slate-900/50 border border-dark-border rounded-lg px-3 py-2 text-white focus:ring-2 focus:ring-corporate-blue outline-none text-sm placeholder:text-slate-600" />
                          </div>
                        </div>
                        <div className="flex items-center justify-between pt-3 border-t border-dark-border/50">
                          <label className="flex items-center gap-2 text-sm text-slate-400 cursor-pointer select-none">
                            <input type="checkbox" checked={newContact.isPrimary} onChange={e => setNewContact({ ...newContact, isPrimary: e.target.checked })} className="rounded border-dark-border accent-corporate-orange" />
                            Marcar como Contacto Principal
                          </label>
                          <div className="flex gap-2">
                            <button type="button" onClick={() => { setShowAddContact(false); setEditingContactId(null); }} className="px-3 py-2 text-slate-400 hover:text-white text-sm font-medium transition-colors">Cancelar</button>
                            <button type="button" onClick={handleSaveContact} className="px-4 py-2 bg-corporate-blue hover:bg-corporate-blueDark text-white rounded-lg text-sm font-bold transition-colors">
                              {editingContactId ? "Guardar Cambios" : "Añadir Contacto"}
                            </button>
                          </div>
                        </div>
                      </div>
                    )}

                    {contacts.length === 0 && !showAddContact && (
                      <div className="text-center py-12 text-slate-500 text-sm">
                        <User className="w-10 h-10 mx-auto mb-3 opacity-20" />
                        Sin contactos registrados. Haz clic en &ldquo;Nuevo Contacto&rdquo; para añadir uno.
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {contacts.map((contact) => {
                        const initials = contact.name.split(" ").slice(0, 2).map((w: string) => w[0]).join("").toUpperCase();
                        const avatarColors = contact.isPrimary
                          ? "bg-corporate-orange/20 text-corporate-orange border-corporate-orange/30"
                          : "bg-corporate-blue/15 text-corporate-blueLight border-corporate-blue/25";
                        return (
                          <div key={contact.id} className="rounded-xl border border-dark-border transition-colors" style={{ background: "var(--card-bg)" }}>
                            {deleteContactId === contact.id && (
                              <div className="mx-4 mt-3 p-3 bg-red-500/10 border border-red-500/30 rounded-lg flex items-center justify-between">
                                <p className="text-xs text-red-400 font-medium">¿Eliminar a {contact.name}?</p>
                                <div className="flex gap-2">
                                  <button type="button" onClick={() => setDeleteContactId(null)} className="px-2 py-1 bg-slate-800 text-slate-300 rounded text-xs font-medium hover:bg-slate-700">Cancelar</button>
                                  <button type="button" onClick={() => handleDeleteContact(contact.id)} className="px-2 py-1 bg-red-600 hover:bg-red-700 text-white rounded text-xs font-medium">Eliminar</button>
                                </div>
                              </div>
                            )}
                            <div className="flex items-center gap-3 p-4">
                              <div className={`w-11 h-11 rounded-xl flex items-center justify-center font-bold text-sm shrink-0 border ${avatarColors}`}>
                                {initials}
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 flex-wrap mb-0.5">
                                  <p className="font-bold text-white text-sm truncate">{contact.name}</p>
                                  {contact.isPrimary && (
                                    <span className="px-1.5 py-0.5 bg-corporate-orange/10 text-corporate-orange border border-corporate-orange/20 rounded text-[9px] uppercase font-bold tracking-wider shrink-0">Principal</span>
                                  )}
                                </div>
                                <p className="text-xs text-corporate-blueLight font-medium mb-1.5">{contact.role || <span className="text-slate-600 italic">Sin cargo</span>}</p>
                                <div className="flex flex-wrap gap-x-4 gap-y-1">
                                  {contact.email && (
                                    <a href={`mailto:${contact.email}`} className="flex items-center gap-1 text-xs text-slate-400 hover:text-corporate-blueLight transition-colors">
                                      <Mail className="w-3 h-3 shrink-0" /><span className="underline underline-offset-2 truncate max-w-[140px]">{contact.email}</span>
                                    </a>
                                  )}
                                  {contact.phone && (
                                    <a href={formatWhatsApp(contact.phone)} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-xs text-slate-400 hover:text-green-400 transition-colors">
                                      <Phone className="w-3 h-3 shrink-0" /><span className="underline underline-offset-2">{formatPhone(contact.phone)}</span>
                                    </a>
                                  )}
                                </div>
                              </div>
                              <div className="flex gap-1 shrink-0">
                                <button type="button" onClick={() => handleEditContact(contact)} className="p-2 text-slate-500 hover:text-corporate-blueLight hover:bg-corporate-blue/10 rounded-lg transition-colors" title="Editar">
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>
                                <button type="button" onClick={() => setDeleteContactId(contact.id)} className="p-2 text-slate-500 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors" title="Eliminar">
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Sub-tab: Expedientes */}
                {datosSubTab === "expedientes" && (
                  <div className="p-5 animate-in fade-in duration-200">

                    {/* Hidden input for template slot upload */}
                    <input
                      ref={tplFileInputRef}
                      type="file"
                      className="hidden"
                      onChange={e => tplUploadId && handleTplFileUpload(e, tplUploadId)}
                    />

                    {/* Header with send button */}
                    <div className="flex items-center justify-between mb-5">
                      <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                        {clientFiles.length} documento{clientFiles.length !== 1 ? "s" : ""} adjunto{clientFiles.length !== 1 ? "s" : ""}
                      </p>
                      <button
                        onClick={() => { setShowSendModal(true); setSendResult(null); setSendEmail(""); setSendName(""); setSelectedSendFileIds(clientFiles.map(f => f.id)); }}
                        disabled={clientFiles.length === 0}
                        className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-bold transition-colors disabled:opacity-40 disabled:cursor-not-allowed bg-corporate-blue hover:bg-corporate-blueDark text-white"
                      >
                        <MailIcon className="w-4 h-4" />
                        Enviar Carpeta de Documentos
                      </button>
                    </div>

                    {filesLoading ? (
                      <p className="text-center text-slate-500 py-8 text-sm">Cargando documentos...</p>
                    ) : (
                      <>
                        {/* ── Documentos predeterminados ── */}
                        <p className="text-[11px] font-bold text-slate-500 uppercase tracking-widest mb-3">Documentos Requeridos</p>
                        <div className="space-y-2 mb-6">
                          {DOC_TEMPLATES.map((tpl) => {
                            const uploaded = clientFiles.filter(f => f.name === tpl.name);
                            const hasFile = uploaded.length > 0;
                            return (
                              <div
                                key={tpl.id}
                                className={`flex items-center gap-3 p-3 rounded-xl border transition-all group ${hasFile ? "bg-green-500/5 border-green-500/20" : "bg-dark-surface/20 border-dark-border/50 hover:border-dark-border"}`}
                              >
                                <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${hasFile ? "bg-green-500/15" : "bg-slate-800"}`}>
                                  {hasFile
                                    ? <CheckCircle2 className="w-4 h-4 text-green-400" />
                                    : <FileText className="w-4 h-4 text-slate-500" />}
                                </div>
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <p className="font-semibold text-white text-sm">{tpl.name}</p>
                                    <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded border uppercase tracking-wider ${CATEGORY_COLOR[tpl.category]}`}>{tpl.category}</span>
                                    {tpl.required && <span className="text-[9px] font-bold px-1.5 py-0.5 rounded border uppercase tracking-wider bg-red-500/10 text-red-400 border-red-500/20">Requerido</span>}
                                  </div>
                                  {hasFile ? (
                                    <p className="text-[11px] text-green-400 mt-0.5">{uploaded[0].originalName || uploaded[0].name} · {fmtFileSize(uploaded[0].sizeBytes)}</p>
                                  ) : (
                                    <p className="text-[11px] text-slate-500 mt-0.5">{tpl.description}</p>
                                  )}
                                </div>
                                <div className="flex gap-1 shrink-0">
                                  {hasFile ? (
                                    <>
                                      <button onClick={() => handleDownloadFile(uploaded[0].id, uploaded[0].name, uploaded[0].originalName, uploaded[0].mimeType)} className="p-1.5 rounded-lg hover:bg-corporate-blue/20 text-slate-400 hover:text-corporate-blueLight transition-colors opacity-0 group-hover:opacity-100" title="Descargar"><Download className="w-3.5 h-3.5" /></button>
                                      <button onClick={() => handleDeleteFile(uploaded[0].id, uploaded[0].name)} className="p-1.5 rounded-lg hover:bg-red-500/20 text-slate-400 hover:text-red-400 transition-colors opacity-0 group-hover:opacity-100" title="Reemplazar"><Trash2 className="w-3.5 h-3.5" /></button>
                                    </>
                                  ) : (
                                    <button
                                      disabled={uploadingFile}
                                      onClick={() => { setTplUploadId(tpl.name); setTimeout(() => tplFileInputRef.current?.click(), 50); }}
                                      className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors disabled:opacity-40"
                                      style={{ background: "var(--table-header-bg)", color: "var(--muted-text)", border: "1px solid var(--card-border)" }}
                                    >
                                      <Upload className="w-3 h-3" /> Adjuntar
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        {/* ── Documentos personalizados ── */}
                        <p className="text-[11px] font-bold text-slate-500 uppercase tracking-widest mb-3">Documentos Adicionales</p>
                        {/* Upload custom */}
                        <div className="mb-4 p-4 rounded-xl border border-dashed border-dark-border bg-dark-surface/10">
                          <div className="flex flex-col sm:flex-row gap-3">
                            <input
                              type="text"
                              placeholder="Nombre del documento (ej: Contrato Marco 2025)"
                              value={newFileName}
                              onChange={e => setNewFileName(e.target.value)}
                              className="flex-1 bg-slate-900/50 border border-dark-border rounded-lg px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:ring-2 focus:ring-corporate-blue outline-none"
                            />
                            <label
                              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-bold cursor-pointer transition-colors whitespace-nowrap ${uploadingFile ? "opacity-50 cursor-not-allowed" : ""}`}
                              style={{ background: "var(--table-header-bg)", color: "var(--muted-text)", border: "1px solid var(--card-border)" }}
                            >
                              <Upload className="w-4 h-4" />
                              {uploadingFile ? "Subiendo..." : "Adjuntar"}
                              <input ref={fileInputRef} type="file" className="hidden" disabled={uploadingFile} onChange={handleFileUpload} />
                            </label>
                          </div>
                          {fileUploadError && <div className="mt-2 flex items-center gap-2 text-xs text-red-400"><AlertCircle className="w-3.5 h-3.5 shrink-0" />{fileUploadError}</div>}
                          <p className="mt-2 text-[11px] text-slate-600">Formatos: PDF, Word, Excel, imágenes. Máximo 10 MB.</p>
                        </div>

                        {/* Custom files list (exclude predefined names) */}
                        {(() => {
                          const tplNames = DOC_TEMPLATES.map(t => t.name);
                          const custom = clientFiles.filter(f => !tplNames.includes(f.name));
                          return custom.length === 0 ? (
                            <div className="py-8 text-center border border-dashed border-dark-border rounded-xl">
                              <PackageOpen className="w-6 h-6 text-slate-600 mx-auto mb-2" />
                              <p className="text-sm text-slate-500">Sin documentos adicionales.</p>
                            </div>
                          ) : (
                            <div className="space-y-2">
                              {custom.map((f: any) => (
                                <div key={f.id} className="flex items-center gap-3 p-3 rounded-xl bg-dark-surface/30 border border-dark-border/50 hover:border-dark-border transition-all group">
                                  <FileText className="w-7 h-7 text-corporate-blueLight shrink-0" />
                                  <div className="flex-1 min-w-0">
                                    <p className="font-semibold text-white text-sm truncate">{f.name}</p>
                                    <p className="text-[11px] text-slate-500 truncate">{f.originalName || ""}{f.sizeBytes ? ` · ${fmtFileSize(f.sizeBytes)}` : ""}{f.uploadedByName ? ` · ${f.uploadedByName}` : ""}</p>
                                  </div>
                                  <div className="flex gap-1 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                                    <button onClick={() => handleDownloadFile(f.id, f.name, f.originalName, f.mimeType)} className="p-1.5 rounded-lg hover:bg-corporate-blue/20 text-slate-400 hover:text-corporate-blueLight transition-colors" title="Descargar"><Download className="w-4 h-4" /></button>
                                    <button onClick={() => handleDeleteFile(f.id, f.name)} className="p-1.5 rounded-lg hover:bg-red-500/20 text-slate-400 hover:text-red-400 transition-colors" title="Eliminar"><Trash2 className="w-4 h-4" /></button>
                                  </div>
                                </div>
                              ))}
                            </div>
                          );
                        })()}
                      </>
                    )}
                  </div>
                )}

              </div>
            )}

            {/* ── Sub-tabs Negocios ── */}
            {activeTab === "negocios" && (
              <div className="bg-slate-900/50 backdrop-blur-xl border border-dark-border rounded-2xl animate-in fade-in duration-300">

                {/* Barra de sub-tabs */}
                <div className="flex border-b border-dark-border px-5 overflow-x-auto overflow-y-hidden custom-scrollbar">
                  {([
                    { key: "cotizaciones", label: "Cotizaciones" },
                    { key: "f_and_i", label: "F&I" },
                    { key: "orden_compra", label: "Orden de Compra" },
                    { key: "nota_venta", label: "Nota de Venta" },
                    { key: "ventas", label: "Ventas" },
                    { key: "historial_ventas", label: "Historial de Ventas" },
                  ] as const).map((st) => (
                    <button
                      key={st.key}
                      onClick={() => setNegociosSubTab(st.key)}
                      className="px-4 py-3.5 text-sm font-semibold transition-colors relative whitespace-nowrap"
                      style={{
                        color: negociosSubTab === st.key ? "var(--heading-text)" : "var(--muted-text)",
                        borderBottom: negociosSubTab === st.key ? "2px solid #004de6" : "2px solid transparent",
                        marginBottom: "-1px",
                      }}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>

            {/* ── Sub-Tab: Cotizaciones ── */}
            {negociosSubTab === "cotizaciones" && (
              <div className="p-5 animate-in fade-in duration-200">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-bold text-slate-300 uppercase tracking-wider">Proyectos de Cotización</h3>
                  <button 
                    onClick={() => {
                      setProjectNameForNewQuote("");
                      setIsProjectNameModalOpen(true);
                    }} 
                    className="text-xs font-bold text-white bg-corporate-blue hover:bg-corporate-blueDark px-4 py-2 rounded-lg transition-colors flex items-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" /> Nuevo Proyecto
                  </button>
                </div>
                <div className="flex flex-col sm:flex-row gap-3 mb-5">
                  <div className="relative flex-1">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                    <input type="text" placeholder="Buscar por nombre o ID..." value={projectSearch} onChange={(e) => setProjectSearch(e.target.value)} className="w-full bg-slate-900/50 border border-dark-border rounded-lg pl-9 pr-3 py-2 text-sm text-white placeholder:text-slate-500 focus:ring-2 focus:ring-corporate-blue outline-none" />
                  </div>
                  <div className="relative">
                    <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                    <select value={projectStatusFilter} onChange={(e) => setProjectStatusFilter(e.target.value)} className="bg-slate-900/50 border border-dark-border rounded-lg pl-9 pr-8 py-2 text-sm text-white appearance-none focus:ring-2 focus:ring-corporate-blue outline-none cursor-pointer">
                      <option value="todos">Todos los estados</option>
                      <option value="vigente">Vigente</option>
                      <option value="compra_real">Compra real</option>
                      <option value="rechazada">Rechazada</option>
                      <option value="vencida">Vencida</option>
                    </select>
                  </div>
                </div>
                {filteredProjects.length === 0 ? (
                  <p className="text-center text-slate-500 py-8 text-sm">No se encontraron proyectos.</p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {filteredProjects.map((project) => (
                      <div key={project.id} className={`p-5 rounded-xl flex flex-col gap-3 group border transition-all duration-300 ${
                        CARD_STATUS_STYLES[project.status] || CARD_STATUS_STYLES.vigente
                      }`}>
                        <div className="flex items-start justify-between">
                          <div className="cursor-pointer flex-1" onClick={() => { setEditingProjectId(project.id); setSelectedProjectData(project); setIsQuoteEditorOpen(true); }}>
                            <div className="flex items-center gap-2 mb-1 flex-wrap">
                              <span className="text-xs text-corporate-blueLight font-bold tracking-wider">
                                {project.folio || 'COT-PENDIENTE'}{project.folioFinal ? ` / ${project.folioFinal}` : ''}
                              </span>
                              <span className="text-[10px] text-slate-500">•</span>
                              <span className="text-[10px] text-slate-500">{project.date}</span>
                              {project.isBlocked && (
                                <>
                                  <span className="text-[10px] text-slate-500">•</span>
                                  <span title="Cotización bloqueada por compra real">
                                    <Lock className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                                  </span>
                                </>
                              )}
                              {project.estimatedPurchaseMonth && (
                                <>
                                  <span className="text-[10px] text-slate-500">•</span>
                                  <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded border tracking-wider ${
                                    (project.estimatedPurchaseYear > new Date().getFullYear() || (project.estimatedPurchaseYear === new Date().getFullYear() && project.estimatedPurchaseMonth > new Date().getMonth() + 1))
                                      ? "bg-purple-500/10 text-purple-400 border-purple-500/20"
                                      : "bg-blue-500/10 text-blue-400 border-blue-500/20"
                                  }`}>
                                    "Proyección "
                                    {['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'][project.estimatedPurchaseMonth - 1]}
                                  </span>
                                </>
                              )}
                            </div>
                            <p className="font-bold text-white group-hover:text-corporate-blueLight transition-colors">{project.name}</p>
                          </div>
                          {(() => { const b = projectBadge(project.status, (project as any).liveStatus); return (
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase tracking-wider border ${b.color}`}>{b.label}</span>
                          ); })()}
                        </div>
                        <div className="flex items-center justify-between mt-1 pt-3 border-t border-dark-border">
                          <div className="flex items-center gap-2 text-slate-400"><Car className="w-4 h-4" /><span className="text-sm font-medium">{project.vehicleCount} vehículos</span></div>
                          <p className="font-bold text-white">{fmt(project.amount)}</p>
                        </div>
                        <div className="flex items-center gap-2 pt-2 border-t border-dark-border/50">
                          <button onClick={() => { setEditingProjectId(project.id); setSelectedProjectData(project); setIsQuoteEditorOpen(true); }} className="flex-1 px-3 py-1.5 bg-corporate-blueLight/10 text-corporate-blueLight hover:bg-corporate-blueLight/20 border border-blue-500/40 hover:border-blue-400 rounded-lg text-xs font-bold transition-colors flex items-center justify-center gap-1.5">
                            <Edit2 className="w-3 h-3" /> {project.isBlocked ? 'Ver' : 'Editar'}
                          </button>
                          {!project.isBlocked && (
                            <button
                              onClick={() => {
                                setSelectedQuoteIdForPurchase(project.id);
                                setIsPartialPurchaseModalOpen(true);
                              }}
                              className="px-3 py-1.5 bg-corporate-orange/10 text-corporate-orange hover:bg-corporate-orange/20 border border-corporate-orange/40 hover:border-corporate-orange rounded-lg text-xs font-bold transition-colors flex items-center justify-center gap-1.5"
                              title="Generar Compra Real"
                            >
                              <ShoppingBag className="w-3 h-3" /> Compra Real
                            </button>
                          )}
                          <button onClick={() => setDeleteProjectId(project.id)} className="px-3 py-1.5 bg-red-500/10 text-red-400 hover:bg-red-500/20 border border-red-500/40 hover:border-red-400 rounded-lg text-xs font-bold transition-colors flex items-center justify-center gap-1.5">
                            <Trash2 className="w-3 h-3" /> Eliminar
                          </button>
                        </div>
                        {deleteProjectId === project.id && (
                          <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-lg flex items-center justify-between animate-in fade-in duration-150">
                            <p className="text-xs text-red-400">¿Eliminar este proyecto?</p>
                            <div className="flex gap-2">
                              <button onClick={() => setDeleteProjectId(null)} className="px-2 py-1 text-xs bg-slate-800 text-slate-300 rounded border border-dark-border">No</button>
                              <button onClick={() => handleDeleteProject(project.id)} className="px-2 py-1 text-xs bg-red-600 rounded" style={{ color: "#FFFFFF" }}>Sí</button>
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* ── Sub-Tab: F&I ── */}
            {negociosSubTab === "f_and_i" && (
              <div className="p-5 animate-in fade-in duration-200">
                <FnITab clientId={id} />
              </div>
            )}

            {/* ── Sub-Tab: Orden de Compra ── */}
            {negociosSubTab === "orden_compra" && (
              <div className="p-5 animate-in fade-in duration-200">
                <OrdenCompraTab clientId={id} />
              </div>
            )}

            {/* ── Sub-Tab: Nota de Venta ── */}
            {negociosSubTab === "nota_venta" && (
              <div className="p-5 animate-in fade-in duration-200">
                <NotaVentaTab
                  clientId={id}
                  onCompleted={() => {
                    fetch(`/api/clients/${id}`)
                      .then(r => r.json())
                      .then(data => {
                        if (data && !data.error) {
                          setClientData((prev: any) => ({ ...prev, ...data, vehiclesCount: data.vehicles ?? prev.vehiclesCount }));
                        }
                      })
                      .catch(() => {});
                  }}
                />
              </div>
            )}

            {/* ── Sub-Tab: Ventas ── */}
            {negociosSubTab === "ventas" && (
              <div className="p-5 animate-in fade-in duration-200">
                <div className="py-12 text-center border border-dashed border-dark-border rounded-xl">
                  <ShoppingBag className="w-8 h-8 text-slate-600 mx-auto mb-2" />
                  <p className="text-sm text-slate-500">Módulo de Ventas en construcción.</p>
                </div>
              </div>
            )}

            {/* ── Sub-Tab: Historial de Ventas ── */}
            {negociosSubTab === "historial_ventas" && (
              <div className="p-5 animate-in fade-in duration-200">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-bold text-slate-300 uppercase tracking-wider">Historial de Ventas</h3>
                  <div className="flex gap-4 text-sm">
                    <span className="text-slate-400">Total vehículos: <strong className="text-white">{(clientData.purchases || []).reduce((a: number, p: any) => a + p.cantidad, 0)}</strong></span>
                    <span className="text-slate-400">Inversión: <strong className="text-corporate-blueLight">{fmt((clientData.purchases || []).reduce((a: number, p: any) => a + (p.precioFinal * p.cantidad), 0))}</strong></span>
                  </div>
                </div>
                {(clientData.purchases || []).length === 0 ? (
                  <div className="py-12 text-center text-sm text-slate-500 border border-dashed border-dark-border rounded-xl">
                    Sin compras registradas todavía.
                  </div>
                ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-dark-border text-left">
                        {["Cant.", "Marca", "Modelo / Versión", "Año", "Color", "P. Lista", "Desc.", "P. Final", "Cot.", "Fecha", "Estado"].map(h => (
                          <th key={h} className={`pb-3 px-2 text-xs font-bold text-slate-500 uppercase ${["P. Lista", "Desc.", "P. Final"].includes(h) ? "text-right" : ""}`}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {(clientData.purchases || []).map((p: any) => {
                        const badgeClass = p.status === "Entregado"
                          ? "bg-green-500/10 text-green-400 border-green-500/20 hover:bg-green-500/40 hover:text-green-200 cursor-pointer"
                          : p.status === "En Despacho"
                          ? "bg-yellow-500/10 text-yellow-400 border-yellow-500/20 hover:bg-yellow-500/40 hover:text-yellow-100 cursor-pointer"
                          : "bg-slate-700/40 text-slate-400 border-slate-600/30 hover:bg-slate-600/60 hover:text-white cursor-pointer";
                        return (
                          <tr key={p.id} className="border-b border-dark-border/30 hover:bg-slate-800/30 transition-colors group">
                            <td className="py-3 px-2 text-white font-bold">{p.cantidad}</td>
                            <td className="py-3 px-2 text-white font-medium">{p.marca}</td>
                            <td className="py-3 px-2"><span className="text-white">{p.modelo}</span><span className="text-slate-500 text-xs block">{p.version}</span></td>
                            <td className="py-3 px-2 text-slate-300">{p.anio}</td>
                            <td className="py-3 px-2 text-slate-300">{p.color}</td>
                            <td className="py-3 px-2 text-right text-slate-400">{fmt(p.precioLista)}</td>
                            <td className="py-3 px-2 text-right text-red-400">-{fmt(p.descuento)}</td>
                            <td className="py-3 px-2 text-right text-white font-bold">{fmt(p.precioFinal)}</td>
                            <td className="py-3 px-2"><span className="text-xs text-corporate-blueLight font-bold">{p.cotOrigen}</span></td>
                            <td className="py-3 px-2 text-xs text-slate-400">{p.date}</td>
                            <td className="py-3 px-2">
                              <span className={`text-[10px] font-bold px-2 py-1 rounded-md uppercase border transition-colors ${badgeClass}`}>{p.status}</span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                )}
              </div>
            )}

              </div>
            )}

            {/* ── Tab: Historial ── */}
            {activeTab === "historial" && (
              <div className="bg-dark-surface/50 backdrop-blur-xl border border-dark-border rounded-2xl p-5 animate-in fade-in duration-300">
                <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 mb-5">
                  <div className="flex gap-1 bg-dark-surface/50 border border-dark-border rounded-lg p-0.5 overflow-x-auto hide-scrollbar shrink-0">
                    {(["interacciones", "agendamiento", "minutas", "cambios"] as const).map(t => (
                      <button key={t} onClick={() => setHistorialTab(t)} className={`whitespace-nowrap px-4 py-2 rounded-md text-xs font-bold transition-all ${historialTab === t ? "bg-corporate-blue text-white" : "text-slate-400 hover:text-slate-300"}`}>
                        {t === "interacciones" ? "📞 Interacciones" : t === "agendamiento" ? "📅 Agenda" : t === "minutas" ? "📋 Minutas" : "📝 Auditoría de Cambios"}
                      </button>
                    ))}
                  </div>
                  {historialTab === "interacciones" && (
                    <div className="flex flex-wrap items-center gap-2 xl:justify-end">
                      <select value={filterHistorialType} onChange={(e) => setFilterHistorialType(e.target.value)} className="bg-dark-surface border border-dark-border rounded-lg px-3 py-2 text-xs font-medium text-slate-300 outline-none focus:ring-2 focus:ring-corporate-blue">
                        <option value="todos">Todos los Tipos</option>
                        {ALL_ACTIVITY_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                      </select>
                      <div className="flex items-center gap-2">
                        <input
                          type="date"
                          value={filterHistorialDate}
                          onChange={(e) => setFilterHistorialDate(e.target.value)}
                          className="bg-dark-surface border border-dark-border rounded-lg px-3 py-2 text-xs font-medium text-slate-300 outline-none focus:ring-2 focus:ring-corporate-blue"
                        />
                        {filterHistorialDate && (
                          <button
                            onClick={() => setFilterHistorialDate("")}
                            className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg text-xs"
                            title="Limpiar fecha"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button onClick={() => {
                          if (!showNewInteraction) {
                            setNewInteraction({ type: "Llamada", description: "", date: new Date().toISOString() });
                          }
                          setShowNewInteraction(!showNewInteraction);
                        }} className="text-xs font-bold text-white bg-corporate-blue hover:bg-corporate-blueDark px-3 py-2 rounded-lg transition-colors flex items-center gap-1.5 shrink-0">
                          <Plus className="w-3.5 h-3.5" /> Registrar
                        </button>
                      </div>
                    </div>
                  )}
                </div>
                {historialTab === "interacciones" && showNewInteraction && (
                  <div className="mb-6 p-5 relative z-50 bg-gradient-to-b from-dark-surface/80 to-dark-surface/40 border border-dark-border/60 rounded-2xl animate-in fade-in zoom-in-95 duration-300 shadow-xl backdrop-blur-sm">
                    <div className="flex items-center gap-2 mb-4">
                      <div className="w-8 h-8 rounded-full bg-corporate-blue/20 border border-corporate-blue/30 flex items-center justify-center text-corporate-blue">
                        <Plus className="w-4 h-4" />
                      </div>
                      <h4 className="text-sm font-semibold text-white">Registrar Nueva Interacción</h4>
                    </div>
                    
                    <div className="grid grid-cols-1 sm:grid-cols-[1fr_1.5fr] gap-4 mb-4">
                      <div className="space-y-1.5">
                        <label className="text-[10px] uppercase font-bold tracking-wider text-slate-500 ml-1">Medio de Contacto</label>
                        <div className="relative">
                          <select value={newInteraction.type} onChange={e => { setNewInteraction({ ...newInteraction, type: e.target.value }); if (e.target.value !== "Cita en Sucursal") setNotifyAbsentSeller(false); }} className="w-full bg-dark-bg/60 border border-dark-border/80 rounded-xl px-4 py-2.5 text-sm font-medium text-slate-200 appearance-none outline-none focus:ring-2 focus:ring-corporate-blue/50 focus:border-corporate-blue transition-all shadow-inner cursor-pointer">
                            <option>Llamada</option>
                            <option>Correo</option>
                            <option>WhatsApp</option>
                            <option>Cita en Sucursal</option>
                            {NON_CONTACT_ACTIVITY_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                          </select>
                          <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                        </div>
                      </div>
                      
                      <div className="space-y-1.5 relative z-50">
                        <label className="text-[10px] uppercase font-bold tracking-wider text-slate-500 ml-1">Fecha y Hora</label>
                        <PremiumDateTimePicker 
                          value={newInteraction.date} 
                          onChange={(date) => setNewInteraction({ ...newInteraction, date })} 
                        />
                      </div>
                    </div>

                    {/* Solo aplica a gestiones de HOY: si la fecha es futura, se guarda como
                        agendamiento (POST /api/schedule), que no soporta este aviso. */}
                    {newInteraction.type === "Cita en Sucursal" && !(newInteraction.date && new Date(newInteraction.date) > new Date()) && (
                      <div className="flex items-center gap-2 mb-4 p-3 bg-indigo-500/10 border border-indigo-500/20 rounded-xl select-none animate-in fade-in duration-300">
                        <input
                          type="checkbox"
                          id="notifyAbsent"
                          checked={notifyAbsentSeller}
                          onChange={(e) => setNotifyAbsentSeller(e.target.checked)}
                          className="w-4 h-4 rounded bg-dark-bg border-indigo-500/30 text-indigo-500 focus:ring-2 focus:ring-indigo-500/50 cursor-pointer accent-indigo-500"
                        />
                        <label htmlFor="notifyAbsent" className="text-xs font-medium text-indigo-300 hover:text-indigo-200 cursor-pointer transition-colors leading-tight">
                          El ejecutivo asignado no se encuentra (notificar por correo y alerta)
                        </label>
                      </div>
                    )}

                    <div className="space-y-1.5 mb-5">
                      <label className="text-[10px] uppercase font-bold tracking-wider text-slate-500 ml-1">Detalles de la Gestión</label>
                      <textarea placeholder="Describe lo que se conversó o acordó con el cliente..." value={newInteraction.description} onChange={e => setNewInteraction({ ...newInteraction, description: e.target.value })} className="w-full bg-dark-bg/60 border border-dark-border/80 rounded-xl px-4 py-3 text-sm text-slate-200 outline-none focus:ring-2 focus:ring-corporate-blue/50 focus:border-corporate-blue transition-all shadow-inner resize-none min-h-[80px] placeholder:text-slate-500/70" />
                    </div>

                    <div className="flex justify-end gap-3 pt-2 border-t border-dark-border/50 mt-2">
                      <button onClick={() => { setNewInteraction({ type: "Llamada", description: "", date: "" }); setNotifyAbsentSeller(false); setShowNewInteraction(false); }} className="px-5 py-2 text-sm font-semibold text-slate-400 hover:text-white transition-colors">
                        Cancelar
                      </button>
                      <button onClick={async () => {
                        if (!newInteraction.type || !newInteraction.description) return;
                        setIsSavingInteraction(true);
                        
                        let d = new Date();
                        if (newInteraction.date) {
                          const dateObj = new Date(newInteraction.date);
                          if (!isNaN(dateObj.getTime())) d = dateObj;
                        }

                        const isFuture = newInteraction.date && new Date(newInteraction.date) > new Date();
                        let ok = false;

                        if (isFuture) {
                          try {
                            const ymd = d.toISOString().slice(0, 10);
                            const hm  = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
                            const res = await fetch("/api/schedule", {
                              method: "POST",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({
                                clientId: id,
                                type: newInteraction.type,
                                date: ymd,
                                time: hm,
                                description: newInteraction.description,
                                createdBy: user?.name || "Usuario",
                                createdById: user?.id || undefined,
                                createdByRole: user?.role || undefined,
                              }),
                            });
                            ok = res.ok;
                            if (ok) fetchSchedule();
                          } catch (e) { console.error("Error creating schedule item:", e); }
                        } else {
                          try {
                            const res = await fetch("/api/activities", {
                              method: "POST",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({
                                clientId: id,
                                userId: user?.id,
                                type: newInteraction.type,
                                description: newInteraction.description,
                                date: d.toISOString(),
                                notifyAbsentSeller: newInteraction.type === "Cita en Sucursal" && notifyAbsentSeller,
                              }),
                            });
                            ok = res.ok;
                            if (ok) fetchInteractions();
                          } catch (e) { console.error("Error creating activity:", e); }
                        }

                        setIsSavingInteraction(false);
                        if (ok) {
                          setNewInteraction({ type: "Llamada", description: "", date: "" }); setNotifyAbsentSeller(false); setShowNewInteraction(false);
                          setToast({ message: isFuture ? "Gestión agendada exitosamente" : "Interacción registrada exitosamente", type: "success" });
                        } else {
                          setToast({ message: "No se pudo guardar. Intenta nuevamente.", type: "error" });
                        }
                      }} disabled={isSavingInteraction} className="px-6 py-2 bg-gradient-to-r from-corporate-blue to-blue-600 !text-white shadow-lg shadow-corporate-blue/20 rounded-xl text-sm font-bold hover:shadow-corporate-blue/40 hover:-translate-y-0.5 transition-all flex items-center gap-2 disabled:opacity-50 disabled:hover:translate-y-0 disabled:cursor-not-allowed">
                        <Check className="w-4 h-4" /> {isSavingInteraction ? "Guardando..." : "Guardar Interacción"}
                      </button>
                    </div>
                  </div>
                )}
                {historialTab === "interacciones" && (
                  <GlobalTimeline
                    activities={filteredInteractions}
                    scheduleItems={scheduleItems}
                    canDelete={["Administrador", "Jefatura"].includes(user?.role || "")}
                    onDeleteInteraction={(actId) => {
                      setConfirmDialog({
                        message: "¿Seguro que deseas eliminar esta interacción? Esta acción no se puede deshacer.",
                        onConfirm: async () => {
                          setConfirmDialog(null);
                          try {
                            const res = await fetch(`/api/activities/${actId}`, { method: "DELETE" });
                            if (res.ok) fetchInteractions();
                          } catch (e) { console.error("Error deleting interaction:", e); }
                        },
                      });
                    }}
                    onDeleteSchedule={(schId) => {
                      setConfirmDialog({
                        message: "¿Seguro que deseas eliminar este agendamiento? Esta acción no se puede deshacer.",
                        onConfirm: async () => {
                          setConfirmDialog(null);
                          try {
                            const res = await fetch(`/api/schedule/${schId}`, { method: "DELETE" });
                            if (res.ok) fetchSchedule();
                          } catch (e) { console.error("Error deleting schedule:", e); }
                        },
                      });
                    }}
                    onCompleteSchedule={(item) => {
                      setScheduleActionPending({ item, targetStatus: "completada" });
                    }}
                    onCancelSchedule={(item) => {
                      setScheduleActionPending({ item, targetStatus: "cancelada" });
                    }}
                    onViewMinuta={(minutaId) => {
                      const newUrl = `${window.location.pathname}?tab=historial&subtab=minutas&minutaId=${minutaId}`;
                      window.history.replaceState({}, '', newUrl);
                      setHistorialTab("minutas");
                    }}
                  />
                )}
                {historialTab === "cambios" && (
                  <div className="space-y-4">
                    {changeLogs.length === 0 && <div className="text-sm text-slate-500 py-4 text-center">No hay registros de auditoría.</div>}
                    {changeLogs.map(log => (
                      <div key={log.id} className="relative pl-6 py-1 group">
                        <div className="absolute left-0 top-3.5 w-3 h-3 rounded-full border-2 border-corporate-blue bg-dark-bg z-10" />
                        <div className="absolute left-1.5 top-5 bottom-[-1rem] w-px bg-dark-border group-last:hidden" />
                        
                        <div className="bg-dark-surface/60 border border-dark-border rounded-xl p-4 transition-colors hover:bg-dark-surface/80 shadow-sm">
                          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 mb-2">
                            <p className="text-sm font-semibold text-slate-200">{log.action}</p>
                            <div className="flex gap-2 text-[10px] sm:text-xs text-slate-400 font-medium bg-dark-bg/50 px-2.5 py-1 rounded-md border border-dark-border shadow-inner shrink-0">
                              <span>{log.user}</span>
                              <span>•</span>
                              <span>{log.date}</span>
                            </div>
                          </div>
                          
                          {log.metadata && log.metadata.diff && (
                            <div className="mt-3 bg-dark-bg/50 border border-dark-border/50 rounded-lg p-3 overflow-x-auto shadow-inner">
                              <table className="w-full text-left text-xs text-slate-300">
                                <thead>
                                  <tr className="border-b border-dark-border">
                                    <th className="pb-1.5 font-medium text-slate-400">Campo Modificado</th>
                                    <th className="pb-1.5 font-medium text-slate-400">Valor Anterior</th>
                                    <th className="pb-1.5 font-medium text-slate-400">Valor Nuevo</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {Object.entries(log.metadata.diff).map(([key, value]: [string, any]) => (
                                    <tr key={key} className="border-b border-dark-border/30 last:border-0">
                                      <td className="py-2 pr-2 font-bold text-slate-300">{key}</td>
                                      <td className="py-2 pr-2 text-red-400/90 line-through decoration-red-400/50">{typeof value.old === 'object' ? JSON.stringify(value.old) : String(value.old)}</td>
                                      <td className="py-2 text-emerald-400 font-medium">{typeof value.new === 'object' ? JSON.stringify(value.new) : String(value.new)}</td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                    <div className="pt-6 pb-2 flex justify-center">
                      <p className="text-[10px] text-slate-500 bg-dark-surface/40 px-3 py-1.5 rounded-full border border-dark-border flex items-center gap-1.5">
                        <Lock className="w-3 h-3" /> Este registro es inmutable y está auditado criptográficamente.
                      </p>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ── Sub-Tab: Agendamiento (ahora en Historial Unificado) ── */}
            {activeTab === "historial" && historialTab === "agendamiento" && (() => {
              const year = calendarMonth.getFullYear();
              const month = calendarMonth.getMonth();
              const firstDay = (new Date(year, month, 1).getDay() + 6) % 7; // Monday = 0
              const daysInMonth = new Date(year, month + 1, 0).getDate();
              const dayNames = ["Lu", "Ma", "Mi", "Ju", "Vi", "Sá", "Do"];
              const monthName = calendarMonth.toLocaleDateString("es-CL", { month: "long", year: "numeric" });

              // Tarjeta reutilizable de una gestión (usada en agenda del día y agrupado por mes)
              const renderScheduleCard = (item: any) => (
                <ScheduleEventCard 
                  key={item.id}
                  item={item}
                  statusMeta={statusMeta}
                  onComplete={(it) => { setScheduleActionPending({ item: it, targetStatus: "completada" }); setScheduleActionComment(""); }}
                  onCancel={(it) => { setScheduleActionPending({ item: it, targetStatus: "cancelada" }); setScheduleActionComment(""); }}
                  onReopen={(it) => updateScheduleStatus(it, "pendiente")}
                  onReschedule={(it) => { setRescheduleTarget(it); setRescheduleDraft({ date: it.date || "", time: it.time || "", comment: "" }); }}
                  onViewMinuta={(minutaId) => {
                    const newUrl = `${window.location.pathname}?tab=historial&subtab=minutas&minutaId=${minutaId}`;
                    window.history.replaceState({}, '', newUrl);
                    setHistorialTab("minutas");
                  }}
                  onCreateMinuta={(itemId) => {
                    setInitialScheduleItemIdForMinuta(itemId);
                    setHistorialTab("minutas");
                  }}
                  onDelete={["Administrador", "Jefatura"].includes(user?.role || "") ? (it) => {
                    setConfirmDialog({
                      message: "¿Seguro que deseas eliminar este agendamiento? Esta acción no se puede deshacer.",
                      onConfirm: async () => {
                        setConfirmDialog(null);
                        try {
                          const res = await fetch(`/api/schedule/${it.id}`, { method: "DELETE" });
                          if (res.ok) fetchSchedule();
                        } catch (e) { console.error("Error deleting schedule:", e); }
                      },
                    });
                  } : undefined}
                />
              );

              // Agrupar TODAS las gestiones por mes (orden cronológico ascendente)
              const monthGroups = (() => {
                const groups = new Map<string, { key: string; label: string; items: any[] }>();
                for (const s of scheduleItems) {
                  const p = parseScheduleDate(s.date);
                  const key = p ? `${p.y}-${String(p.m).padStart(2, "0")}` : "9999-99";
                  const label = p
                    ? new Date(p.y, p.m - 1, 1).toLocaleDateString("es-CL", { month: "long", year: "numeric" })
                    : "Sin fecha";
                  if (!groups.has(key)) groups.set(key, { key, label, items: [] });
                  groups.get(key)!.items.push({ ...s, _p: p });
                }
                const arr = Array.from(groups.values()).sort((a, b) => b.key.localeCompare(a.key));
                arr.forEach(g => g.items.sort((a, b) => {
                  if (!a._p) return 1;
                  if (!b._p) return -1;
                  return b._p.d - a._p.d;
                }));
                return arr;
              })();

              // Agenda del día seleccionado
              const selectedDayEvents = selectedDay ? getEventsForDay(selectedDay) : [];
              // Tus otras gestiones ese día (otros clientes) — para evaluar capacidad
              const selectedDayMyAgenda = selectedDay ? getMyAgendaForDay(selectedDay) : [];
              const selectedDayOtherClients = selectedDayMyAgenda.filter((s: any) => s.clientId !== id);
              const selectedDayTotalLoad = selectedDayMyAgenda.filter((s: any) => s.status === "pendiente").length;
              const selectedDayLabel = selectedDay
                ? new Date(year, month, selectedDay).toLocaleDateString("es-CL", { weekday: "long", day: "numeric", month: "long" })
                : "";

              return (
                <div className="grid grid-cols-1 lg:grid-cols-[5fr_7fr] gap-4 animate-in fade-in duration-300">
                  {/* Left: Calendario pequeño */}
                  <div className="rounded-2xl p-5 bg-gradient-to-br from-dark-surface/80 to-dark-surface/40 border border-dark-border/60 shadow-lg backdrop-blur-sm relative overflow-hidden">
                    {/* Glow de fondo para ambientación premium */}
                    <div className="absolute -top-12 -right-12 w-32 h-32 bg-corporate-blue/10 rounded-full blur-3xl pointer-events-none" />
                    <div className="flex items-center justify-between mb-4 relative z-10">
                      <h3 className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Calendario</h3>
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => setCalendarMonth(new Date(year, month - 1, 1))}
                          className="p-1.5 rounded-lg transition-colors bg-dark-bg/60 text-slate-400 hover:text-slate-200 hover:bg-dark-border"
                        ><ChevronLeft className="w-4 h-4" /></button>
                        <span className="text-xs font-bold capitalize w-24 text-center text-slate-200">{monthName}</span>
                        <button
                          onClick={() => setCalendarMonth(new Date(year, month + 1, 1))}
                          className="p-1.5 rounded-lg transition-colors bg-dark-bg/60 text-slate-400 hover:text-slate-200 hover:bg-dark-border"
                        ><ChevronRight className="w-4 h-4" /></button>
                      </div>
                    </div>
                    
                    <div className="grid grid-cols-7 gap-px relative z-10 rounded-xl overflow-hidden shadow-inner" style={{ background: "var(--card-border)", border: "1px solid var(--card-border)" }}>
                      {dayNames.map(d => (
                        <div key={d} className="text-center py-1.5 mb-px text-[10px] font-bold uppercase" style={{ background: "var(--table-header-bg)", color: "var(--muted-text)" }}>{d}</div>
                      ))}
                      {Array.from({ length: firstDay }).map((_, i) => (
                        <div key={`e-${i}`} className="h-10" style={{ background: "var(--card-bg)", opacity: 0.5 }} />
                      ))}
                      {Array.from({ length: daysInMonth }).map((_, i) => {
                        const day = i + 1;
                        const dayEvents = getEventsForDay(day);
                        const hasEvent = dayEvents.length > 0;
                        const myLoad = getMyAgendaForDay(day).filter((s: any) => s.status === "pendiente").length;
                        const isToday = day === new Date().getDate() && month === new Date().getMonth() && year === new Date().getFullYear();
                        const isSelected = selectedDay === day;
                        return (
                          <div
                            key={day}
                            onClick={() => handleDayClick(day)}
                            title={myLoad > 0 ? `${myLoad} gestión${myLoad !== 1 ? "es" : ""} tuya${myLoad !== 1 ? "s" : ""} este día` : undefined}
                            className={`h-10 relative cursor-pointer transition-all duration-200 flex flex-col items-center justify-center ${
                              isSelected
                                ? "bg-corporate-blue text-white shadow-[inset_0_0_10px_rgba(0,0,0,0.2)]"
                                : isToday
                                ? "bg-slate-700/40 !text-white font-bold ring-1 ring-slate-500/40"
                                : "bg-[var(--card-bg)] text-[var(--muted-text)] hover:bg-[var(--table-row-hover)]"
                            }`}
                          >
                            <span className={`text-xs font-medium z-10 ${isSelected ? 'scale-110 font-bold' : ''}`}>{day}</span>
                            
                            {/* Indicador de capacidad total (usuario) */}
                            {myLoad > 0 && !isSelected && (
                              <span
                                className="absolute -top-1 -right-1 min-w-[14px] h-[14px] px-1 rounded-full text-[8px] font-bold text-white flex items-center justify-center shadow-sm z-20"
                                style={{ background: loadColor(myLoad) }}
                              >{myLoad}</span>
                            )}
                            
                            {/* Puntos de gestiones (este cliente) */}
                            {hasEvent && (
                              <div className="absolute bottom-1.5 left-1/2 -translate-x-1/2 flex gap-[3px] z-10">
                                {dayEvents.slice(0, 3).map((_ev, idx) => (
                                  <div key={idx} className={`w-1 h-1 rounded-full ${isSelected ? 'bg-white' : 'bg-corporate-orange/80'}`} />
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                      {/* Trailing empty cells */}
                      {Array.from({ length: (7 - ((firstDay + daysInMonth) % 7)) % 7 }).map((_, i) => (
                        <div key={`t-${i}`} className="h-10" style={{ background: "var(--card-bg)", opacity: 0.5 }} />
                      ))}
                    </div>

                    <div className="flex items-center justify-center gap-3 mt-4 text-[9px] text-slate-500 relative z-10 font-medium">
                      <span className="flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full" style={{ background: "#10b981" }} />1-2</span>
                      <span className="flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full" style={{ background: "#f59e0b" }} />3-4</span>
                      <span className="flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full" style={{ background: "#ef4444" }} />5+</span>
                      <span className="flex items-center gap-1.5 ml-2"><span className="w-1.5 h-1.5 rounded-full bg-corporate-orange/80" />cliente</span>
                    </div>

                    <button
                      onClick={() => {
                        const base = { type: "Reunión Sucursal", date: "", time: "", description: "", location: "", assigneeId: "", assignedRole: "" };
                        if (selectedDay) {
                          const y = calendarMonth.getFullYear();
                          const m = String(calendarMonth.getMonth() + 1).padStart(2, "0");
                          const d = String(selectedDay).padStart(2, "0");
                          base.date = `${y}-${m}-${d}`;
                        }
                        setNewEvent(base);
                        setShowAgendamientoModal(true);
                      }}
                      className="mt-5 w-full text-xs font-bold !text-white bg-gradient-to-r from-corporate-blue to-blue-600 shadow-lg shadow-corporate-blue/20 hover:shadow-corporate-blue/40 px-3 py-2.5 rounded-xl transition-all hover:-translate-y-0.5 flex items-center justify-center gap-1.5 relative z-10"
                    >
                      <Plus className="w-4 h-4" /> Añadir Gestión
                    </button>
                  </div>

                  {/* Right: Agenda del día seleccionado o Próximas gestiones por mes */}
                  <div className="rounded-2xl p-4" style={{ background: "var(--card-bg)", border: "1px solid var(--card-border)" }}>
                    {selectedDay ? (
                      /* ── Agenda del día seleccionado ── */
                      <>
                        <div className="flex items-center justify-between mb-3 gap-2">
                          <div className="min-w-0">
                            <h4 className="text-sm font-bold uppercase tracking-wider truncate" style={{ color: "var(--heading-text)" }}>
                              Agenda del día
                            </h4>
                            <p className="text-xs capitalize mt-0.5" style={{ color: "var(--muted-text)" }}>{selectedDayLabel}</p>
                          </div>
                          <button
                            onClick={() => setSelectedDay(null)}
                            className="text-xs font-semibold px-2.5 py-1 rounded-lg transition-colors shrink-0"
                            style={{ background: "var(--table-header-bg)", color: "var(--muted-text)" }}
                          >
                            ← Ver todas
                          </button>
                        </div>

                        {/* Resumen de capacidad: total de gestiones tuyas (todos los clientes) ese día */}
                        <div
                          className="flex items-center gap-2 mb-4 px-3 py-2 rounded-xl"
                          style={{ background: "var(--table-header-bg)", border: `1px solid ${loadColor(selectedDayTotalLoad)}33` }}
                        >
                          <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: loadColor(selectedDayTotalLoad) }} />
                          <span className="text-xs font-semibold" style={{ color: "var(--foreground)" }}>
                            {selectedDayTotalLoad === 0
                              ? "Día libre — sin gestiones tuyas"
                              : `${selectedDayTotalLoad} gestión${selectedDayTotalLoad !== 1 ? "es" : ""} tuya${selectedDayTotalLoad !== 1 ? "s" : ""} este día`}
                          </span>
                          <span className="ml-auto text-[10px] font-bold uppercase" style={{ color: loadColor(selectedDayTotalLoad) }}>
                            {selectedDayTotalLoad >= 5 ? "Saturado" : selectedDayTotalLoad >= 3 ? "Carga alta" : "Disponible"}
                          </span>
                        </div>

                        {/* Gestiones de este cliente */}
                        <p className="text-[10px] font-bold uppercase tracking-wider mb-2" style={{ color: "var(--muted-text)" }}>Este cliente</p>
                        {selectedDayEvents.length === 0 ? (
                          <div className="flex-1 flex flex-col items-center justify-center text-center py-10 px-4 mt-2 rounded-2xl border border-dashed border-dark-border/80 bg-dark-bg/20">
                            <div className="w-14 h-14 rounded-full bg-dark-border/40 flex items-center justify-center mb-4 text-slate-500/80 shadow-inner">
                              <Calendar className="w-6 h-6" />
                            </div>
                            <p className="text-sm font-bold text-slate-300 mb-1.5 tracking-wide">Día Despejado</p>
                            <p className="text-xs text-slate-500 max-w-[220px] leading-relaxed">
                              No tienes gestiones programadas con este cliente para el {selectedDayLabel}.
                            </p>
                          </div>
                        ) : (
                          <div className="space-y-2.5">
                            {selectedDayEvents.map(renderScheduleCard)}
                          </div>
                        )}

                        {/* Tus otras gestiones ese día (otros clientes) — acordeón colapsable */}
                        {selectedDayOtherClients.length > 0 && (
                          <div className="mt-4">
                            <button
                              onClick={() => setOtherAgendaOpen(o => !o)}
                              className="w-full flex items-center gap-2 py-1.5 transition-colors"
                              style={{ color: "var(--muted-text)" }}
                            >
                              <ChevronRight
                                className="w-3.5 h-3.5 shrink-0 transition-transform"
                                style={{ transform: otherAgendaOpen ? "rotate(90deg)" : "rotate(0deg)" }}
                              />
                              <span className="text-[10px] font-bold uppercase tracking-wider">
                                Tus otras gestiones ({selectedDayOtherClients.length})
                              </span>
                              <span className="ml-auto text-[9px] font-semibold normal-case opacity-70">
                                {otherAgendaOpen ? "ocultar" : "ver"}
                              </span>
                            </button>
                            {otherAgendaOpen && (
                              <div className="space-y-2 mt-2">
                                {selectedDayOtherClients.map((item: any) => (
                                  <a
                                    key={item.id}
                                    href={`/clientes/${item.clientId}?tab=historial&subtab=agendamiento`}
                                    className="block p-3 rounded-xl transition-colors"
                                    style={{ background: "var(--table-header-bg)", border: "1px solid var(--card-border)" }}
                                  >
                                    <div className="flex items-center justify-between gap-2 mb-0.5">
                                      <span className="text-xs font-bold truncate" style={{ color: "var(--corporate-blueLight, #3b82f6)" }}>{item.clientName}</span>
                                      <span className="text-[10px] shrink-0 flex items-center gap-1" style={{ color: "var(--muted-text)" }}>
                                        <Clock className="w-2.5 h-2.5" />{item.time || "—"}
                                      </span>
                                    </div>
                                    <p className="text-xs font-semibold truncate" style={{ color: "var(--foreground)" }}>{item.type}</p>
                                    {item.description && <p className="text-[11px] line-clamp-1" style={{ color: "var(--muted-text)" }}>{item.description}</p>}
                                  </a>
                                ))}
                              </div>
                            )}
                          </div>
                        )}

                      </>
                    ) : (
                      /* ── Próximas gestiones agrupadas por mes ── */
                      <>
                        <div className="flex items-center justify-between mb-4">
                          <h4 className="text-sm font-bold uppercase tracking-wider" style={{ color: "var(--heading-text)" }}>
                            Próximas Gestiones
                          </h4>
                          <span className="text-xs font-semibold px-2 py-0.5 rounded-full" style={{ background: "var(--table-header-bg)", color: "var(--muted-text)" }}>
                            {scheduleItems.length} total
                          </span>
                        </div>
                        {scheduleItems.length === 0 ? (
                          <div className="text-center py-10" style={{ color: "var(--muted-text)" }}>
                            <Calendar className="w-8 h-8 mx-auto mb-2 opacity-30" />
                            <p className="text-sm">No hay gestiones agendadas.</p>
                            <p className="text-xs mt-1 opacity-70">Usa el calendario para añadir una.</p>
                          </div>
                        ) : (
                          <div className="space-y-5 max-h-[520px] overflow-y-auto pr-1">
                            {monthGroups.map(group => (
                              <div key={group.key}>
                                <div className="flex items-center gap-2 mb-2.5 sticky top-0 z-10 py-1" style={{ background: "var(--card-bg)" }}>
                                  <h5 className="text-xs font-bold uppercase tracking-wider capitalize" style={{ color: "var(--corporate-blueLight, #3b82f6)" }}>
                                    {group.label}
                                  </h5>
                                  <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full" style={{ background: "var(--table-header-bg)", color: "var(--muted-text)" }}>
                                    {group.items.length}
                                  </span>
                                  <div className="flex-1 h-px" style={{ background: "var(--card-border)" }} />
                                </div>
                                <div className="space-y-2.5">
                                  {group.items.map(renderScheduleCard)}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>
              );
            })()}

            {/* ── Sub-Tab: Minutas ── */}
            {activeTab === "historial" && historialTab === "minutas" && (
              <div className="bg-slate-900/50 backdrop-blur-xl border border-dark-border rounded-2xl p-5 animate-in fade-in duration-300">
                <MinutasTab 
                  clientId={id} 
                  contacts={contacts} 
                  clientName={clientData.name} 
                  onAddChangeLog={addChangeLog} 
                  initialScheduleItemId={initialScheduleItemIdForMinuta || undefined}
                  onClearInitialScheduleItemId={() => setInitialScheduleItemIdForMinuta(null)}
                />
              </div>
            )}

          </div>
        </div>
      </div>

      <NewClientModal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        initialData={clientInitialData}
        currentUserId={user?.id}
        currentUserRole={user?.role}
        onSave={async (formData: any) => {
          // Actualización optimista: refleja cambios de inmediato antes de esperar la API
          setClientData((prev: any) => ({
            ...prev,
            name:               formData.name               ?? prev.name,
            rut:                formData.rut                ?? prev.rut,
            industry:           formData.industry           ?? prev.industry,
            size:               formData.size               ?? prev.size,
            fleetSize:          formData.fleetSize          ?? prev.fleetSize,
            region:             formData.region             ?? prev.region,
            provincia:          formData.provincia          ?? prev.provincia,
            comuna:             formData.comuna             ?? prev.comuna,
            address:            formData.address            ?? prev.address,
            website:            formData.website            ?? prev.website,
            vehiclesCount:      formData.vehicleCount       ?? prev.vehiclesCount,
            fleetRenewalMonths: formData.fleetRenewalMonths ?? prev.fleetRenewalMonths,
            portfolio:          formData.portfolio          ?? prev.portfolio,
          }));
          if (formData.primaryContact?.name) {
            setContacts([
              { id: formData.primaryContact.id || contacts[0]?.id || "1", ...formData.primaryContact, isPrimary: true },
              ...(formData.additionalContacts ?? []).map((c: any, i: number) => ({
                id: c.id || contacts[i + 1]?.id || (Date.now() + i).toString(),
                ...c,
                isPrimary: false,
              })),
            ]);
          }
          // Auditoría detallada: registrar qué campos cambiaron
          const changedFields: string[] = [];
          if (formData.name && formData.name !== clientData.name) changedFields.push("Razón Social");
          if (formData.rut && formData.rut !== clientData.rut) changedFields.push("RUT");
          if (formData.industry && formData.industry !== clientData.industry) changedFields.push("Industria");
          if (formData.region && formData.region !== clientData.region) changedFields.push("Región");
          if (formData.address !== clientData.address) changedFields.push("Dirección");
          if ((formData.vehicleCount ?? clientData.vehiclesCount) !== clientData.vehiclesCount) changedFields.push("Cantidad de vehículos");
          if (formData.portfolio && formData.portfolio !== clientData.portfolio) changedFields.push("Cartera");
          if (formData.primaryContact?.name || formData.primaryContact?.email || formData.primaryContact?.phone) changedFields.push("Datos de contacto");
          addChangeLog(`Datos actualizados${changedFields.length > 0 ? `: ${changedFields.join(", ")}` : " (sin cambios detectados)"}`);
          // Persistencia al backend. Si el usuario es Vendedor, el endpoint creará una
          // solicitud de cambio (status 202) en lugar de aplicar directamente.
          try {
            const res = await fetch(`/api/clients/${id}`, {
              method: "PATCH",
              headers: {
                "Content-Type": "application/json",
                "x-user-id": user?.id || "",
              },
              body: JSON.stringify(formData),
            });
            if (res.status === 202) {
              // Solicitud pendiente: notificar al usuario y revertir UI local
              const data = await res.json().catch(() => ({}));
              alert(`Solicitud enviada a jefatura. Los cambios se aplicarán cuando sean aprobados.\n\n${data.message || ""}`);
              // Recargar cliente para revertir cambios locales no aprobados
              const fresh = await fetch(`/api/clients/${id}`).then(r => r.json()).catch(() => null);
              if (fresh && !fresh.error) {
                setClientData((prev: any) => ({ ...prev, ...fresh, vehiclesCount: fresh.vehicles ?? prev.vehiclesCount }));
                if (fresh.contacts) setContacts(fresh.contacts);
              }
            } else if (res.ok) {
              const data = await res.json();
              setClientData((prev: any) => ({ ...prev, ...data, vehiclesCount: data.vehicles ?? prev.vehiclesCount }));
              if (data.contacts) setContacts(data.contacts);
              setShowClientSavedModal(true);
            } else {
              const data = await res.json().catch(() => ({}));
              alert(`Error al guardar cambios: ${data.error || "Ocurrió un error inesperado"}`);
              const fresh = await fetch(`/api/clients/${id}`).then(r => r.json()).catch(() => null);
              if (fresh && !fresh.error) {
                setClientData((prev: any) => ({ ...prev, ...fresh, vehiclesCount: fresh.vehicles ?? prev.vehiclesCount }));
                if (fresh.contacts) setContacts(fresh.contacts);
              }
            }
          } catch { /* sin DB – cambio local ya aplicado */ }
        }}
      />
      {/* Modal éxito datos guardados */}
      {showClientSavedModal && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4" style={{ background: "rgba(0,0,0,0.85)" }}>
          <div className="rounded-2xl p-8 max-w-sm w-full text-center shadow-2xl animate-in zoom-in-95 duration-200"
            style={{ background: "var(--card-bg)", border: "1px solid var(--card-border)" }}>
            <div className="w-16 h-16 rounded-full bg-green-500/15 flex items-center justify-center mx-auto mb-4">
              <svg className="w-8 h-8 text-green-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <h3 className="text-lg font-bold mb-1" style={{ color: "var(--card-text)" }}>¡Datos guardados exitosamente!</h3>
            <p className="text-sm mb-6" style={{ color: "var(--muted-text)" }}>Los datos del cliente han sido actualizados.</p>
            <button
              onClick={() => { setShowClientSavedModal(false); setIsEditModalOpen(false); }}
              className="px-6 py-2.5 rounded-xl bg-corporate-blue hover:bg-corporate-blueDark text-white text-sm font-semibold transition-all cursor-pointer"
            >
              Aceptar
            </button>
          </div>
        </div>
      )}

      <QuoteProjectEditor
        isOpen={isQuoteEditorOpen}
        onClose={() => {
          setIsQuoteEditorOpen(false);
          setEditingProjectId(null);
          setSelectedProjectData(null);
          setProjectNameForNewQuote("");
        }}
        client={clientData}
        initialData={selectedProjectData}
        onSave={handleSaveProject}
      />

      <ProjectNameModal
        isOpen={isProjectNameModalOpen}
        onClose={() => {
          setIsProjectNameModalOpen(false);
          setProjectNameForNewQuote("");
        }}
        onConfirm={handleConfirmProjectName}
        clientName={clientData.name}
      />

      {selectedQuoteIdForPurchase && (
        <PartialPurchaseModal
          isOpen={isPartialPurchaseModalOpen}
          onClose={() => {
            setIsPartialPurchaseModalOpen(false);
            setSelectedQuoteIdForPurchase(null);
          }}
          quoteId={selectedQuoteIdForPurchase}
          onSuccess={fetchProjects}
        />
      )}

      {/* ── Agendamiento Modal ── */}
      {showAgendamientoModal && (() => {
        const year = calendarMonth.getFullYear();
        const month = calendarMonth.getMonth();
        const monthNameShort = calendarMonth.toLocaleDateString("es-CL", { month: "long" });
        // Las gestiones del día mostradas en el modal siguen la fecha elegida en el
        // input, no solo el día clickeado en el calendario.
        const modalDate = parseScheduleDate(newEvent.date);
        const dayEvents = modalDate
          ? scheduleItems.filter((s: any) => {
              const p = parseScheduleDate(s.date);
              return !!p && p.d === modalDate.d && p.m === modalDate.m && p.y === modalDate.y;
            })
          : [];
        const modalDateLabel = modalDate
          ? new Date(modalDate.y, modalDate.m - 1, modalDate.d).toLocaleDateString("es-CL", { day: "numeric", month: "long", year: "numeric" })
          : null;
        const confirmGestion = async () => {
          if (!newEvent.description.trim() || !newEvent.date) return;
          if (submittingGestionRef.current) return; // evita doble creación
          submittingGestionRef.current = true;
          setSavingGestion(true);
          const d = new Date(newEvent.date + "T" + (newEvent.time || "09:00"));
          const dayNum = d.getDate();
          const monthAbbr = d.toLocaleDateString("es-CL", { month: "short" });
          const yearNum = d.getFullYear();
          const dateStr = `${dayNum} ${monthAbbr} ${yearNum} ${newEvent.time || "09:00"}`;

          // Persistir como ScheduleItem (visible para todos los usuarios)
          let ok = false;
          try {
            const res = await fetch("/api/schedule", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                clientId: id,
                type: newEvent.type,
                date: newEvent.date,
                time: newEvent.time || "09:00",
                description: newEvent.description,
                location: newEvent.location || "",
                createdBy: user?.name || "Usuario",
                createdById: user?.id || undefined,
                createdByRole: user?.role || undefined,
                assigneeId: newEvent.assigneeId || undefined,
                assignedRole: newEvent.assignedRole || undefined,
              }),
            });
            ok = res.ok;
          } catch { ok = false; }

          submittingGestionRef.current = false;
          setSavingGestion(false);

          if (ok) {
            // Re-fetch activities and schedule items para traer los IDs y relaciones reales
            fetchInteractions();
            fetchSchedule();
            fetchMyAgenda();
            setNewEvent({ type: "Reunión Sucursal", date: "", time: "", description: "", location: "", assigneeId: "", assignedRole: "" });
            setShowAgendamientoModal(false);
            setToast({ message: "Agendamiento creado exitosamente", type: "success" });
          } else {
            setToast({ message: "No se pudo crear el agendamiento. Intenta nuevamente.", type: "error" });
          }
          setTimeout(() => setToast(null), 3000);
        };
        return (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-dark-bg/80 backdrop-blur-md" onClick={() => setShowAgendamientoModal(false)} />
            <div
              className="relative w-full max-w-2xl rounded-2xl shadow-2xl animate-in fade-in zoom-in-95 duration-200 overflow-hidden bg-gradient-to-br from-dark-surface/90 to-dark-bg border border-dark-border/60"
            >
              {/* Header */}
              <div className="flex items-center justify-between px-6 py-5 border-b border-dark-border/50 bg-dark-surface/40">
                <h3 className="font-bold text-lg flex items-center gap-2 text-slate-100">
                  <div className="w-8 h-8 rounded-lg bg-corporate-blue/10 flex items-center justify-center border border-corporate-blue/20">
                    <Calendar className="w-4 h-4 text-corporate-blue" />
                  </div>
                  {modalDateLabel ? `Gestión — ${modalDateLabel}` : "Nueva Gestión"}
                </h3>
                <button
                  onClick={() => setShowAgendamientoModal(false)}
                  className="p-2 rounded-xl transition-all cursor-pointer text-slate-400 hover:text-white hover:bg-dark-border/80 border border-transparent hover:border-dark-border"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-dark-border/50">
                {/* Left: Form */}
                <div className="p-6 space-y-4">
                  <p className="text-xs font-bold uppercase tracking-widest text-slate-500 mb-2">Añadir Gestión</p>
                  
                  <div className="space-y-1">
                    <label className="text-[10px] uppercase font-bold text-slate-400 px-1">Tipo de Gestión</label>
                    <select
                      value={newEvent.type}
                      onChange={e => setNewEvent({ ...newEvent, type: e.target.value })}
                      className="w-full rounded-xl px-4 py-2.5 text-sm outline-none transition-all focus:ring-2 focus:ring-corporate-blue/50 bg-dark-bg/60 border border-dark-border text-slate-200"
                    >
                      <optgroup label="── Reuniones ──" className="bg-dark-surface text-slate-400 font-bold">
                        <option value="Reunión Terreno" className="text-slate-200 font-medium">Reunión Terreno</option>
                        <option value="Reunión Sucursal" className="text-slate-200 font-medium">Reunión Sucursal</option>
                        <option value="Reunión OnLine" className="text-slate-200 font-medium">Reunión OnLine</option>
                      </optgroup>
                      <optgroup label="── Tareas e interacciones ──" className="bg-dark-surface text-slate-400 font-bold">
                        <option value="Llamada, WP, Mail" className="text-slate-200 font-medium">Llamada, WP, Mail</option>
                        <option value="Otro" className="text-slate-200 font-medium">Otro</option>
                      </optgroup>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] uppercase font-bold text-slate-400 px-1">Fecha y Hora</label>
                    <PremiumDateTimePicker
                      value={newEvent.date ? `${newEvent.date}T${newEvent.time || '09:00'}:00` : ""}
                      onChange={(iso) => {
                        const d = new Date(iso);
                        const y = d.getFullYear();
                        const m = String(d.getMonth() + 1).padStart(2, '0');
                        const day = String(d.getDate()).padStart(2, '0');
                        const h = String(d.getHours()).padStart(2, '0');
                        const min = String(d.getMinutes()).padStart(2, '0');
                        setNewEvent({ ...newEvent, date: `${y}-${m}-${day}`, time: `${h}:${min}` });
                      }}
                      placeholder="Seleccionar..."
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] uppercase font-bold text-slate-400 px-1">Ubicación / Modalidad</label>
                    <input
                      type="text"
                      placeholder="Ej. Sucursal Bilbao, Zoom..."
                      value={newEvent.location}
                      onChange={e => setNewEvent({ ...newEvent, location: e.target.value })}
                      className="w-full rounded-xl px-4 py-2.5 text-sm outline-none transition-all focus:ring-2 focus:ring-corporate-blue/50 bg-dark-bg/60 border border-dark-border text-slate-200 placeholder:text-slate-500"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] uppercase font-bold text-slate-400 px-1">Descripción</label>
                    <textarea
                      placeholder="Objetivo de la gestión..."
                      value={newEvent.description}
                      onChange={e => setNewEvent({ ...newEvent, description: e.target.value })}
                      rows={3}
                      className="w-full rounded-xl px-4 py-2.5 text-sm outline-none resize-none transition-all focus:ring-2 focus:ring-corporate-blue/50 bg-dark-bg/60 border border-dark-border text-slate-200 placeholder:text-slate-500"
                    />
                  </div>

                  {/* Asignación (solo visible para jefatura/admin) */}
                  {user && ["Administrador", "Jefatura", "Gerencia"].includes(user.role) && (
                    <div className="rounded-xl p-4 space-y-3 bg-dark-bg/40 border border-dark-border/80 relative overflow-hidden">
                      <div className="absolute top-0 left-0 w-1 h-full bg-corporate-orange/50" />
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Asignar tarea a <span className="opacity-60 normal-case">(opcional)</span>
                      </p>
                      <div className="grid grid-cols-2 gap-2">
                        <select
                          value={newEvent.assigneeId}
                          onChange={e => setNewEvent({ ...newEvent, assigneeId: e.target.value, assignedRole: e.target.value ? "" : newEvent.assignedRole })}
                          className="w-full rounded-lg px-3 py-2 text-xs outline-none bg-dark-surface/80 border border-dark-border text-slate-200 focus:ring-1 focus:ring-corporate-orange/50 transition-all"
                        >
                          <option value="">— Vendedor del cliente —</option>
                          {allUsers.map((u: any) => (
                            <option key={u.id} value={u.id}>{u.name} {u.position ? `· ${u.position}` : ""}</option>
                          ))}
                        </select>
                        <select
                          value={newEvent.assignedRole}
                          onChange={e => setNewEvent({ ...newEvent, assignedRole: e.target.value, assigneeId: e.target.value ? "" : newEvent.assigneeId })}
                          className="w-full rounded-lg px-3 py-2 text-xs outline-none bg-dark-surface/80 border border-dark-border text-slate-200 focus:ring-1 focus:ring-corporate-orange/50 transition-all"
                        >
                          <option value="">— Por cargo —</option>
                          {allPositions.map((p) => (
                            <option key={p} value={p}>{p}</option>
                          ))}
                        </select>
                      </div>
                      <p className="text-[9px] text-slate-500 leading-relaxed">
                        Si no eliges nadie, la tarea queda asignada al vendedor del cliente. Si eliges un cargo, notifica a todos los usuarios con ese cargo.
                      </p>
                    </div>
                  )}

                  <div className="flex gap-3 pt-3">
                    <button
                      onClick={confirmGestion}
                      disabled={!newEvent.description.trim() || !newEvent.date || savingGestion}
                      className="flex-1 px-4 py-2.5 bg-corporate-blue hover:bg-blue-600 !text-white rounded-xl text-sm font-bold transition-colors disabled:opacity-40 disabled:cursor-not-allowed shadow-lg shadow-corporate-blue/20 hover:shadow-corporate-blue/40"
                    >
                      {savingGestion ? "Guardando…" : "Confirmar Gestión"}
                    </button>
                    <button
                      onClick={() => setShowAgendamientoModal(false)}
                      className="px-4 py-2.5 rounded-xl text-sm font-bold transition-all bg-dark-bg border border-dark-border text-slate-400 hover:text-slate-200 hover:bg-dark-border/80"
                    >
                      Cancelar
                    </button>
                  </div>
                </div>

                {/* Right: Events for selected day */}
                <div className="p-6 bg-dark-bg/30 relative">
                  <div className="absolute top-0 right-0 w-32 h-32 bg-corporate-orange/5 rounded-full blur-3xl pointer-events-none" />
                  <p className="text-xs font-bold uppercase tracking-widest text-slate-500 mb-4 relative z-10">
                    {modalDateLabel ? `Gestiones del ${modalDateLabel} (${dayEvents.length})` : `Gestiones del día (${dayEvents.length})`}
                  </p>
                  {dayEvents.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-40 rounded-2xl border border-dashed border-dark-border/80 bg-dark-bg/40 relative z-10">
                      <div className="w-12 h-12 rounded-full bg-dark-border/40 flex items-center justify-center mb-3 text-slate-500 shadow-inner">
                        <Calendar className="w-5 h-5" />
                      </div>
                      <p className="text-sm font-bold text-slate-400">Sin gestiones para este día</p>
                    </div>
                  ) : (
                    <div className="space-y-3 max-h-[400px] overflow-y-auto pr-2 relative z-10 custom-scrollbar">
                      {dayEvents.map((item: any) => {
                        const sm = statusMeta(item.status);
                        const isClosed = item.status === "completada" || item.status === "cancelada";
                        return (
                        <div
                          key={item.id}
                          className={`p-4 rounded-xl border transition-all ${
                            isClosed 
                              ? "bg-dark-bg/60 border-dark-border/50 opacity-70" 
                              : "bg-dark-surface border-dark-border shadow-md"
                          }`}
                        >
                          <div className="flex items-center justify-between mb-2 gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <div className={`w-2 h-2 rounded-full shrink-0 ${isClosed ? 'bg-slate-500' : 'bg-corporate-orange animate-pulse'}`} />
                              <p className="font-bold text-sm text-slate-200 truncate">{item.type}</p>
                            </div>
                            <span
                              className="text-[9px] font-bold px-2 py-0.5 rounded-md uppercase border shrink-0 tracking-wider"
                              style={{ background: sm.bg, color: sm.color, borderColor: sm.border }}
                            >
                              {sm.label}
                            </span>
                          </div>
                          <p className={`text-xs mb-3 line-clamp-2 ${isClosed ? 'text-slate-500 line-through' : 'text-slate-400'}`}>
                            {item.description}
                          </p>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="flex items-center gap-1.5 text-[10px] font-medium text-slate-500 bg-dark-bg px-2 py-1 rounded-md border border-dark-border/50 mr-auto">
                              <Clock className="w-3 h-3 text-corporate-blue" />
                              {item.time || "09:00"}
                            </span>
                            
                            {!isClosed && (
                              <>
                                <button
                                  onClick={() => { setShowAgendamientoModal(false); setScheduleActionPending({ item, targetStatus: "completada" }); setScheduleActionComment(""); }}
                                  className="flex items-center gap-1.5 text-[10px] font-bold px-2.5 py-1 rounded-md transition-all bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 hover:bg-emerald-500/20"
                                >
                                  <Check className="w-3 h-3" /> Completar
                                </button>
                                <button
                                  onClick={() => { setShowAgendamientoModal(false); setScheduleActionPending({ item, targetStatus: "cancelada" }); setScheduleActionComment(""); }}
                                  className="flex items-center justify-center p-1 rounded-md transition-all text-red-400 hover:bg-red-500/10"
                                  title="Cancelar"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </>
                            )}
                            
                            {isClosed && (
                              <button
                                onClick={() => updateScheduleStatus(item, "pendiente")}
                                className="flex items-center gap-1.5 text-[10px] font-bold px-2.5 py-1 rounded-md transition-all bg-dark-bg/60 text-slate-400 hover:text-slate-200 border border-dark-border hover:border-slate-500"
                              >
                                <RotateCcw className="w-3 h-3" /> Reabrir
                              </button>
                            )}
                          </div>
                        </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ── Modal: Comentario al completar/cancelar gestión ── */}
      {scheduleActionPending && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setScheduleActionPending(null)} />
          <div className="relative w-full max-w-sm rounded-2xl shadow-2xl animate-in fade-in zoom-in-95 duration-200" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
            <div className="flex items-center justify-between px-5 py-4" style={{ borderBottom: '1px solid var(--card-border)' }}>
              <h3 className="font-bold text-sm flex items-center gap-2" style={{ color: 'var(--heading-text)' }}>
                {scheduleActionPending.targetStatus === "completada"
                  ? <><Check className="w-4 h-4 text-emerald-500" /> Completar Gestión</>
                  : <><X className="w-4 h-4 text-red-500" /> Cancelar Gestión</>}
              </h3>
              <button onClick={() => setScheduleActionPending(null)} className="p-1.5 rounded-lg" style={{ color: 'var(--muted-text)' }}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3">
              <div className="p-3 rounded-xl" style={{ background: 'var(--table-row-hover)', border: '1px solid var(--card-border)' }}>
                <p className="text-xs font-bold" style={{ color: scheduleActionPending.targetStatus === "completada" ? "#10b981" : "#ef4444" }}>{scheduleActionPending.item.type}</p>
                <p className="text-sm mt-0.5" style={{ color: 'var(--heading-text)' }}>{scheduleActionPending.item.description}</p>
                {scheduleActionPending.item.date && (
                  <p className="text-xs mt-1" style={{ color: 'var(--muted-text)' }}>{scheduleActionPending.item.date}{scheduleActionPending.item.time ? ` · ${scheduleActionPending.item.time}` : ""}</p>
                )}
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--muted-text)' }}>
                  Comentario <span className="font-normal opacity-60">(opcional)</span>
                </label>
                <textarea
                  value={scheduleActionComment}
                  onChange={e => setScheduleActionComment(e.target.value)}
                  placeholder={scheduleActionPending.targetStatus === "completada" ? "Ej: Reunión exitosa, cliente interesado..." : "Ej: Cliente no disponible, se reagendará..."}
                  rows={3}
                  className="w-full rounded-lg px-3 py-2 text-sm outline-none resize-none"
                  style={{ background: 'var(--input-bg, var(--card-bg))', border: '1px solid var(--card-border)', color: 'var(--heading-text)' }}
                />
                <p className="text-[10px] mt-1" style={{ color: 'var(--muted-text)' }}>El comentario quedará registrado en Interacciones.</p>
              </div>
              <div className="flex gap-2 pt-1">
                <button
                  onClick={confirmScheduleAction}
                  className="flex-1 px-4 py-2 text-white rounded-lg text-sm font-bold transition-colors"
                  style={{ background: scheduleActionPending.targetStatus === "completada" ? "#10b981" : "#ef4444" }}
                >
                  Confirmar
                </button>
                <button
                  onClick={() => setScheduleActionPending(null)}
                  className="px-4 py-2 rounded-lg text-sm font-medium transition-colors"
                  style={{ background: 'var(--table-row-hover)', color: 'var(--muted-text)', border: '1px solid var(--card-border)' }}
                >
                  Volver
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Modal: Reagendar gestión (mismo evento, sin duplicar) ── */}
      {rescheduleTarget && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setRescheduleTarget(null)} />
          <div className="relative w-full max-w-sm rounded-2xl shadow-2xl animate-in fade-in zoom-in-95 duration-200" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
            <div className="flex items-center justify-between px-5 py-4" style={{ borderBottom: '1px solid var(--card-border)' }}>
              <h3 className="font-bold text-sm flex items-center gap-2" style={{ color: 'var(--heading-text)' }}>
                <Clock className="w-4 h-4 text-corporate-orange" /> Reagendar Gestión
              </h3>
              <button onClick={() => setRescheduleTarget(null)} className="p-1.5 rounded-lg" style={{ color: 'var(--muted-text)' }}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3">
              <div className="p-3 rounded-xl" style={{ background: 'var(--table-row-hover)', border: '1px solid var(--card-border)' }}>
                <p className="text-xs font-bold" style={{ color: '#004DE6' }}>{rescheduleTarget.type}</p>
                <p className="text-sm mt-0.5" style={{ color: 'var(--heading-text)' }}>{rescheduleTarget.description}</p>
                <p className="text-xs mt-1" style={{ color: 'var(--muted-text)' }}>
                  Actual: {rescheduleTarget.date}{rescheduleTarget.time ? ` · ${rescheduleTarget.time}` : ""}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="date"
                  value={rescheduleDraft.date}
                  onChange={e => setRescheduleDraft({ ...rescheduleDraft, date: e.target.value })}
                  className="w-full rounded-lg px-3 py-2 text-sm outline-none"
                  style={{ background: 'var(--input-bg, var(--card-bg))', border: '1px solid var(--card-border)', color: 'var(--heading-text)' }}
                />
                <input
                  type="time"
                  value={rescheduleDraft.time}
                  onChange={e => setRescheduleDraft({ ...rescheduleDraft, time: e.target.value })}
                  className="w-full rounded-lg px-3 py-2 text-sm outline-none"
                  style={{ background: 'var(--input-bg, var(--card-bg))', border: '1px solid var(--card-border)', color: 'var(--heading-text)' }}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--muted-text)' }}>
                  Comentario <span className="font-normal opacity-60">(opcional)</span>
                </label>
                <textarea
                  value={rescheduleDraft.comment}
                  onChange={e => setRescheduleDraft({ ...rescheduleDraft, comment: e.target.value })}
                  placeholder="Ej: Cliente solicitó cambio de horario..."
                  rows={2}
                  className="w-full rounded-lg px-3 py-2 text-sm outline-none resize-none"
                  style={{ background: 'var(--input-bg, var(--card-bg))', border: '1px solid var(--card-border)', color: 'var(--heading-text)' }}
                />
              </div>
              <p className="text-[10px]" style={{ color: 'var(--muted-text)' }}>
                Se actualiza el mismo evento del calendario, sin crear uno nuevo. El cambio queda registrado en la auditoría.
              </p>
              <div className="flex gap-2 pt-1">
                <button
                  onClick={confirmReschedule}
                  disabled={!rescheduleDraft.date}
                  className="flex-1 px-4 py-2 bg-corporate-blue hover:bg-corporate-blueDark text-white rounded-lg text-sm font-bold transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  Confirmar Reagendamiento
                </button>
                <button
                  onClick={() => setRescheduleTarget(null)}
                  className="px-4 py-2 rounded-lg text-sm font-medium transition-colors"
                  style={{ background: 'var(--table-row-hover)', color: 'var(--muted-text)', border: '1px solid var(--card-border)' }}
                >
                  Cancelar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Modal: Enviar Carpeta de Documentos ── */}
      {showSendModal && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4" style={{ background: "rgba(0,0,0,0.7)" }}>
          <div className="w-full max-w-md rounded-2xl shadow-2xl" style={{ background: "var(--card-bg)", border: "1px solid var(--card-border)" }}>
            <div className="flex items-center justify-between p-5 border-b" style={{ borderColor: "var(--card-border)" }}>
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-corporate-blue/15 flex items-center justify-center">
                  <MailIcon className="w-4 h-4 text-corporate-blueLight" />
                </div>
                <div>
                  <h3 className="font-bold text-white">Enviar Carpeta de Documentos</h3>
                  <p className="text-xs text-slate-500">{clientFiles.length} archivo{clientFiles.length !== 1 ? "s" : ""} · {clientData.name}</p>
                </div>
              </div>
              <button onClick={() => setShowSendModal(false)} className="p-2 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-colors"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-5 space-y-4">
              {sendResult?.ok ? (
                <div className="flex flex-col items-center py-6 gap-3">
                  <CheckCircle2 className="w-12 h-12 text-green-400" />
                  <p className="font-bold text-white">¡Correo enviado exitosamente!</p>
                  <p className="text-sm text-slate-400">La carpeta ZIP fue enviada a <strong className="text-white">{sendEmail}</strong></p>
                  <button onClick={() => setShowSendModal(false)} className="mt-2 px-6 py-2 rounded-lg bg-corporate-blue text-white font-bold text-sm">Cerrar</button>
                </div>
              ) : (
                <>
                  <div>
                    <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1.5">Correo del destinatario *</label>
                    <input
                      type="email"
                      placeholder="ejemplo@empresa.cl"
                      value={sendEmail}
                      onChange={e => setSendEmail(e.target.value)}
                      className="w-full bg-slate-900/50 border border-dark-border rounded-lg px-3 py-2.5 text-sm text-white placeholder:text-slate-500 focus:ring-2 focus:ring-corporate-blue outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1.5">Nombre del destinatario <span className="normal-case font-normal text-slate-600">(opcional)</span></label>
                    <input
                      type="text"
                      placeholder="Sr. Juan Pérez"
                      value={sendName}
                      onChange={e => setSendName(e.target.value)}
                      className="w-full bg-slate-900/50 border border-dark-border rounded-lg px-3 py-2.5 text-sm text-white placeholder:text-slate-500 focus:ring-2 focus:ring-corporate-blue outline-none"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--muted-text)" }}>
                        Archivos a enviar ({selectedSendFileIds.length} de {clientFiles.length})
                      </label>
                      <button
                        type="button"
                        onClick={() => setSelectedSendFileIds(
                          selectedSendFileIds.length === clientFiles.length ? [] : clientFiles.map(f => f.id)
                        )}
                        className="text-xs font-medium"
                        style={{ color: "var(--corporate-blueLight, #3b82f6)" }}
                      >
                        {selectedSendFileIds.length === clientFiles.length ? "Deseleccionar todos" : "Seleccionar todos"}
                      </button>
                    </div>
                    <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                      {clientFiles.map(f => (
                        <label key={f.id} className="flex items-center gap-2.5 p-2 rounded-lg cursor-pointer transition-colors" style={{ border: "1px solid var(--card-border)", background: selectedSendFileIds.includes(f.id) ? "var(--badge-bg)" : "transparent" }}>
                          <input
                            type="checkbox"
                            checked={selectedSendFileIds.includes(f.id)}
                            onChange={() => setSelectedSendFileIds(prev =>
                              prev.includes(f.id) ? prev.filter(x => x !== f.id) : [...prev, f.id]
                            )}
                            className="accent-corporate-blue shrink-0"
                          />
                          <FileText className="w-3.5 h-3.5 shrink-0" style={{ color: "var(--muted-text)" }} />
                          <span className="text-xs truncate flex-1" style={{ color: "var(--heading-text)" }}>{f.originalName || f.name}</span>
                          <span className="text-[10px] shrink-0" style={{ color: "var(--muted-text)" }}>{fmtFileSize(f.sizeBytes)}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                  {sendResult?.error && (
                    <div className="flex items-center gap-2 text-xs text-red-400 p-3 rounded-lg bg-red-500/10 border border-red-500/20">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />{sendResult.error}
                    </div>
                  )}
                  <div className="flex gap-3 pt-1">
                    <button
                      onClick={handleSendFolder}
                      disabled={sending || !sendEmail.trim() || selectedSendFileIds.length === 0}
                      className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg bg-corporate-blue hover:bg-corporate-blueDark text-white font-bold text-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <Send className="w-4 h-4" />
                      {sending ? "Enviando..." : "Enviar Correo"}
                    </button>
                    <button onClick={() => setShowSendModal(false)} className="px-4 py-2.5 rounded-lg text-sm font-medium transition-colors" style={{ background: "var(--table-row-hover)", color: "var(--muted-text)", border: "1px solid var(--card-border)" }}>
                      Cancelar
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Global Toast */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-[9999] animate-in slide-in-from-bottom-5 fade-in duration-300">
          <div className={`px-5 py-3 rounded-xl shadow-lg border flex items-center gap-3 ${toast.type === "success" ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-400" : "bg-red-500/10 border-red-500/20 text-red-400"}`}>
            {toast.type === "success" ? <CheckCircle2 className="w-5 h-5" /> : <AlertCircle className="w-5 h-5" />}
            <span className="text-sm font-medium">{toast.message}</span>
            <button onClick={() => setToast(null)} className="ml-2 opacity-70 hover:opacity-100">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {confirmDialog && (
        <ConfirmModal
          message={confirmDialog.message}
          onConfirm={confirmDialog.onConfirm}
          onCancel={() => setConfirmDialog(null)}
        />
      )}
    </>
  );
}
