import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createNotification } from "@/lib/notifications";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const body = await request.json();
    const { status, observations, folio } = body;

    const currentNote = await prisma.salesNote.findUnique({ where: { id } });
    if (!currentNote) return NextResponse.json({ error: "Not found" }, { status: 404 });

    const updateData: any = {};
    let justCompleted = false;
    if (status) {
        updateData.status = status;
        if (status === "completada" && currentNote.status !== "completada") {
            updateData.completedAt = new Date();
            justCompleted = true;
        }
    }
    if (observations !== undefined) updateData.observations = observations;
    if (folio) updateData.folio = folio;

    const updatedNote = await prisma.salesNote.update({
      where: { id },
      data: updateData,
    });

    if (justCompleted) {
      try {
        const cli = await prisma.client.findUnique({ where: { id: currentNote.clientId }, select: { name: true, creatorId: true, ownerId: true } });
        const link = `/clientes/${currentNote.clientId}`;
        const desc = `Nota de Venta ${updatedNote.folio} marcada como completada.`;
        const targetUserId = cli?.ownerId || cli?.creatorId;
        if (targetUserId) {
          await createNotification({
            userId: targetUserId,
            type: "nota_venta",
            title: `Venta completada — ${cli?.name || "Cliente"}`,
            description: desc,
            link,
            entityType: "salesNote",
            entityId: id,
          });
        }
        // Nota: no se notifica a jefatura por notas de venta
      } catch (e) { console.error("Notif NV completada error:", e); }
    }

    return NextResponse.json(updatedNote);
  } catch (error) {
    console.error("Error updating sales note:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
