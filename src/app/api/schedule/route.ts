import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createNotification, notifyManagement } from "@/lib/notifications";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const clientId = searchParams.get("clientId");
    if (!clientId) {
      return NextResponse.json({ error: "clientId requerido" }, { status: 400 });
    }
    const items = await prisma.scheduleItem.findMany({
      where: { clientId },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    });
    return NextResponse.json(items);
  } catch (error: any) {
    console.error("Error GET schedule:", error);
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { clientId, type, date, time, description, location, createdBy, assigneeId, assignedRole } = body;
    if (!clientId || !type || !date) {
      return NextResponse.json({ error: "clientId, type y date son requeridos" }, { status: 400 });
    }
    const item = await prisma.scheduleItem.create({
      data: {
        clientId,
        type: String(type),
        date: String(date),
        time: time ? String(time) : null,
        description: String(description || ""),
        location: location ? String(location) : null,
        createdBy: createdBy ? String(createdBy) : null,
        assigneeId: assigneeId ? String(assigneeId) : null,
        assignedRole: assignedRole ? String(assignedRole) : null,
      },
    });
    // Notificar
    try {
      const client = await prisma.client.findUnique({
        where: { id: item.clientId },
        select: { id: true, name: true, creatorId: true },
      });
      const clientName = client?.name || "Cliente";
      const link = `/clientes/${item.clientId}`;
      const when = `${item.date}${item.time ? " " + item.time : ""}`;
      const desc = `${item.type} · ${when} — ${item.description.slice(0, 100)}`;
      // Resolver el actor por nombre (createdBy) para no autonotificar
      let actorId: string | null = null;
      if (item.createdBy) {
        const actor = await prisma.user.findFirst({
          where: { name: item.createdBy },
          select: { id: true },
        });
        actorId = actor?.id || null;
      }

      // 1) Si hay assigneeId explícito → notificarle directamente
      if (item.assigneeId) {
        await createNotification({
          userId: item.assigneeId,
          actorId,
          type: "schedule",
          title: `Nueva tarea asignada — ${clientName}`,
          description: desc,
          link,
          entityType: "schedule",
          entityId: item.id,
        });
      }
      // 2) Si hay assignedRole (cargo) → notificar a todos los usuarios con ese cargo/rol
      else if (item.assignedRole) {
        const matches = await prisma.user.findMany({
          where: {
            status: "Activo",
            OR: [
              { position: item.assignedRole },
              { role: item.assignedRole },
            ],
          },
          select: { id: true },
        });
        for (const u of matches) {
          await createNotification({
            userId: u.id,
            actorId,
            type: "schedule",
            title: `Nueva tarea para ${item.assignedRole} — ${clientName}`,
            description: desc,
            link,
            entityType: "schedule",
            entityId: item.id,
          });
        }
      }
      // 3) Sin destinatario explícito → cae al vendedor asignado del cliente (comportamiento anterior)
      else if (client?.creatorId) {
        await createNotification({
          userId: client.creatorId,
          actorId,
          type: "schedule",
          title: `Nueva gestión agendada — ${clientName}`,
          description: desc,
          link,
          entityType: "schedule",
          entityId: item.id,
        });
      }
      await notifyManagement({
        actorId,
        type: "schedule",
        title: `Agendamiento en ${clientName}`,
        description: desc,
        link,
        entityType: "schedule",
        entityId: item.id,
      });
    } catch (e) { console.error("Notif schedule error:", e); }

    return NextResponse.json(item, { status: 201 });
  } catch (error: any) {
    console.error("Error POST schedule:", error);
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}
