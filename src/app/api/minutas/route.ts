import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { notifyManagement } from "@/lib/notifications";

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
      clientId, quoteProjectId, motivo, fecha, horaInicio, horaFin, 
      modalidad, participantesPompeyo, participantesCliente, participantesExternos,
      resumen, vehiculosDiscutidos, acuerdos, proximosPasos, observaciones
    } = body;

    // Generar Folio
    const count = await prisma.minuta.count();
    const folio = `MIN-${String(count + 1).padStart(3, '0')}`;

    const minuta = await prisma.minuta.create({
      data: {
        folio,
        clientId,
        quoteProjectId,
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

    // Notif a jefaturas/admin
    try {
      const cli = await prisma.client.findUnique({ where: { id: clientId }, select: { name: true } });
      await notifyManagement({
        type: "minuta",
        title: `Minuta ${folio} — ${cli?.name || "Cliente"}`,
        description: `${motivo ? motivo + " · " : ""}Fecha: ${fecha}${horaInicio ? " " + horaInicio : ""}.`,
        link: `/clientes/${clientId}`,
        entityType: "minuta",
        entityId: minuta.id,
      });
    } catch (e) { console.error("Notif minuta error:", e); }

    return NextResponse.json(minuta);
  } catch (error) {
    console.error("Error creating minuta:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
