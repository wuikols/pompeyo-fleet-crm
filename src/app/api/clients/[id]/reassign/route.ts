import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createNotification } from "@/lib/notifications";

/**
 * POST /api/clients/[id]/reassign
 * Body: { portfolioName?: string, userId?: string }
 *  - Si viene portfolioName → mueve el cliente a esa cartera (debe existir).
 *  - Si viene userId → mueve el cliente a la primera cartera del usuario
 *    (preferentemente de la misma región del cliente).
 *  - Las oportunidades del cliente se reasignan al nuevo dueño de la cartera.
 *
 * Permisos: requiere que el header x-user-role sea "Administrador" o "Jefatura".
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const userRole = request.headers.get("x-user-role");
    if (userRole !== "Administrador" && userRole !== "Jefatura") {
      return NextResponse.json(
        { error: "Solo Jefatura o Administrador pueden reasignar clientes" },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { portfolioName, userId } = body as { portfolioName?: string; userId?: string };

    const client = await prisma.client.findUnique({ where: { id } });
    if (!client) {
      return NextResponse.json({ error: "Cliente no encontrado" }, { status: 404 });
    }

    // Resolver cartera destino
    let targetPortfolio = null as any;
    if (portfolioName) {
      targetPortfolio = await prisma.portfolio.findUnique({ where: { name: portfolioName } });
      if (!targetPortfolio) {
        return NextResponse.json({ error: "Cartera no encontrada" }, { status: 404 });
      }
    } else if (userId) {
      const userPortfolios = await prisma.portfolio.findMany({
        where: { ownerId: userId },
        orderBy: { createdAt: "asc" },
      });
      if (userPortfolios.length === 0) {
        return NextResponse.json(
          { error: "El ejecutivo no tiene carteras asignadas" },
          { status: 400 }
        );
      }
      targetPortfolio =
        userPortfolios.find((p) => p.region === client.region) ?? userPortfolios[0];
    } else {
      return NextResponse.json(
        { error: "Debes especificar portfolioName o userId" },
        { status: 400 }
      );
    }

    // Actualizar cliente y sus oportunidades en transacción
    await prisma.$transaction([
      prisma.client.update({
        where: { id },
        data: {
          portfolio: targetPortfolio.name,
          // creatorId mapea al "Vendedor Asignado" mostrado en la ficha del cliente
          ...(targetPortfolio.ownerId ? { creatorId: targetPortfolio.ownerId } : {}),
        },
      }),
      ...(targetPortfolio.ownerId
        ? [
            prisma.opportunity.updateMany({
              where: { clientId: id },
              data: { assigneeId: targetPortfolio.ownerId },
            }),
          ]
        : []),
    ]);

    // Notificar al vendedor anterior y al nuevo
    try {
      const link = `/clientes/${id}`;
      const desc = `${client.name} fue reasignado a la cartera "${targetPortfolio.name}".`;
      // Vendedor anterior (creatorId previo, capturado antes de la transacción)
      if (client.creatorId && client.creatorId !== targetPortfolio.ownerId) {
        await createNotification({
          userId: client.creatorId,
          type: "reassign",
          title: `Cliente reasignado: ${client.name}`,
          description: `${desc} Ya no está bajo tu cartera.`,
          link,
          entityType: "client",
          entityId: id,
        });
      }
      // Vendedor nuevo
      if (targetPortfolio.ownerId && targetPortfolio.ownerId !== client.creatorId) {
        await createNotification({
          userId: targetPortfolio.ownerId,
          type: "reassign",
          title: `Nuevo cliente asignado: ${client.name}`,
          description: `Se te ha asignado ${client.name} (cartera "${targetPortfolio.name}").`,
          link,
          entityType: "client",
          entityId: id,
        });
      }
    } catch (e) { console.error("Notif reassign error:", e); }

    return NextResponse.json({
      success: true,
      portfolio: targetPortfolio.name,
      ownerId: targetPortfolio.ownerId,
    });
  } catch (error: any) {
    console.error("Error al reasignar cliente:", error);
    return NextResponse.json(
      { error: "Error interno del servidor" },
      { status: 500 }
    );
  }
}
