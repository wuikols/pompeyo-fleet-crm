import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createNotification } from "@/lib/notifications";

// GET /api/support-tickets?createdById=<id>  → tickets propios
// GET /api/support-tickets?all=1&userId=<id> → todos (solo Administrador)
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const createdById = searchParams.get("createdById");
    const all = searchParams.get("all");
    const userId = searchParams.get("userId");

    if (all) {
      const requester = userId ? await prisma.user.findUnique({ where: { id: userId } }) : null;
      if (!requester || requester.role !== "Administrador") {
        return NextResponse.json({ error: "Solo el administrador puede ver todos los tickets" }, { status: 403 });
      }
      const tickets = await prisma.supportTicket.findMany({
        include: { createdBy: { select: { id: true, name: true, email: true, role: true } } },
        orderBy: { createdAt: "desc" },
      });
      return NextResponse.json(tickets);
    }

    if (!createdById) {
      return NextResponse.json({ error: "createdById requerido" }, { status: 400 });
    }
    const tickets = await prisma.supportTicket.findMany({
      where: { createdById },
      include: { createdBy: { select: { id: true, name: true, email: true, role: true } } },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json(tickets);
  } catch (e) {
    console.error("Error GET support-tickets:", e);
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}

// POST /api/support-tickets — cualquier usuario crea un ticket; se notifica solo al Administrador
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { category, subject, description, createdById } = body;
    if (!subject?.trim() || !description?.trim() || !createdById) {
      return NextResponse.json({ error: "Asunto, descripción y usuario son requeridos" }, { status: 400 });
    }

    const ticket = await prisma.supportTicket.create({
      data: {
        category: category || "Sugerencia",
        subject: subject.trim(),
        description: description.trim(),
        createdById,
      },
      include: { createdBy: { select: { id: true, name: true } } },
    });

    // Notificar únicamente a los Administradores (campana + toast)
    try {
      const admins = await prisma.user.findMany({
        where: { status: "Activo", role: "Administrador" },
        select: { id: true },
      });
      await Promise.all(admins.map(a =>
        createNotification({
          userId: a.id,
          actorId: createdById,
          type: "soporte",
          title: `🎫 Nuevo ticket de soporte — ${ticket.category}`,
          description: `${ticket.createdBy?.name || "Usuario"}: ${ticket.subject}`,
          link: "/configuracion?tab=soporte",
          entityType: "supportTicket",
          entityId: ticket.id,
        })
      ));
    } catch (e) { console.error("Notif ticket error:", e); }

    return NextResponse.json(ticket, { status: 201 });
  } catch (e) {
    console.error("Error POST support-tickets:", e);
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}
