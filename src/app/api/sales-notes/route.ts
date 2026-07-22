import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createNotification, notifyManagement } from "@/lib/notifications";
import { requirePermission } from "@/lib/server-auth";

export async function GET(request: Request) {
  const authResult = await requirePermission(request as any, "cotizaciones", "view");
  if ("error" in authResult) return authResult.error;

  try {
    const { searchParams } = new URL(request.url);
    const clientId = searchParams.get("clientId");

    if (!clientId) {
      return NextResponse.json({ error: "clientId is required" }, { status: 400 });
    }

    const notes = await prisma.salesNote.findMany({
      where: { clientId },
      include: {
        quoteProject: {
          select: {
            name: true,
            stage: true,
            quotes: {
              select: { id: true, folio: true, kind: true, status: true },
              orderBy: { kind: "asc" },
            },
          },
        },
        purchaseOrder: { select: { folio: true } }
      },
      orderBy: { createdAt: 'desc' }
    });

    return NextResponse.json(notes);
  } catch (error) {
    console.error("Error fetching sales notes:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const authResult = await requirePermission(request as any, "cotizaciones", "create");
  if ("error" in authResult) return authResult.error;

  try {
    const body = await request.json();
    const { clientId, quoteProjectId, purchaseOrderId, amount, observations } = body;

    // Generar Folio NV-XXX
    const count = await prisma.salesNote.count();
    const folio = `NV-${String(count + 1).padStart(3, '0')}`;

    const note = await prisma.salesNote.create({
      data: {
        folio,
        clientId,
        quoteProjectId,
        purchaseOrderId,
        amount: amount || 0,
        observations,
        status: "generada"
      }
    });

    // Notif Nota de Venta creada
    try {
      const cli = await prisma.client.findUnique({ where: { id: clientId }, select: { name: true, creatorId: true, ownerId: true } });
      const link = `/clientes/${clientId}`;
      const desc = `Se generó la Nota de Venta ${folio}.`;
      const targetUserId = cli?.ownerId || cli?.creatorId;
      if (targetUserId) {
        await createNotification({
          userId: targetUserId,
          type: "nota_venta",
          title: `Nota de Venta: ${cli?.name || "Cliente"}`,
          description: desc,
          link,
          entityType: "salesNote",
          entityId: note.id,
        });
      }
      // Notificar a jefatura/admin cuando se genera una Nota de Venta
      await notifyManagement({
        actorId: targetUserId ?? undefined,
        type: "nota_venta",
        title: `Nueva Nota de Venta — ${cli?.name || "Cliente"}`,
        description: desc,
        link,
        entityType: "salesNote",
        entityId: note.id,
      });
    } catch (e) { console.error("Notif NV error:", e); }

    return NextResponse.json(note);
  } catch (error) {
    console.error("Error creating sales note:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
