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
      },
      include: {
        client: true,
        assignee: true,
      },
    });

    return NextResponse.json(updatedOpportunity);
  } catch (error: any) {
    console.error("Error al mover oportunidad:", error);
    return NextResponse.json(
      { error: "Error interno del servidor" },
      { status: 500 }
    );
  }
}
