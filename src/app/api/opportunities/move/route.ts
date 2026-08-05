import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { opportunityId, stage, probability } = body;

    if (!opportunityId || !stage) {
      return NextResponse.json(
        { error: "Faltan campos obligatorios: opportunityId, stage" },
        { status: 400 }
      );
    }

    const opportunity = await prisma.opportunity.findUnique({
      where: { id: opportunityId },
    });

    if (!opportunity) {
      return NextResponse.json(
        { error: "Oportunidad no encontrada" },
        { status: 404 }
      );
    }

    // Actualizar la etapa de la oportunidad y opcionalmente su probabilidad
    const updatedOpportunity = await prisma.opportunity.update({
      where: { id: opportunityId },
      data: {
        stage,
        probability: probability !== undefined ? Number(probability) : undefined,
        // Solo se toca cuando la etapa realmente cambia, para que el filtro por período
        // de cada columna (Panel de Control → Negocios) refleje la fecha real del hito.
        stageEnteredAt: stage !== opportunity.stage ? new Date() : undefined,
      },
      include: {
        client: true,
        assignee: true,
      },
    });

    // Sincronizar Cotizaciones si la etapa del negocio cambia a Venta (ORDEN_COMPRA) o FACTURADO
    // Cada QuoteProject afectado registra SU PROPIA fecha real de hito (no la fecha del negocio),
    // porque un mismo cliente puede tener varios proyectos/ventas reales en el tiempo.
    if (updatedOpportunity.clientId) {
      const now = new Date();
      if (stage === "FACTURADO") {
        // Mover cotizaciones 'compra_real' a 'facturado'
        await prisma.quoteProject.updateMany({
          where: { clientId: updatedOpportunity.clientId, stage: "compra_real" },
          data: { stage: "facturado", stageFacturadoAt: now },
        });
      } else if (stage === "ORDEN_COMPRA") {
        // Mover cotizaciones 'vigente' a 'compra_real'
        await prisma.quoteProject.updateMany({
          where: { clientId: updatedOpportunity.clientId, stage: "vigente" },
          data: { stage: "compra_real", closedAt: now, stageCompraRealAt: now },
        });
      } else if (stage === "FRACASADO") {
        // Mover cotizaciones 'vigente' a 'rechazada'
        await prisma.quoteProject.updateMany({
          where: { clientId: updatedOpportunity.clientId, stage: "vigente" },
          data: { stage: "rechazada", closedAt: now, stageFracasadaAt: now },
        });
      }
    }

    return NextResponse.json(updatedOpportunity);
  } catch (error: any) {
    console.error("Error al mover oportunidad:", error);
    return NextResponse.json(
      { error: "Error interno del servidor" },
      { status: 500 }
    );
  }
}
