import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const actorUserId = request.headers.get("x-user-id") || null;
    if (!actorUserId) {
      return NextResponse.json({ error: "No autorizado. x-user-id es requerido en las cabeceras." }, { status: 401 });
    }

    const batch = await prisma.assignmentBatch.findUnique({
      where: { id },
      include: {
        histories: true
      }
    });

    if (!batch) {
      return NextResponse.json({ error: "Lote de asignación no encontrado" }, { status: 404 });
    }

    if (batch.status === "reverted") {
      return NextResponse.json({ error: "Este lote de asignación ya fue revertido anteriormente" }, { status: 400 });
    }

    const result = await prisma.$transaction(async (tx) => {
      // 1. Restaurar cada cliente a su dueño anterior
      for (const hist of batch.histories) {
        // Encontrar dueño actual en el momento de la reversión
        const client = await tx.client.findUnique({
          where: { id: hist.clientId },
          select: { ownerId: true }
        });

        if (!client) continue;

        // Actualizar el cliente al ownerId original previo al lote
        await tx.client.update({
          where: { id: hist.clientId },
          data: { ownerId: hist.previousOwnerId }
        });

        // Crear una nueva traza de historial indicando la reversión del lote
        await tx.assignmentHistory.create({
          data: {
            clientId: hist.clientId,
            previousOwnerId: client.ownerId,
            newOwnerId: hist.previousOwnerId,
            changedById: actorUserId,
            reason: `Reversión del lote masivo: "${batch.reason}"`,
            type: "DEFINITIVE",
            batchId: batch.id
          }
        });
      }

      // 2. Marcar el lote como revertido
      const updatedBatch = await tx.assignmentBatch.update({
        where: { id },
        data: { status: "reverted" }
      });

      return updatedBatch;
    });

    return NextResponse.json(result);
  } catch (error: any) {
    console.error("Error al revertir lote de reasignación:", error);
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}
