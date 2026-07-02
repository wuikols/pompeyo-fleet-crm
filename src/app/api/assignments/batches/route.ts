import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(request: NextRequest) {
  try {
    const batches = await prisma.assignmentBatch.findMany({
      include: {
        createdBy: { select: { id: true, name: true, email: true } },
        _count: { select: { histories: true } }
      },
      orderBy: { createdAt: "desc" }
    });

    const formatted = batches.map(b => ({
      id: b.id,
      name: b.name,
      reason: b.reason,
      criteriaJson: b.criteriaJson,
      createdById: b.createdById,
      createdBy: b.createdBy,
      createdAt: b.createdAt,
      status: b.status,
      expiresAt: b.expiresAt,
      clientCount: b._count.histories
    }));

    return NextResponse.json(formatted);
  } catch (error: any) {
    console.error("Error al obtener lotes de asignación:", error);
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { clientIds = [], newOwnerId, reason, type = "DEFINITIVE", expiresAt } = body;

    const actorUserId = request.headers.get("x-user-id") || body.actorUserId || null;
    if (!actorUserId) {
      return NextResponse.json({ error: "No autorizado. x-user-id es requerido en las cabeceras." }, { status: 401 });
    }

    const actor = await prisma.user.findUnique({
      where: { id: actorUserId },
      select: { role: true, canReassignPortfolios: true },
    });
    if (!actor || (actor.role === "Vendedor" && !actor.canReassignPortfolios)) {
      return NextResponse.json({ error: "No tienes permisos para reasignar clientes." }, { status: 403 });
    }

    if (!Array.isArray(clientIds) || clientIds.length === 0) {
      return NextResponse.json({ error: "Debes seleccionar al menos un cliente para reasignar" }, { status: 400 });
    }

    if (!reason) {
      return NextResponse.json({ error: "El motivo del lote de reasignación es obligatorio" }, { status: 400 });
    }

    const result = await prisma.$transaction(async (tx) => {
      // 1. Crear el lote
      const batch = await tx.assignmentBatch.create({
        data: {
          name: `Lote de reasignación: ${reason.substring(0, 30)}${reason.length > 30 ? "..." : ""}`,
          reason,
          createdById: actorUserId,
          status: "active",
          expiresAt: type === "TEMPORARY" && expiresAt ? new Date(expiresAt) : null
        }
      });

      // 2. Por cada cliente, reasignar y guardar en historial
      for (const cid of clientIds) {
        const client = await tx.client.findUnique({
          where: { id: cid },
          select: { ownerId: true }
        });

        if (!client) continue;

        // Actualizar el cliente
        await tx.client.update({
          where: { id: cid },
          data: { ownerId: newOwnerId || null }
        });

        // Crear el registro de historial
        await tx.assignmentHistory.create({
          data: {
            clientId: cid,
            previousOwnerId: client.ownerId,
            newOwnerId: newOwnerId || null,
            changedById: actorUserId,
            reason,
            type,
            batchId: batch.id
          }
        });
      }

      return batch;
    });

    return NextResponse.json(result, { status: 201 });
  } catch (error: any) {
    console.error("Error al crear lote de reasignación:", error);
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}
