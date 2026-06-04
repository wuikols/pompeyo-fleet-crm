import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
// notifyManagement removido: jefatura solo recibe notificaciones de solicitudes de usuarios

export async function GET(request: Request) {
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

    const minuta = await prisma.minuta.create({
      data: {
        folio,
        clientId,
        quoteProjectId,
        scheduleItemId: scheduleItemId || undefined,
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

    // Nota: no se notifica a jefatura por minutas individuales

    return NextResponse.json(minuta);
  } catch (error) {
    console.error("Error creating minuta:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
