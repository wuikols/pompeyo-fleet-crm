import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createNotification, notifyManagement } from "@/lib/notifications";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get("userId");
    const clientId = searchParams.get("clientId");

    const where: any = {};
    if (userId) where.userId = userId;
    if (clientId) {
      // Una actividad puede pertenecer al cliente directamente (Activity.clientId)
      // o indirectamente a través de la oportunidad (Opportunity.clientId).
      where.OR = [
        { clientId },
        { opportunity: { clientId } },
      ];
    }

    const activities = await prisma.activity.findMany({
      where,
      include: {
        user: { select: { id: true, name: true, email: true } },
        client: { select: { id: true, name: true, rut: true } },
        opportunity: {
          include: {
            client: { select: { id: true, name: true, rut: true } },
          },
        },
      },
      orderBy: { date: "desc" },
    });
    return NextResponse.json(activities);
  } catch (error: any) {
    console.error("Error al obtener actividades:", error);
    return NextResponse.json(
      { error: "Error interno del servidor" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { opportunityId, clientId, userId, type, description, date, assigneeName } = body;

    if (!type || !description) {
      return NextResponse.json(
        { error: "type y description son requeridos" },
        { status: 400 }
      );
    }
    if (!opportunityId && !clientId) {
      return NextResponse.json(
        { error: "Se requiere opportunityId o clientId" },
        { status: 400 }
      );
    }

    // Resolver el usuario: 1) userId explícito, 2) por nombre, 3) primer activo
    let user = null;
    if (userId) {
      user = await prisma.user.findUnique({ where: { id: userId } });
    }
    if (!user && assigneeName) {
      user = await prisma.user.findFirst({
        where: { name: { contains: assigneeName } },
      });
    }
    if (!user) {
      user = await prisma.user.findFirst({ where: { status: "Activo" } });
    }
    if (!user) {
      return NextResponse.json(
        { error: "No se encontró un usuario para registrar la actividad" },
        { status: 400 }
      );
    }

    // Parsear la fecha: soporta ISO completo, "YYYY-MM-DD" o "YYYY-MM-DDTHH:mm"
    let parsedDate: Date;
    if (!date) {
      parsedDate = new Date();
    } else if (/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      parsedDate = new Date(date + "T12:00:00");
    } else {
      parsedDate = new Date(date);
      if (isNaN(parsedDate.getTime())) parsedDate = new Date();
    }

    const activity = await prisma.activity.create({
      data: {
        type,
        description,
        date: parsedDate,
        opportunityId: opportunityId || null,
        clientId: clientId || null,
        userId: user.id,
      },
      include: {
        user: { select: { id: true, name: true, email: true } },
        client: { select: { id: true, name: true, rut: true } },
        opportunity: {
          include: { client: { select: { id: true, name: true, rut: true } } },
        },
      },
    });

    // Notificaciones: avisar al vendedor asignado del cliente (si es distinto del actor)
    try {
      const resolvedClientId = activity.clientId || activity.opportunity?.clientId;
      if (resolvedClientId) {
        const client = await prisma.client.findUnique({
          where: { id: resolvedClientId },
          select: { id: true, name: true, creatorId: true },
        });
        const clientName = client?.name || "Cliente";
        const link = `/clientes/${resolvedClientId}?scrollTo=${activity.id}`;
        const desc = `${activity.type}: ${activity.description.slice(0, 100)}`;
        // Vendedor asignado
        if (client?.creatorId) {
          await createNotification({
            userId: client.creatorId,
            actorId: user.id,
            type: "interaction",
            title: `Nueva gestión en ${clientName}`,
            description: desc,
            link,
            entityType: "activity",
            entityId: activity.id,
          });
        }
        // Jefaturas/Admin
        await notifyManagement({
          actorId: user.id,
          type: "interaction",
          title: `Gestión registrada en ${clientName}`,
          description: desc,
          link,
          entityType: "activity",
          entityId: activity.id,
        });
      }
    } catch (e) { console.error("Notif interaction error:", e); }

    return NextResponse.json(activity, { status: 201 });
  } catch (error: any) {
    console.error("Error al crear actividad:", error);
    return NextResponse.json(
      { error: "Error interno del servidor" },
      { status: 500 }
    );
  }
}
