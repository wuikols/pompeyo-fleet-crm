"use client";

import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { format } from "date-fns";
import { FileText, Plus, Send, Clock, Edit, Printer, Trash2, Download, ChevronDown, Check, X, FileDown, Edit2, Eye } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { buildMinutaInlineHtml } from "@/lib/minutaHtml";
import { projectFolio } from "@/lib/quote-helpers";

export default function MinutasTab({ clientId, contacts = [], clientName = "", onAddChangeLog }: { clientId: string, contacts?: any[], clientName?: string, onAddChangeLog?: (msg: string) => void }) {
  const { user: authUser } = useAuth();
  const [projects, setProjects] = useState<any[]>([]);
  const [minutas, setMinutas] = useState<any[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [previewMinuta, setPreviewMinuta] = useState<any>(null);
  const [sendingMinutaEmail, setSendingMinutaEmail] = useState(false);
  const [showSendEmailModal, setShowSendEmailModal] = useState(false);
  const [sendEmailMinutaId, setSendEmailMinutaId] = useState<string | null>(null);
  const [sendEmailMinutaObj, setSendEmailMinutaObj] = useState<any>(null);
  const [sendEmailTo, setSendEmailTo] = useState("");
  const [sendEmailResult, setSendEmailResult] = useState<{ ok?: boolean; error?: string } | null>(null);
  const [preparingMinutaEmail, setPreparingMinutaEmail] = useState(false);
  const [preparedMinutaPdfBase64, setPreparedMinutaPdfBase64] = useState<string | undefined>(undefined);
  const [newMinuta, setNewMinuta] = useState<any>({
    motivo: "",
    fecha: new Date().toISOString().split('T')[0],
    horaInicio: "",
    horaFin: "",
    modalidad: "Presencial",
    participantesPompeyo: ["Ejecutivo Asignado"],
    participantesCliente: [""],
    participantesExternos: [""],
    resumen: "",
    vehiculosDiscutidos: [],
    acuerdos: [],
    proximosPasos: "",
    observaciones: ""
  });
  useEffect(() => {
    fetchProjects();
  }, [clientId]);

  useEffect(() => {
    if (selectedProjectId) {
      fetchMinutas();
    } else {
      setMinutas([]);
    }
  }, [selectedProjectId]);

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && previewMinuta) {
        setPreviewMinuta(null);
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [previewMinuta]);

  const fetchProjects = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/quote-projects?clientId=${clientId}`);
      if (res.ok) {
        const data = await res.json();
        setProjects(data);
        if (data.length > 0 && !selectedProjectId) {
          setSelectedProjectId(data[0].id);
        }
      }
    } catch (error) {
      console.error("Error fetching projects:", error);
    } finally {
      setLoading(false);
    }
  };

  const fetchMinutas = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/minutas?quoteProjectId=${selectedProjectId}`);
      if (res.ok) {
        const data = await res.json();
        const parsedData = data.map((m: any) => ({
          ...m,
          participantesPompeyo: typeof m.participantesPompeyo === 'string' ? JSON.parse(m.participantesPompeyo || '[]') : (m.participantesPompeyo || []),
          participantesCliente: typeof m.participantesCliente === 'string' ? JSON.parse(m.participantesCliente || '[]') : (m.participantesCliente || []),
          participantesExternos: typeof m.participantesExternos === 'string' ? JSON.parse(m.participantesExternos || '[]') : (m.participantesExternos || []),
          vehiculosDiscutidos: typeof m.vehiculosDiscutidos === 'string' ? JSON.parse(m.vehiculosDiscutidos || '[]') : (m.vehiculosDiscutidos || []),
          acuerdos: typeof m.acuerdos === 'string' ? JSON.parse(m.acuerdos || '[]') : (m.acuerdos || []),
        }));
        setMinutas(parsedData);
      }
    } catch (error) {
      console.error("Error fetching minutas:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateMinuta = async () => {
    try {
      let res;
      if (editingId) {
        res = await fetch(`/api/minutas/${editingId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            motivo: newMinuta.motivo, fecha: newMinuta.fecha, horaInicio: newMinuta.horaInicio, horaFin: newMinuta.horaFin,
            modalidad: newMinuta.modalidad, participantesPompeyo: newMinuta.participantesPompeyo.filter(Boolean),
            participantesCliente: newMinuta.participantesCliente.filter((p: string) => p && !p.startsWith("Participante ")), 
            participantesExternos: newMinuta.participantesExternos.filter(Boolean),
            resumen: newMinuta.resumen, vehiculosDiscutidos: newMinuta.vehiculosDiscutidos, acuerdos: newMinuta.acuerdos, proximosPasos: newMinuta.proximosPasos, observaciones: newMinuta.observaciones
          }),
        });
      } else {
        res = await fetch(`/api/minutas`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ 
            clientId, 
            quoteProjectId: selectedProjectId || null,
            motivo: newMinuta.motivo || "Nueva ronda de negociación",
            fecha: newMinuta.fecha,
            horaInicio: newMinuta.horaInicio,
            horaFin: newMinuta.horaFin,
            modalidad: newMinuta.modalidad,
            participantesPompeyo: newMinuta.participantesPompeyo.filter(Boolean),
            participantesCliente: newMinuta.participantesCliente.filter((p: string) => p && !p.startsWith("Participante ")),
            participantesExternos: newMinuta.participantesExternos.filter(Boolean),
            resumen: newMinuta.resumen,
            vehiculosDiscutidos: newMinuta.vehiculosDiscutidos,
            acuerdos: newMinuta.acuerdos,
            proximosPasos: newMinuta.proximosPasos,
            observaciones: newMinuta.observaciones
          }),
        });
      }
      if (res.ok) {
        setIsCreating(false);
        setEditingId(null);
        setNewMinuta({
          motivo: "", fecha: new Date().toISOString().split('T')[0], horaInicio: "", horaFin: "", modalidad: "Presencial",
          participantesPompeyo: [authUser?.name || "Ejecutivo Asignado"], participantesCliente: [""], participantesExternos: [""], resumen: "", vehiculosDiscutidos: [], acuerdos: [], proximosPasos: "", observaciones: ""
        });
        onAddChangeLog?.(editingId ? "Se editó una minuta de reunión" : "Se registró una nueva minuta de reunión");
        fetchMinutas();
      }
    } catch (error) {
      console.error("Error saving minuta:", error);
    }
  };

  const handleEdit = (minuta: any) => {
    setNewMinuta({
      ...minuta,
      participantesPompeyo: minuta.participantesPompeyo || ["Ejecutivo Asignado"],
      participantesCliente: minuta.participantesCliente || [""],
      participantesExternos: minuta.participantesExternos || [""],
      vehiculosDiscutidos: minuta.vehiculosDiscutidos || [],
      acuerdos: minuta.acuerdos || [],
    });
    setEditingId(minuta.id);
    setIsCreating(true);
    setTimeout(() => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }, 100);
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("¿Estás seguro de que deseas eliminar esta minuta? Esta acción no se puede deshacer.")) return;
    
    try {
      const res = await fetch(`/api/minutas/${id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        fetchMinutas();
      } else {
        alert("Error al eliminar la minuta");
      }
    } catch (error) {
      console.error("Error deleting minuta:", error);
      alert("Error de conexión al eliminar");
    }
  };

  const handleSendMinuta = async (id: string) => {
    try {
      const res = await fetch(`/api/minutas/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "enviada" }),
      });
      if (res.ok) {
        setPreviewMinuta(null);
        fetchMinutas();
      }
    } catch (error) {
      console.error("Error sending minuta:", error);
    }
  };

  const handleOpenMinutaSendModal = async (minuta: any) => {
    setSendEmailMinutaId(minuta.id || null);
    setSendEmailMinutaObj(minuta);
    setSendEmailResult(null);
    // Pre-fill with first contact email if available
    const firstContactEmail = (contacts || []).find((c: any) => c.email)?.email || "";
    setSendEmailTo(firstContactEmail);
    setShowSendEmailModal(true);
    // Generar PDF client-side con jsPDF + html2canvas (Playwright no disponible en Vercel)
    if (minuta.id) {
      setPreparingMinutaEmail(true);
      setPreparedMinutaPdfBase64(undefined);
      try {
        const [{ default: jsPDF }, { default: html2canvas }] = await Promise.all([
          import("jspdf"),
          import("html2canvas"),
        ]);
        const selectedProject = projects.find((p: any) => p.id === (minuta.quoteProjectId || selectedProjectId));
        const quoteProjectFolioStr = selectedProject ? projectFolio(selectedProject) : undefined;
        const logoSrc = `${window.location.origin}/flotas-logo-1.png`;
        const parseF = (f: any) => Array.isArray(f) ? f : (f ? JSON.parse(f) : []);
        const htmlContent = buildMinutaInlineHtml({
          minuta: {
            folio: minuta.folio,
            fecha: minuta.fecha,
            horaInicio: minuta.horaInicio,
            horaFin: minuta.horaFin,
            modalidad: minuta.modalidad,
            motivo: minuta.motivo,
            resumen: minuta.resumen,
            proximosPasos: minuta.proximosPasos,
            participantesPompeyo: parseF(minuta.participantesPompeyo),
            participantesCliente: parseF(minuta.participantesCliente),
            vehiculosDiscutidos: parseF(minuta.vehiculosDiscutidos),
            acuerdos: parseF(minuta.acuerdos),
            quoteProjectFolio: quoteProjectFolioStr,
          },
          clientName,
          widthPx: 794,
          outerPaddingPx: 0,
          logoSrc,
        });
        const container = document.createElement("div");
        container.style.cssText = "position:fixed;top:-9999px;left:-9999px;width:794px;background:white;";
        container.innerHTML = htmlContent;
        document.body.appendChild(container);
        const canvas = await html2canvas(container, { scale: 2, useCORS: true, backgroundColor: "#ffffff" });
        document.body.removeChild(container);
        const imgData = canvas.toDataURL("image/jpeg", 0.92);
        const margin = 19.84; // 7mm en puntos
        const pdf = new jsPDF({ orientation: "portrait", unit: "pt", format: "a4" });
        const pageW = pdf.internal.pageSize.getWidth();
        const pageH = pdf.internal.pageSize.getHeight();
        const printW = pageW - margin * 2;
        const ratio  = printW / canvas.width;
        let srcY = 0;
        let firstPage = true;
        while (srcY < canvas.height) {
          if (!firstPage) pdf.addPage();
          firstPage = false;
          const sliceH = Math.min((pageH - margin * 2) / ratio, canvas.height - srcY);
          pdf.addImage(imgData, "JPEG", margin, margin, printW, sliceH * ratio, undefined, "FAST", 0);
          srcY += sliceH;
        }
        const base64 = pdf.output("datauristring").split(",")[1];
        setPreparedMinutaPdfBase64(base64);
      } catch (e) {
        console.warn("No se pudo preparar el PDF para el email:", e);
      } finally {
        setPreparingMinutaEmail(false);
      }
    }
  };

  const handleSendMinutaEmail = async () => {
    if (!sendEmailMinutaObj) return;
    setSendingMinutaEmail(true);
    setSendEmailResult(null);
    try {
      // Get quote project folio if a project is selected
      const selectedProject = projects.find((p: any) => p.id === (sendEmailMinutaObj.quoteProjectId || selectedProjectId));
      const quoteProjectFolioStr = selectedProject ? projectFolio(selectedProject) : undefined;

      const res = await fetch("/api/minutas/send-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          to: sendEmailTo,
          toName: (contacts || []).find((c: any) => c.email === sendEmailTo)?.name || "",
          clientName,
          minutaFolio: sendEmailMinutaObj.folio,
          quoteProjectFolio: quoteProjectFolioStr,
          fecha: sendEmailMinutaObj.fecha,
          motivo: sendEmailMinutaObj.motivo,
          resumen: sendEmailMinutaObj.resumen,
          proximosPasos: sendEmailMinutaObj.proximosPasos,
          acuerdos: sendEmailMinutaObj.acuerdos || [],
          participantesPompeyo: sendEmailMinutaObj.participantesPompeyo || [],
          participantesCliente: sendEmailMinutaObj.participantesCliente || [],
          sellerName: authUser?.name,
          sellerEmail: authUser?.email,
          sellerPhone: authUser?.phone,
          sellerPosition: authUser?.position,
          sellerBranchAddress: authUser?.branch,
          pdfBase64: preparedMinutaPdfBase64,
          pdfFilename: `Minuta-${sendEmailMinutaObj.folio || "Reunion"}.pdf`,
          clientId,
          minutaId: sendEmailMinutaObj.id,
        }),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        // Mark as enviada
        if (sendEmailMinutaId) {
          await handleSendMinuta(sendEmailMinutaId);
        }
        setSendEmailResult({ ok: true });
        onAddChangeLog?.(`Minuta ${sendEmailMinutaObj.folio || ""} enviada por correo a ${sendEmailTo}`);
      } else {
        setSendEmailResult({ error: data.error || "Error al enviar." });
      }
    } catch (e) {
      console.error("Error sending minuta email:", e);
      setSendEmailResult({ error: "Error de conexión." });
    } finally {
      setSendingMinutaEmail(false);
    }
  };

  const generatePreviewHtml = (minutaObj: any) => {
    // Delega al builder compartido (`@/lib/minutaHtml`) — mismo HTML que el
    // endpoint server-side que genera el PDF con Playwright, así la
    // previsualización y el PDF son visualmente idénticos.
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    return buildMinutaInlineHtml({
      minuta: minutaObj,
      clientName,
      widthPx: 820,
      outerPaddingPx: 40,
      logoSrc: `${origin}/flotas-logo-1.png`,
    });
  };

  const handleDownloadPdf = async (minutaObj: any) => {
    if (!minutaObj?.id && !minutaObj?.folio) {
      alert("Guarda la minuta antes de descargar el PDF.");
      return;
    }
    try {
      const [{ default: jsPDF }, { default: html2canvas }] = await Promise.all([
        import("jspdf"),
        import("html2canvas"),
      ]);
      const selectedProject = projects.find((p: any) => p.id === (minutaObj.quoteProjectId || selectedProjectId));
      const quoteProjectFolioStr = selectedProject ? projectFolio(selectedProject) : undefined;
      const logoSrc = `${window.location.origin}/flotas-logo-1.png`;
      const parseField = (f: any) => Array.isArray(f) ? f : (f ? JSON.parse(f) : []);
      const htmlContent = buildMinutaInlineHtml({
        minuta: {
          folio: minutaObj.folio,
          fecha: minutaObj.fecha,
          horaInicio: minutaObj.horaInicio,
          horaFin: minutaObj.horaFin,
          modalidad: minutaObj.modalidad,
          motivo: minutaObj.motivo,
          resumen: minutaObj.resumen,
          proximosPasos: minutaObj.proximosPasos,
          participantesPompeyo: parseField(minutaObj.participantesPompeyo),
          participantesCliente: parseField(minutaObj.participantesCliente),
          vehiculosDiscutidos: parseField(minutaObj.vehiculosDiscutidos),
          acuerdos: parseField(minutaObj.acuerdos),
          quoteProjectFolio: quoteProjectFolioStr,
        },
        clientName,
        widthPx: 794,
        outerPaddingPx: 0,
        logoSrc,
      });
      const container = document.createElement("div");
      container.style.cssText = "position:fixed;top:-9999px;left:-9999px;width:794px;background:white;";
      container.innerHTML = htmlContent;
      document.body.appendChild(container);
      const canvas = await html2canvas(container, { scale: 2, useCORS: true, backgroundColor: "#ffffff" });
      document.body.removeChild(container);
      const imgData = canvas.toDataURL("image/jpeg", 0.92);
      // A4: márgenes 7mm (19.84pt). El HTML se renderiza sin padding propio.
      const margin = 19.84;
      const pdf = new jsPDF({ orientation: "portrait", unit: "pt", format: "a4" });
      const pageW = pdf.internal.pageSize.getWidth();
      const pageH = pdf.internal.pageSize.getHeight();
      const printW = pageW - margin * 2;
      const ratio  = printW / canvas.width;
      const imgH   = canvas.height * ratio;
      let y = margin;
      let srcY = 0;
      while (srcY < canvas.height) {
        if (srcY > 0) { pdf.addPage(); y = margin; }
        const sliceH = Math.min((pageH - margin * 2) / ratio, canvas.height - srcY);
        pdf.addImage(imgData, "JPEG", margin, y, printW, sliceH * ratio, undefined, "FAST", 0);
        srcY += sliceH;
      }
      pdf.save(`Minuta-${minutaObj.folio || "Nueva"}.pdf`);
    } catch (err) {
      console.error("Error generando PDF:", err);
      alert("No se pudo generar el PDF. Intenta nuevamente.");
    }
  };

  const handlePrintMinuta = (minutaObj: any) => {
    const origin = window.location.origin;

    const iframe = document.createElement('iframe');
    iframe.style.display = 'none';
    document.body.appendChild(iframe);

    iframe.contentWindow?.document.open();
    const folioDisplay = minutaObj.folio || 'MIN-BORRADOR';

    const pompeyoNamesPrint = (minutaObj.participantesPompeyo || []).filter(Boolean).join(", ") || "-";
    const clienteNamesPrint = (minutaObj.participantesCliente || []).filter(Boolean).join(", ") || "-";

    iframe.contentWindow?.document.write(`
      <html>
        <head>
          <title>Minuta de Reunión - ${folioDisplay}</title>
          <script src="https://cdn.tailwindcss.com"></script>
          <style>
            @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap');
            body { font-family: 'Inter', ui-sans-serif, system-ui, sans-serif; font-size: 12px; line-height: 1.5; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
            @page { size: A4; margin: 0; }
            @media print { body { padding: 0 !important; } }
          </style>
        </head>
        <body class="bg-white text-slate-900 font-sans p-10 mx-auto flex flex-col max-w-[800px] min-h-[1130px]">
          <div class="flex-1 space-y-6">

            <!-- Encabezado -->
            <div class="flex justify-between items-start pb-4 border-b-2 border-slate-100">
              <div>
                <img src="${origin}/flotas-logo-1.png" class="h-12 w-auto object-contain mb-2" alt="Pompeyo Carrasco Flotas Logo" onerror="this.style.display='none'" />
                <p class="text-[10px] text-slate-500 leading-relaxed max-w-[320px]">
                  <strong>Pompeyo Carrasco SpA</strong><br />
                  RUT: 81.318.700-0<br />
                  Casa Matriz: Avenida Irarrázaval 965, Ñuñoa, Santiago<br />
                  Sucursal Flotas: Avda Salvador 2288, Ñuñoa<br />
                  Mesa Central: 600 006 1300 | flotas@pompeyo.cl
                </p>
              </div>
              <div class="text-right">
                <div class="bg-slate-50 border border-slate-200 rounded-xl p-3 inline-block text-left min-w-[200px]">
                  <h4 class="text-[9px] font-medium text-slate-400 uppercase tracking-wider mb-0.5">Minuta Corporativa</h4>
                  <div class="text-base font-semibold text-slate-800 tracking-tight mb-1.5">FOLIO: ${folioDisplay}</div>
                  <div class="space-y-0.5 text-[10px] text-slate-600">
                    <div class="flex justify-between"><span>Fecha Emisión:</span><span class="font-bold text-slate-800">${minutaObj.fecha || '-'}</span></div>
                    <div class="flex justify-between"><span>Horario:</span><span class="font-bold text-slate-800">${minutaObj.horaInicio || '-'} - ${minutaObj.horaFin || '-'}</span></div>
                    <div class="flex justify-between"><span>Modalidad:</span><span class="font-bold text-blue-600 capitalize">${minutaObj.modalidad || '-'}</span></div>
                  </div>
                </div>
              </div>
            </div>

            <!-- Cliente + Participantes -->
            <div class="grid grid-cols-2 gap-4 bg-slate-50/50 rounded-xl p-4 border border-slate-100 items-center">
              <div class="border-r border-slate-100 pr-4">
                <h5 class="text-[9px] font-medium text-slate-400 uppercase tracking-wider mb-1">Datos del Cliente y Reunión</h5>
                <div class="space-y-0.5">
                  <div class="font-semibold text-xs text-slate-800 leading-tight">${clientName || "Cliente"}</div>
                  <div class="text-[10px] text-slate-600"><span class="font-medium text-slate-400">Motivo:</span> ${minutaObj.motivo || '-'}</div>
                </div>
              </div>
              <div class="pl-2">
                <h5 class="text-[9px] font-medium text-slate-400 uppercase tracking-wider mb-1">Participantes</h5>
                <table class="w-full border-collapse text-[10px] text-slate-600">
                  <tr><td class="font-medium text-slate-400 py-0.5 w-[110px] align-top whitespace-nowrap">Pompeyo:</td><td class="py-0.5 align-top text-slate-700">${pompeyoNamesPrint}</td></tr>
                  <tr><td class="font-medium text-slate-400 py-0.5 w-[110px] align-top whitespace-nowrap">Cliente:</td><td class="py-0.5 align-top text-slate-700">${clienteNamesPrint}</td></tr>
                </table>
              </div>
            </div>

            <!-- Resumen -->
            <div>
              <h5 class="text-[9px] font-medium text-slate-400 uppercase tracking-wider mb-2">Resumen y Temas Tratados</h5>
              <div class="border border-slate-200 rounded-xl shadow-sm px-3 py-2.5 text-[10px] text-slate-700 whitespace-pre-wrap leading-relaxed">${minutaObj.resumen || "Sin resumen."}</div>
            </div>

            <!-- Vehículos -->
            <div>
              <h5 class="text-[9px] font-medium text-slate-400 uppercase tracking-wider mb-2">Vehículos de Interés Discutidos</h5>
              <div class="border border-slate-200 rounded-xl overflow-hidden shadow-sm">
                <table class="w-full text-left text-[10px] border-collapse">
                  <thead>
                    <tr class="bg-slate-50 border-b border-slate-200 text-slate-500 font-medium uppercase tracking-wider">
                      <th class="px-3 py-2 align-middle">Descripción del Vehículo</th>
                      <th class="px-3 py-2 align-middle">Versión</th>
                      <th class="px-3 py-2 align-middle text-center">Cant</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-slate-100 text-slate-700">
                    ${(minutaObj.vehiculosDiscutidos || []).length > 0 ? (minutaObj.vehiculosDiscutidos || []).map((v: any) => `
                      <tr>
                        <td class="px-3 py-2.5 align-middle font-semibold text-slate-800">${[v.marca, v.modelo].filter(Boolean).join(" ") || "-"}</td>
                        <td class="px-3 py-2.5 align-middle text-slate-600">${v.version || "-"}</td>
                        <td class="px-3 py-2.5 align-middle text-center font-semibold text-slate-800">${v.cantidad || 1}</td>
                      </tr>
                    `).join("") : '<tr><td colspan="3" class="px-3 py-2.5 text-slate-400 italic text-center align-middle">No se registraron vehículos.</td></tr>'}
                  </tbody>
                </table>
              </div>
            </div>

            <!-- Acuerdos -->
            <div>
              <h5 class="text-[9px] font-medium text-slate-400 uppercase tracking-wider mb-2">Acuerdos y Compromisos</h5>
              <div class="border border-slate-200 rounded-xl overflow-hidden shadow-sm">
                <table class="w-full text-left text-[10px] border-collapse">
                  <thead>
                    <tr class="bg-slate-50 border-b border-slate-200 text-slate-500 font-medium uppercase tracking-wider">
                      <th class="px-3 py-2 align-middle">Acuerdo</th>
                      <th class="px-3 py-2 align-middle">Responsable</th>
                      <th class="px-3 py-2 align-middle">Fecha Límite</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-slate-100 text-slate-700">
                    ${(minutaObj.acuerdos || []).length > 0 ? (minutaObj.acuerdos || []).map((a: any) => `
                      <tr>
                        <td class="px-3 py-2.5 align-middle font-semibold text-slate-800">${a.acuerdo}</td>
                        <td class="px-3 py-2.5 align-middle text-slate-700">${a.responsable}</td>
                        <td class="px-3 py-2.5 align-middle text-slate-700">${a.fechaLimite ? new Date(a.fechaLimite).toLocaleDateString('es-CL') : '-'}</td>
                      </tr>
                    `).join("") : '<tr><td colspan="3" class="px-3 py-2.5 text-slate-400 italic text-center align-middle">No se registraron acuerdos.</td></tr>'}
                  </tbody>
                </table>
              </div>
            </div>

            <!-- Próximos Pasos -->
            <div>
              <h5 class="text-[9px] font-medium text-slate-400 uppercase tracking-wider mb-2">Próximos Pasos</h5>
              <div class="border border-slate-200 rounded-xl shadow-sm px-3 py-2.5 text-[10px] text-slate-700 whitespace-pre-wrap leading-relaxed">${minutaObj.proximosPasos || "-"}</div>
            </div>
          </div>

          <div class="pt-3 border-t border-slate-100 mt-6 text-center text-[9px] text-slate-400 leading-normal">
            Este documento constituye un registro formal de la reunión generada por Pompeyo Fleet CRM.
          </div>
        </body>
      </html>
    `);
    iframe.contentWindow?.document.close();
    iframe.contentWindow?.focus();
    setTimeout(() => {
      iframe.contentWindow?.print();
      setTimeout(() => {
        if (document.body.contains(iframe)) document.body.removeChild(iframe);
      }, 1000);
    }, 500);
  };

  if (loading && projects.length === 0) return <div className="p-8 text-center text-slate-500">Cargando Minutas...</div>;

  return (
    <div className="space-y-6">
      {/* Selector de Proyecto */}
      <div className="bg-dark-surface p-4 rounded-xl border border-dark-border shadow-sm flex items-center justify-between">
        <div className="flex-1 max-w-md">
          <label className="block text-sm font-medium text-slate-300 mb-1">Proyecto de Cotización Activo</label>
          <select 
            className="w-full bg-slate-900/50 border border-dark-border rounded-lg shadow-sm focus:border-corporate-blue focus:ring-2 focus:ring-corporate-blue text-white px-3 py-2"
            value={selectedProjectId}
            onChange={(e) => setSelectedProjectId(e.target.value)}
          >
            <option value="">Ninguno / Sin Proyecto</option>
            {projects.map(p => (
              <option key={p.id} value={p.id}>{projectFolio(p)} - {p.name}</option>
            ))}
          </select>
        </div>
        
        <button 
            onClick={() => {
              setNewMinuta((prev: any) => ({
                ...prev,
                participantesPompeyo: [authUser?.name || "Ejecutivo Asignado"]
              }));
              setIsCreating(true);
            }}
            className="flex items-center gap-2 bg-corporate-blue text-white px-4 py-2 rounded-lg hover:bg-blue-700 shadow-sm transition-all font-medium"
          >
            <Plus size={18} />
            Nueva Minuta
          </button>
      </div>

      {isCreating && (
        <div className="bg-dark-surface border border-dark-border p-6 rounded-xl shadow-lg space-y-6">
          <h3 className="text-lg font-bold text-white border-b border-dark-border pb-2">{editingId ? "Editar Minuta" : "Crear Nueva Minuta"}</h3>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">Motivo de la Reunión</label>
              <input type="text" className="w-full bg-slate-900/50 border border-dark-border rounded-lg shadow-sm focus:ring-2 focus:ring-corporate-blue focus:border-corporate-blue text-white placeholder-slate-500 px-3 py-2" value={newMinuta.motivo} onChange={e => setNewMinuta({...newMinuta, motivo: e.target.value})} placeholder="Ej. Negociación Flota 2026" />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">Modalidad</label>
              <select className="w-full bg-slate-900/50 border border-dark-border rounded-lg shadow-sm focus:ring-2 focus:ring-corporate-blue focus:border-corporate-blue text-white px-3 py-2" value={newMinuta.modalidad} onChange={e => setNewMinuta({...newMinuta, modalidad: e.target.value})}>
                <option>Presencial</option>
                <option>Videollamada</option>
                <option>Telefónica</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">Fecha</label>
              <input type="date" className="w-full bg-slate-900/50 border border-dark-border rounded-lg shadow-sm focus:ring-2 focus:ring-corporate-blue focus:border-corporate-blue text-white px-3 py-2" value={newMinuta.fecha} onChange={e => setNewMinuta({...newMinuta, fecha: e.target.value})} />
            </div>
            <div className="flex gap-2">
              <div className="flex-1">
                <label className="block text-sm font-medium text-slate-300 mb-1">Hora Inicio</label>
                <input type="time" className="w-full bg-slate-900/50 border border-dark-border rounded-lg shadow-sm focus:ring-2 focus:ring-corporate-blue focus:border-corporate-blue text-white px-3 py-2" value={newMinuta.horaInicio} onChange={e => setNewMinuta({...newMinuta, horaInicio: e.target.value})} />
              </div>
              <div className="flex-1">
                <label className="block text-sm font-medium text-slate-300 mb-1">Hora Fin</label>
                <input type="time" className="w-full bg-slate-900/50 border border-dark-border rounded-lg shadow-sm focus:ring-2 focus:ring-corporate-blue focus:border-corporate-blue text-white px-3 py-2" value={newMinuta.horaFin} onChange={e => setNewMinuta({...newMinuta, horaFin: e.target.value})} />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-bold text-slate-300 mb-2">Participantes Pompeyo</label>
              {(newMinuta.participantesPompeyo || []).map((p: string, i: number) => (
                <input key={i} type="text" className="w-full bg-slate-900/50 border border-dark-border rounded-lg shadow-sm mb-2 text-sm focus:ring-2 focus:ring-corporate-blue focus:border-corporate-blue text-white placeholder-slate-500 px-3 py-2" placeholder="Nombre..." value={p} onChange={e => {
                  const arr = [...(newMinuta.participantesPompeyo || [])]; arr[i] = e.target.value; setNewMinuta({...newMinuta, participantesPompeyo: arr});
                }} />
              ))}
              <button onClick={() => setNewMinuta({...newMinuta, participantesPompeyo: [...(newMinuta.participantesPompeyo || []), ""]})} className="text-xs text-corporate-blue font-bold flex items-center gap-1 hover:text-blue-500">+ Agregar participante</button>
            </div>
            <div>
              <label className="block text-sm font-bold text-slate-300 mb-2">Participantes Cliente</label>
              {(newMinuta.participantesCliente || []).map((p: string, i: number) => {
                const isContact = contacts.some((c: any) => c.name === p);
                const isOther = !isContact && p !== "";
                return (
                  <div key={i} className="flex gap-2 mb-2">
                    <select 
                      className={`bg-slate-900/50 border border-dark-border rounded-lg text-sm shadow-sm focus:ring-2 focus:ring-corporate-blue focus:border-corporate-blue text-white px-3 py-2 ${isOther ? 'w-1/3' : 'w-full'}`}
                      value={isOther ? "Otro" : p} 
                      onChange={e => {
                        const arr = [...(newMinuta.participantesCliente || [])];
                        arr[i] = e.target.value === "Otro" ? "Participante " + (i + 1) : e.target.value;
                        setNewMinuta({...newMinuta, participantesCliente: arr});
                      }}
                    >
                      <option value="">Seleccione participante...</option>
                      {contacts.map((c: any) => <option key={c.id} value={c.name}>{c.name}</option>)}
                      <option value="Otro">Otro...</option>
                    </select>
                    {isOther && (
                      <input 
                        type="text" 
                        className="flex-1 bg-slate-900/50 border border-dark-border rounded-lg text-sm shadow-sm focus:ring-2 focus:ring-corporate-blue focus:border-corporate-blue text-white px-3 py-2" 
                        placeholder="Escribir nombre..." 
                        value={p.startsWith("Participante ") ? "" : p} 
                        onChange={e => {
                          const arr = [...(newMinuta.participantesCliente || [])];
                          arr[i] = e.target.value;
                          setNewMinuta({...newMinuta, participantesCliente: arr});
                        }} 
                      />
                    )}
                  </div>
                );
              })}
              <button onClick={() => setNewMinuta({...newMinuta, participantesCliente: [...(newMinuta.participantesCliente || []), ""]})} className="text-xs text-corporate-blue font-bold flex items-center gap-1 hover:text-blue-500">+ Agregar participante</button>
            </div>
          </div>

          <div>
            <label className="block text-sm font-bold text-slate-300 mb-1">Resumen / Temas Tratados</label>
            <textarea rows={3} className="w-full bg-slate-900/50 border border-dark-border rounded-lg shadow-sm focus:ring-2 focus:ring-corporate-blue focus:border-corporate-blue text-white placeholder-slate-500 px-3 py-2 resize-none" placeholder="Ingresa los puntos discutidos..." value={newMinuta.resumen} onChange={e => setNewMinuta({...newMinuta, resumen: e.target.value})}></textarea>
          </div>

          <div>
            <div className="flex justify-between items-center mb-2">
              <label className="block text-sm font-bold text-slate-300">Vehículos de Interés Discutidos</label>
              <button onClick={() => setNewMinuta({...newMinuta, vehiculosDiscutidos: [...(newMinuta.vehiculosDiscutidos || []), { marca: "", modelo: "", version: "", anio: new Date().getFullYear(), cantidad: 1 }]})} className="text-xs text-corporate-blue font-bold flex items-center gap-1 hover:text-blue-500 transition-colors">+ Nuevo Vehículo</button>
            </div>
            {(newMinuta.vehiculosDiscutidos || []).map((v: any, i: number) => (
              <div key={i} className="mb-4 flex flex-col md:flex-row items-start gap-4 p-4 border border-dark-border rounded-lg bg-dark-surface/50">
                <div className="w-full md:w-24 shrink-0 order-last md:order-first">
                  <label className="text-xs font-medium uppercase tracking-wide text-slate-400 mb-1 block">Cant.</label>
                  <input type="number" min="1" className="w-full bg-slate-900/50 border border-dark-border rounded-lg text-sm shadow-sm focus:ring-2 focus:ring-corporate-blue focus:border-corporate-blue text-white px-3 py-2" value={v.cantidad || 1} onChange={e => {
                    const arr = [...(newMinuta.vehiculosDiscutidos || [])]; arr[i].cantidad = parseInt(e.target.value) || 1; setNewMinuta({...newMinuta, vehiculosDiscutidos: arr});
                  }} />
                </div>
                <div className="flex-1 w-full">
                  <label className="text-xs font-medium uppercase tracking-wide text-slate-400 mb-1 block">Vehículo (Marca · Modelo · Versión)</label>
                  <input
                    type="text"
                    placeholder="Ej: BMW X1 SDRIVE20I Automática 4x2 2026"
                    className="w-full bg-slate-900/50 border border-dark-border rounded-lg text-sm shadow-sm focus:ring-2 focus:ring-corporate-blue focus:border-corporate-blue text-white px-3 py-2"
                    value={[v.tipo, v.marca, v.modelo, v.version].filter(Boolean).join(" ") || v.descripcion || ""}
                    onChange={(e) => {
                      const arr = [...(newMinuta.vehiculosDiscutidos || [])];
                      arr[i] = { ...arr[i], tipo: "", marca: e.target.value, modelo: "", version: "", descripcion: e.target.value };
                      setNewMinuta({ ...newMinuta, vehiculosDiscutidos: arr });
                    }}
                  />
                </div>
              </div>
            ))}
            {(newMinuta.vehiculosDiscutidos || []).length === 0 && <p className="text-xs text-slate-500 italic">No hay vehículos agregados.</p>}
          </div>

          <div>
            <div className="flex justify-between items-center mb-2">
              <label className="block text-sm font-bold text-slate-300">Acuerdos y Compromisos</label>
              <button onClick={() => setNewMinuta({...newMinuta, acuerdos: [...(newMinuta.acuerdos || []), { acuerdo: "", responsable: "", fechaLimite: "" }]})} className="text-xs text-corporate-blue font-bold flex items-center gap-1 hover:text-blue-500 transition-colors">+ Nuevo Acuerdo</button>
            </div>
            {(newMinuta.acuerdos || []).map((a: any, i: number) => (
              <div key={i} className="flex gap-2 mb-2">
                <input type="text" placeholder="Acuerdo..." className="flex-1 bg-slate-900/50 border border-dark-border rounded-lg text-sm shadow-sm focus:ring-2 focus:ring-corporate-blue focus:border-corporate-blue text-white px-3 py-2" value={a.acuerdo} onChange={e => {
                  const arr = [...(newMinuta.acuerdos || [])]; arr[i].acuerdo = e.target.value; setNewMinuta({...newMinuta, acuerdos: arr});
                }} />
                <div className="w-1/4 flex gap-1">
                  <select 
                    className={`bg-slate-900/50 border border-dark-border rounded-lg text-sm shadow-sm focus:ring-2 focus:ring-corporate-blue focus:border-corporate-blue text-white px-2 py-2 ${(!["", "Pompeyo Carrasco", clientName || "Empresa"].includes(a.responsable)) ? 'w-1/2' : 'w-full'}`}
                    value={["", "Pompeyo Carrasco", clientName || "Empresa"].includes(a.responsable) ? a.responsable : "Otro"} 
                    onChange={e => {
                      const arr = [...(newMinuta.acuerdos || [])]; 
                      arr[i].responsable = e.target.value === "Otro" ? "Otro responsable" : e.target.value; 
                      setNewMinuta({...newMinuta, acuerdos: arr});
                    }}
                  >
                    <option value="">Responsable...</option>
                    <option value="Pompeyo Carrasco">Pompeyo Carrasco</option>
                    <option value={clientName || "Empresa"}>{clientName || "Empresa"}</option>
                    <option value="Otro">Otro...</option>
                  </select>
                  {!["", "Pompeyo Carrasco", clientName || "Empresa"].includes(a.responsable) && (
                    <input 
                      type="text" 
                      placeholder="Nombre..." 
                      className="w-1/2 bg-slate-900/50 border border-dark-border rounded-lg text-sm shadow-sm focus:ring-2 focus:ring-corporate-blue focus:border-corporate-blue text-white px-2 py-2" 
                      value={a.responsable === "Otro responsable" ? "" : a.responsable} 
                      onChange={e => {
                        const cleanAcuerdos = newMinuta.acuerdos.map((a: any) => ({
                          ...a,
                          responsable: a.responsable === "Otro responsable" ? "" : a.responsable
                        }));
                        const arr = [...cleanAcuerdos]; arr[i].responsable = e.target.value; 
                        setNewMinuta({...newMinuta, acuerdos: arr});
                      }} 
                    />
                  )}
                </div>
                <input type="date" className="w-1/4 bg-slate-900/50 border border-dark-border rounded-lg text-sm shadow-sm focus:ring-2 focus:ring-corporate-blue focus:border-corporate-blue text-white px-3 py-2" value={a.fechaLimite} onChange={e => {
                  const arr = [...(newMinuta.acuerdos || [])]; arr[i].fechaLimite = e.target.value; setNewMinuta({...newMinuta, acuerdos: arr});
                }} />
              </div>
            ))}
            {(newMinuta.acuerdos || []).length === 0 && <p className="text-xs text-slate-500 italic">No hay acuerdos agregados.</p>}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-bold text-slate-300 mb-1">Próximos Pasos</label>
              <textarea rows={2} className="w-full bg-slate-900/50 border border-dark-border rounded-lg shadow-sm focus:ring-2 focus:ring-corporate-blue focus:border-corporate-blue text-white placeholder-slate-500 px-3 py-2 resize-none" placeholder="Próximas acciones..." value={newMinuta.proximosPasos} onChange={e => setNewMinuta({...newMinuta, proximosPasos: e.target.value})}></textarea>
            </div>
            <div>
              <label className="block text-sm font-bold text-slate-300 mb-1">Observaciones</label>
              <textarea rows={2} className="w-full bg-slate-900/50 border border-dark-border rounded-lg shadow-sm focus:ring-2 focus:ring-corporate-blue focus:border-corporate-blue text-white placeholder-slate-500 px-3 py-2 resize-none" placeholder="Otras observaciones..." value={newMinuta.observaciones} onChange={e => setNewMinuta({...newMinuta, observaciones: e.target.value})}></textarea>
            </div>
          </div>
          
          <div className="flex flex-wrap justify-end gap-3 pt-4 border-t border-dark-border">
            <button
              onClick={() => { setIsCreating(false); setEditingId(null); }}
              className="px-4 py-2 text-sm font-medium rounded-lg transition-colors"
              style={{
                color: 'var(--muted-text)',
                background: 'transparent',
                border: '1px solid var(--card-border)',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.color = 'var(--heading-text)';
                e.currentTarget.style.background = 'var(--table-row-hover)';
                e.currentTarget.style.borderColor = 'var(--muted-text)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.color = 'var(--muted-text)';
                e.currentTarget.style.background = 'transparent';
                e.currentTarget.style.borderColor = 'var(--card-border)';
              }}
            >
              Cancelar
            </button>

            <div className="relative inline-block text-left group">
              <button className="px-5 py-2.5 text-sm font-bold text-white bg-corporate-blue hover:bg-blue-700 rounded-lg shadow-sm flex items-center gap-2 transition-all">
                Opciones <ChevronDown size={16} />
              </button>
              <div className="absolute right-0 bottom-full mb-2 w-64 rounded-xl shadow-2xl bg-white border border-slate-200 ring-1 ring-black ring-opacity-5 invisible group-hover:visible opacity-0 group-hover:opacity-100 transition-all z-50 overflow-hidden">
                <div className="py-1 flex flex-col" role="menu">
                  <button
                    onClick={handleCreateMinuta}
                    className="flex items-center gap-3 px-4 py-3 text-sm text-slate-700 hover:bg-blue-50 hover:text-corporate-blue transition-colors w-full text-left"
                  >
                    <FileText size={16} className="text-corporate-blue" />
                    <span className="font-medium">{editingId ? "Guardar Cambios" : "Guardar Borrador"}</span>
                  </button>
                  <div className="h-px bg-slate-200 my-1"></div>
                  <button
                    onClick={() => setPreviewMinuta(newMinuta)}
                    className="flex items-center gap-3 px-4 py-3 text-sm text-slate-700 hover:bg-blue-50 hover:text-corporate-blue transition-colors w-full text-left"
                  >
                    <FileText size={16} className="text-corporate-blue" />
                    <span className="font-medium">Vista Previa del PDF</span>
                  </button>
                  <div className="h-px bg-slate-200 my-1"></div>
                  <button
                    onClick={async () => {
                      await handleCreateMinuta();
                      if (editingId) {
                        handleSendMinuta(editingId);
                      } else {
                        alert("Para enviar una minuta nueva, primero guárdela como borrador y luego use el botón 'Enviar' en la lista.");
                      }
                    }}
                    className="flex items-center gap-3 px-4 py-3 text-sm text-green-700 hover:bg-green-100 hover:text-green-800 transition-colors w-full text-left"
                  >
                    <Send size={16} className="text-green-600" />
                    <span className="font-bold">Guardar y Enviar al Cliente</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Lista de Minutas */}
      <div className="space-y-4">
        {minutas.length === 0 && selectedProjectId ? (
          <div className="text-center py-8 bg-dark-surface rounded-xl border border-dashed border-dark-border">
            <FileText className="mx-auto h-10 w-10 text-slate-500 mb-2" />
            <p className="text-slate-400">No hay minutas registradas para este proyecto.</p>
          </div>
        ) : (
          minutas.map((minuta) => (
            <div key={minuta.id} className="bg-dark-surface border border-dark-border rounded-xl p-5 shadow-sm">
              <div className="flex justify-between items-start mb-3">
                <div className="flex items-center gap-3">
                  <h3 className="text-lg font-bold text-white">{minuta.folio}</h3>
                  <span className={`text-xs px-2 py-1 rounded-full font-medium flex items-center gap-1 ${
                    minuta.status === 'enviada' ? 'bg-green-500/20 text-green-400 border border-green-500/30' : 'bg-slate-800 text-slate-300 border border-slate-600'
                  }`}>
                    {minuta.status === 'enviada' ? <Send size={12}/> : <Clock size={12}/>}
                    {minuta.status === 'enviada' ? 'Enviada' : 'Borrador'}
                  </span>
                </div>
                <div className="text-sm text-slate-400 flex items-center gap-2">
                  <Clock size={14} />
                  {minuta.fecha}
                </div>
              </div>

              <div className="mb-4">
                <p className="text-sm text-slate-300"><span className="font-semibold text-white">Motivo:</span> {minuta.motivo}</p>
              </div>

              <div className="flex items-center gap-3 border-t border-dark-border pt-4 mt-2">
                <button onClick={() => handleEdit(minuta)} className="text-corporate-blue text-sm font-medium hover:text-blue-500 flex items-center gap-1 transition-colors">
                  <Edit size={16} /> Ver / Editar Detalles
                </button>
                <button
                  onClick={() => handleDownloadPdf(minuta)}
                  className="text-slate-400 text-sm font-medium hover:text-white flex items-center gap-1 transition-colors ml-4"
                >
                  <Download size={16} /> Descargar PDF
                </button>
                <button
                  onClick={() => setPreviewMinuta(minuta)}
                  className="text-slate-400 text-sm font-medium hover:text-white flex items-center gap-1 transition-colors ml-4"
                >
                  <Eye size={16} /> Previsualizar PDF
                </button>
                {minuta.status === "borrador" && (
                  <button
                    onClick={() => handleOpenMinutaSendModal(minuta)}
                    className="ml-auto flex items-center gap-2 bg-green-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-green-700 transition-colors shadow-sm"
                  >
                    <Send size={14} /> Enviar al Cliente
                  </button>
                )}
                {minuta.status === "enviada" && minuta.sentAt && (
                   <span className="ml-auto text-xs text-slate-400 italic">
                     Enviada el {format(new Date(minuta.sentAt), "dd/MM/yyyy HH:mm")}
                   </span>
                )}
                <button 
                  onClick={() => handleDelete(minuta.id)}
                  className={`${minuta.status === "borrador" ? 'ml-2' : 'ml-auto'} p-2 text-red-500 hover:bg-red-500/20 rounded-lg transition-colors`}
                  title="Eliminar minuta"
                >
                  <Trash2 size={18} />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Modal de Vista Previa — renderizado en document.body vía portal
          para escapar del contenedor con backdrop-filter (que rompe `position:
          fixed` y haría que el modal quede confinado a la pestaña). */}
      {/* Modal Enviar Minuta por Email */}
      {showSendEmailModal && typeof window !== "undefined" && createPortal(
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl w-full max-w-md p-6 animate-in fade-in zoom-in duration-200">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <Send size={18} className="text-green-400" />
                Enviar Minuta por Email
              </h2>
              <button
                type="button"
                onClick={() => { setShowSendEmailModal(false); setSendEmailResult(null); }}
                className="text-slate-400 hover:text-white transition-colors"
              >
                <X size={20} />
              </button>
            </div>

            {sendEmailResult?.ok ? (
              <div className="text-center py-6">
                <div className="w-12 h-12 bg-green-500/20 rounded-full flex items-center justify-center mx-auto mb-3">
                  <Check size={24} className="text-green-400" />
                </div>
                <p className="text-green-400 font-bold text-lg mb-1">Minuta enviada</p>
                <p className="text-slate-400 text-sm">Se envió correctamente a <strong className="text-white">{sendEmailTo}</strong></p>
                <button
                  onClick={() => { setShowSendEmailModal(false); setSendEmailResult(null); }}
                  className="mt-4 px-5 py-2 rounded-lg text-sm font-medium transition-colors border"
                  style={{ background: "var(--card-bg)", color: "var(--heading-text)", borderColor: "var(--card-border)" }}
                >
                  Cerrar
                </button>
              </div>
            ) : (
              <>
                <p className="text-slate-400 text-sm mb-4">
                  Se enviará la minuta <strong className="text-white">{sendEmailMinutaObj?.folio || ""}</strong> por correo con el PDF adjunto.
                  {preparingMinutaEmail && <span className="ml-2 text-blue-400 animate-pulse">Preparando PDF...</span>}
                </p>

                <div className="mb-4">
                  <label className="block text-sm font-medium text-slate-300 mb-1">Correo del destinatario</label>
                  <input
                    type="email"
                    className="w-full bg-slate-800 border border-slate-600 rounded-lg text-white px-3 py-2 focus:ring-2 focus:ring-green-500 focus:border-green-500 placeholder-slate-500"
                    placeholder="cliente@empresa.com"
                    value={sendEmailTo}
                    onChange={(e) => setSendEmailTo(e.target.value)}
                  />
                </div>

                {sendEmailResult?.error && (
                  <div className="mb-4 p-3 bg-red-500/20 border border-red-500/30 rounded-lg text-red-400 text-sm">
                    {sendEmailResult.error}
                  </div>
                )}

                <div className="flex gap-3 justify-end">
                  <button
                    type="button"
                    onClick={() => { setShowSendEmailModal(false); setSendEmailResult(null); }}
                    className="px-4 py-2 text-sm font-medium text-slate-400 hover:text-white border border-slate-600 hover:border-slate-500 rounded-lg transition-colors"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={handleSendMinutaEmail}
                    disabled={sendingMinutaEmail || !sendEmailTo || preparingMinutaEmail}
                    className="px-5 py-2 text-sm font-bold text-white bg-green-600 hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg transition-colors flex items-center gap-2 shadow-md"
                  >
                    {sendingMinutaEmail ? (
                      <>Enviando...</>
                    ) : (
                      <><Send size={16} /> Enviar</>
                    )}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>,
        document.body
      )}

      {previewMinuta && typeof window !== "undefined" && createPortal(
        <div className="fixed inset-0 z-[100] flex items-start justify-center p-4 bg-black/60 backdrop-blur-sm overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl my-auto flex flex-col overflow-hidden animate-in fade-in zoom-in duration-200" style={{ maxHeight: "calc(100vh - 2rem)" }}>
            <div className="flex justify-between items-center p-4 border-b border-slate-200 bg-slate-50 shrink-0">
              <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                <FileText size={20} className="text-corporate-blue" />
                Vista Previa de la Minuta
              </h2>
              <button
                type="button"
                onClick={() => setPreviewMinuta(null)}
                className="text-slate-400 hover:text-slate-600 transition-colors"
                title="Cerrar"
              >
                ✕
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto p-6 bg-slate-100">
              <div
                id="minuta-preview-content"
                className="mx-auto shadow-sm"
                style={{ width: "fit-content" }}
                dangerouslySetInnerHTML={{ __html: generatePreviewHtml(previewMinuta) }}
              />
            </div>

            <div className="p-4 border-t border-slate-200 bg-white flex justify-end gap-3 shrink-0">
              <button
                type="button"
                onClick={() => handleDownloadPdf(previewMinuta)}
                className="px-6 py-2.5 text-sm font-bold text-corporate-blue border border-corporate-blue hover:bg-blue-50 rounded-lg transition-colors flex items-center gap-2"
              >
                <Download size={18} /> Descargar
              </button>
              <button
                type="button"
                onClick={() => setPreviewMinuta(null)}
                className="px-6 py-2.5 text-sm font-medium text-slate-600 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition-colors ml-auto"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => { setPreviewMinuta(null); handleOpenMinutaSendModal(previewMinuta); }}
                className="px-6 py-2.5 text-sm font-bold text-white bg-green-600 hover:bg-green-700 rounded-lg transition-colors shadow-md flex items-center gap-2"
              >
                <Send size={18} /> Enviar al Cliente
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
