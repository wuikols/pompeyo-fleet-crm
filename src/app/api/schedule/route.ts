import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createNotification, notifyManagement } from "@/lib/notifications";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const clientId = searchParams.get("clientId");
    const assigneeId = searchParams.get("assigneeId");
    const status = searchParams.get("status");
    const from = searchParams.get("from"); // YYYY-MM-DD
    const to = searchParams.get("to");
    // Scope por rol: si el viewer es Vendedor, fuerza assigneeId = viewerId
    const viewerId = searchParams.get("viewerId");
    const viewerRole = searchParams.get("viewerRole");

    const where: any = {};
    if (clientId) where.clientId = clientId;
    if (status) where.status = status;
    if (from || to) {
      where.date = {};
      if (from) where.date.gte = from;
      if (to) where.date.lte = to;
    }

    // Scope: Vendedor ve lo suyo (asignado o creado). Admin/Jefatura ven todo (o filtrado por assigneeId o creador).
    if (viewerRole === "Vendedor" && viewerId) {
      where.OR = [
        { assigneeId: viewerId },
        { createdById: viewerId },
      ];
    } else if (assigneeId) {
      where.OR = [
        { assigneeId },
        { createdById: assigneeId },
      ];
    }

    const items = await prisma.scheduleItem.findMany({
      where,
      include: {
        client: { select: { id: true, name: true, rut: true } },
        minuta: { select: { id: true } },
      },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    });

    // Enriquecer con nombre del asignado para evitar otro round-trip en UI
    const assigneeIds = Array.from(new Set(items.map((i) => i.assigneeId).filter(Boolean) as string[]));
    const assignees =
      assigneeIds.length > 0
        ? await prisma.user.findMany({
            where: { id: { in: assigneeIds } },
            select: { id: true, name: true, email: true, role: true },
          })
        : [];
    const byId = new Map(assignees.map((u) => [u.id, u]));
    const enriched = items.map((i) => ({
      ...i,
      assignee: i.assigneeId ? byId.get(i.assigneeId) ?? null : null,
    }));

    return NextResponse.json(enriched);
  } catch (error: any) {
    console.error("Error GET schedule:", error);
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      clientId, type, date, time, description, location,
      createdBy, createdById, createdByRole,
      assigneeId, assignedRole,
    } = body;
    if (!clientId || !type || !date) {
      return NextResponse.json({ error: "clientId, type y date son requeridos" }, { status: 400 });
    }

    const client = await prisma.client.findUnique({
      where: { id: clientId },
      select: { id: true, name: true, creatorId: true, ownerId: true },
    });
    if (!client) {
      return NextResponse.json({ error: "Cliente no encontrado." }, { status: 404 });
    }

    let resolvedAssigneeId = assigneeId ? String(assigneeId) : null;
    if (!resolvedAssigneeId) {
      resolvedAssigneeId = createdById ? String(createdById) : (client.ownerId || client.creatorId || null);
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
        createdById: createdById ? String(createdById) : null,
        createdByRole: createdByRole ? String(createdByRole) : null,
        assigneeId: resolvedAssigneeId,
        assignedRole: assignedRole ? String(assignedRole) : null,
        status: "pendiente",
      },
    });

    // Auto-registrar observación como interacción (Activity)
    if (description && description.trim() !== "") {
      try {
        const activityUserId = createdById ? String(createdById) : (item.assigneeId || (client?.ownerId ?? client?.creatorId ?? ""));
        if (activityUserId) {
          await prisma.activity.create({
            data: {
              type: "Agendamiento",
              description: `AGENDAMIENTO: ${type} | ${description}`,
              clientId,
              userId: activityUserId,
            },
          });
        }
      } catch (e) {
        console.error("Auto-activity schedule error:", e);
      }
    }

    // Notificar
    try {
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
      else {
        const targetUserId = client?.ownerId || client?.creatorId;
        if (targetUserId) {
          await createNotification({
            userId: targetUserId,
            actorId,
            type: "schedule",
            title: `Nueva gestión agendada — ${clientName}`,
            description: desc,
            link,
            entityType: "schedule",
            entityId: item.id,
          });
        }
      }
      // Notificar a jefatura/admin de TODO agendamiento del equipo (visibilidad supervisión)
      await notifyManagement({
        actorId,
        type: "schedule_mgmt",
        title: `${item.type} — ${clientName}`,
        description: desc,
        link,
        entityType: "schedule",
        entityId: item.id,
      });
    } catch (e) { console.error("Notif schedule error:", e); }

    // Auto-crear minuta en blanco para tipos de reunión
    if (String(type).includes("Reunión")) {
      try {
        const lastMinuta = await prisma.minuta.findFirst({
          orderBy: { folio: 'desc' },
          select: { folio: true }
        });
        let nextNum = 1;
        if (lastMinuta && lastMinuta.folio.startsWith("MIN-")) {
          const match = lastMinuta.folio.match(/MIN-(\d+)/);
          if (match) {
            nextNum = parseInt(match[1], 10) + 1;
          }
        }
        let modality = "Presencial";
        if (String(type).toLowerCase().includes("virtual")) {
          modality = "Videollamada";
        } else if (String(type).toLowerCase().includes("terreno")) {
          modality = "Terreno";
        }

        await prisma.minuta.create({
          data: {
            folio: `MIN-${String(nextNum).padStart(3, "0")}`,
            fecha: String(date),
            horaInicio: time ? String(time) : undefined,
            modalidad: modality,
            clientId: String(clientId),
            scheduleItemId: item.id,
            status: "borrador",
          },
        });
      } catch (e) { console.error("Auto-minuta error:", e); }
    }

    return NextResponse.json(item, { status: 201 });
  } catch (error: any) {
    console.error("Error POST schedule:", error);
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}
