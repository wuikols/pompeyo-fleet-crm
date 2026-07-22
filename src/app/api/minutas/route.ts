import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/server-auth";
// notifyManagement removido: jefatura solo recibe notificaciones de solicitudes de usuarios

function mapModalidadToMeetingType(modalidad?: string): string {
  const mod = modalidad || "Presencial";
  if (mod === "Videollamada" || mod === "Virtual") {
    return "Reunión OnLine";
  }
  if (mod === "Terreno") {
    return "Reunión Terreno";
  }
  return "Reunión Sucursal";
}

export async function GET(request: Request) {
  const authResult = await requirePermission(request as any, "clientes", "view");
  if ("error" in authResult) return authResult.error;

  try {
    const { searchParams } = new URL(request.url);
    const clientId = searchParams.get("clientId");
    const quoteProjectId = searchParams.get("quoteProjectId");

    let where = {};
    if (clientId) where = { ...where, clientId };
    if (quoteProjectId) where = { ...where, quoteProjectId };

    const minutas = await prisma.minuta.findMany({
      where,
      orderBy: { createdAt: 'desc' }
    });

    return NextResponse.json(minutas);
  } catch (error) {
    console.error("Error fetching minutas:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const authResult = await requirePermission(request as any, "clientes", "create");
  if ("error" in authResult) return authResult.error;

  try {
    const body = await request.json();
    const {
      clientId, quoteProjectId, scheduleItemId, motivo, fecha, horaInicio, horaFin,
      modalidad, participantesPompeyo, participantesCliente, participantesExternos,
      resumen, vehiculosDiscutidos, acuerdos, proximosPasos, observaciones
    } = body;

    // Generar Folio
    const lastMinuta = await prisma.minuta.findFirst({
      orderBy: { folio: 'desc' },
      select: { folio: true }
    });
    let nextNum = 1;
    if (lastMinuta && lastMinuta.folio.startsWith("MIN-")) {
      const match = lastMinuta.folio.match(/MIN-(\d+)/);
      if (match) {
        nextNum = parseInt(match[1], 10) + 1;
      }
    }
    const folio = `MIN-${String(nextNum).padStart(3, '0')}`;

    // Auto-crear reunión si no se proporcionó una vinculada
    let finalScheduleItemId = scheduleItemId || null;
    if (!finalScheduleItemId) {
      try {
        let resolvedAssigneeId = null;
        const opp = await prisma.opportunity.findFirst({
          where: { clientId, stage: { not: "CERRADA_PERDIDA" } },
          orderBy: { createdAt: 'desc' }
        });
        if (opp && opp.assigneeId) {
          resolvedAssigneeId = opp.assigneeId;
        } else {
          const fallbackUser = await prisma.user.findFirst();
          if (fallbackUser) resolvedAssigneeId = fallbackUser.id;
        }

        const meetingType = mapModalidadToMeetingType(modalidad);
        const newMeeting = await prisma.scheduleItem.create({
          data: {
            clientId,
            type: meetingType,
            date: fecha,
            time: horaInicio || "09:00",
            description: motivo || "Reunión de cotización",
            status: "pendiente",
            assigneeId: resolvedAssigneeId,
          }
        });
        finalScheduleItemId = newMeeting.id;
      } catch (e) {
        console.error("Error auto-creating meeting for minuta:", e);
      }
    }

    const minuta = await prisma.minuta.create({
      data: {
        folio,
        clientId,
        quoteProjectId,
        scheduleItemId: finalScheduleItemId,
        motivo,
        fecha,
        horaInicio,
        horaFin,
        modalidad,
        participantesPompeyo: JSON.stringify(participantesPompeyo || []),
        participantesCliente: JSON.stringify(participantesCliente || []),
        participantesExternos: JSON.stringify(participantesExternos || []),
        resumen,
        vehiculosDiscutidos: JSON.stringify(vehiculosDiscutidos || []),
        acuerdos: JSON.stringify(acuerdos || []),
        proximosPasos,
        observaciones,
        status: "borrador"
      },
    });

    // Actualizar stage del QuoteProject a "Negociación"
    if (quoteProjectId) {
      await prisma.quoteProject.update({
        where: { id: quoteProjectId },
        data: { salesStage: "Negociación" }
      }).catch(err => console.error("Error auto-updating QuoteProject stage:", err));
    }

    // Nota: no se notifica a jefatura por minutas individuales

    return NextResponse.json(minuta);
  } catch (error) {
    console.error("Error creating minuta:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

