import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createNotification } from "@/lib/notifications";

const STATUS_LABEL: Record<string, string> = {
  abierto: "Abierto",
  en_proceso: "En proceso",
  resuelto: "Resuelto",
};

// PATCH /api/support-tickets/[id] — solo Administrador: estado y/o respuesta
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const { status, response, userId } = body;

    const admin = userId ? await prisma.user.findUnique({ where: { id: userId } }) : null;
    if (!admin || admin.role !== "Administrador") {
      return NextResponse.json({ error: "Solo el administrador puede gestionar tickets" }, { status: 403 });
    }

    const data: any = {};
    if (status !== undefined) data.status = status;
    if (response !== undefined) {
      data.response = response;
      data.respondedById = admin.id;
      data.respondedAt = new Date();
    }

    const ticket = await prisma.supportTicket.update({
      where: { id },
      data,
      include: { createdBy: { select: { id: true, name: true } } },
    });

    // Notificar al solicitante el cambio de estado o respuesta
    try {
      await createNotification({
        userId: ticket.createdById,
        actorId: admin.id,
        type: "soporte",
        title: `🎫 Tu ticket "${ticket.subject}" — ${STATUS_LABEL[ticket.status] || ticket.status}`,
        description: response ? `Respuesta: ${String(response).slice(0, 120)}` : `El estado cambió a ${STATUS_LABEL[ticket.status] || ticket.status}.`,
        link: "/soporte",
        entityType: "supportTicket",
        entityId: ticket.id,
      });
    } catch (e) { console.error("Notif ticket update error:", e); }

    return NextResponse.json(ticket);
  } catch (e) {
    console.error("Error PATCH support-tickets:", e);
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}
