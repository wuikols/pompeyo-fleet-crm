import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthUser } from "@/lib/server-auth";

// Definición de transiciones de estados válidas según los requerimientos
const VALID_TRANSITIONS: Record<string, string[]> = {
  new: ["assigned"],
  assigned: ["contacted_quote", "lost", "cancelled"],
  contacted_quote: ["quoted", "contacted_buy", "lost", "cancelled"],
  quoted: ["contacted_buy", "lost", "cancelled"],
  contacted_buy: ["purchased", "lost", "cancelled"],
  purchased: [], // terminal
  lost: [], // terminal
  cancelled: [], // terminal
};

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  
  // 1. Autorización: Aceptar sesión por cookie o API Key de Flotas CRM
  const user = getAuthUser(request);
  const authHeader = request.headers.get("authorization");
  const expectedApiKey = process.env.FLOTAS_CRM_API_KEY || "sk_live_pompeyo_crm_key_2026_xyz";
  const token = authHeader?.startsWith("Bearer ") ? authHeader.substring(7) : authHeader;
  
  const isAuthorized = user || (token && token === expectedApiKey);
  if (!isAuthorized) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { status, note } = body;

    if (!status) {
      return NextResponse.json({ error: "El campo status es obligatorio" }, { status: 422 });
    }

    // 2. Buscar el Lead en el CRM por ID
    const lead = await prisma.lead.findUnique({
      where: { id },
    });

    if (!lead) {
      return NextResponse.json({ error: "Lead no encontrado" }, { status: 404 });
    }

    if (!lead.externalId) {
      return NextResponse.json({ error: "Este lead no está asociado a un referido de la app externa" }, { status: 422 });
    }

    // 3. Validar transiciones de estado
    const currentStatus = lead.referralStatus || "new";
    const allowedTargets = VALID_TRANSITIONS[currentStatus] || [];
    
    if (!allowedTargets.includes(status)) {
      return NextResponse.json({
        error: `Transición de estado inválida de '${currentStatus}' a '${status}'. Estados permitidos: ${allowedTargets.join(", ")}`
      }, { status: 422 });
    }

    // 4. Preparar webhook de salida a Supabase REST API
    const projectRef = process.env.SUPABASE_PROJECT_REF || "abcdefghijklmnop";
    const supabaseUrl = `https://${projectRef}.supabase.co/rest/v1/referrals?id=eq.${lead.externalId}`;
    const supabaseKey = process.env.SUPABASE_ANON_KEY || "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFiY2RlZmdoaWprbG1ub3AiLCJyb2xlIjoiYW5vbiIsImlhdCI6MTc4MDQxOTM3OSwiZXhwIjoyMDk2MDAwMDAwfQ.invalid_key_for_testing";
    
    const payload = {
      status: status,
      notes: note || `Estado actualizado en CRM Pompeyo a ${status}`
    };

    const headers = {
      "Content-Type": "application/json",
      "apikey": supabaseKey,
      "Authorization": `Bearer ${supabaseKey}`,
      "Prefer": "return=minimal"
    };

    // Crear log de webhook de salida (estado inicial)
    const log = await prisma.webhookLog.create({
      data: {
        direction: "OUTGOING",
        event: "status_updated",
        url: supabaseUrl,
        payload: JSON.stringify(payload),
        headers: JSON.stringify({
          "apikey": "***",
          "Authorization": "Bearer ***",
        }),
        deliveryStatus: "PENDING",
      },
    });

    let fetchStatus = 500;
    let fetchResponseText = "";
    let isSuccess = false;
    let fetchErrorMsg = "";

    try {
      const response = await fetch(supabaseUrl, {
        method: "PATCH",
        headers: headers,
        body: JSON.stringify(payload),
      });

      fetchStatus = response.status;
      fetchResponseText = await response.text();
      // Supabase REST API typically returns 204 No Content for PATCH with Prefer: return=minimal
      isSuccess = response.ok || response.status === 204;
      
      // Si se marca como comprado, insertamos en la tabla rewards
      if (isSuccess && status === "purchased") {
        const rewardsUrl = `https://${projectRef}.supabase.co/rest/v1/rewards`;
        const rewardsPayload = {
          referral_id: lead.externalId,
          employee_id: lead.serviceEmployeeId,
          amount: 50000,
          description: "Bono por venta de vehículo referido"
        };
        
        await fetch(rewardsUrl, {
          method: "POST",
          headers: headers,
          body: JSON.stringify(rewardsPayload)
        });
      }
    } catch (err: any) {
      fetchErrorMsg = err?.message || String(err);
      console.error("Fallo de conexión al enviar webhook a Supabase:", err);
    }

    // 5. Manejar resultados y encolar reintentos si falló
    if (isSuccess) {
      // Actualizar el log a SUCCESS
      await prisma.webhookLog.update({
        where: { id: log.id },
        data: {
          status: fetchStatus,
          response: fetchResponseText,
          deliveryStatus: "SUCCESS",
        },
      });

      // Actualizar el estado del lead localmente
      let localStatus = lead.status;
      if (status === "purchased") {
        localStatus = "Procesado";
      } else if (status === "lost" || status === "cancelled") {
        localStatus = "Rechazado";
      }

      const updatedLead = await prisma.lead.update({
        where: { id },
        data: {
          referralStatus: status,
          status: localStatus,
        },
      });

      let parsedResponse = {};
      try {
        parsedResponse = JSON.parse(fetchResponseText);
      } catch {
        parsedResponse = { raw: fetchResponseText };
      }

      return NextResponse.json({
        success: true,
        lead: updatedLead,
        supabase_response: parsedResponse,
      });
    } else {
      // Falló o hubo error de red. Calculamos el próximo intento (backoff exponencial: 1 min inicial)
      const nextAttempt = new Date(Date.now() + 60 * 1000); // 1 minuto
      
      await prisma.webhookLog.update({
        where: { id: log.id },
        data: {
          status: fetchStatus || null,
          response: fetchResponseText || null,
          error: fetchErrorMsg || null,
          deliveryStatus: "FAILED", // Queda marcado como fallido para ser tomado por el proceso de reintentos
          nextAttempt,
          attempts: 1,
        },
      });

      // De todas formas actualizamos el estado del lead localmente para no bloquear al vendedor en el CRM
      let localStatus = lead.status;
      if (status === "purchased") {
        localStatus = "Procesado";
      } else if (status === "lost" || status === "cancelled") {
        localStatus = "Rechazado";
      }

      const updatedLead = await prisma.lead.update({
        where: { id },
        data: {
          referralStatus: status,
          status: localStatus,
        },
      });

      return NextResponse.json({
        success: true,
        message: "El estado se actualizó localmente y el webhook fue encolado para reintento debido a fallas de conexión.",
        lead: updatedLead,
        queued: true,
      }, { status: 202 });
    }
  } catch (error: any) {
    console.error("Error al actualizar estado de referido:", error);
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}
