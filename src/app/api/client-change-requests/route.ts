import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createNotification, notifyManagement } from "@/lib/notifications";

/**
 * GET /api/client-change-requests
 *   ?clientId=…   → solicitudes del cliente
 *   ?userId=…     → solicitudes hechas por el usuario
 *   ?status=pending → filtro por estado
 *   ?pendingForManager=true → todas las pendientes (para jefatura)
 */
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const clientId = searchParams.get("clientId");
    const userId   = searchParams.get("userId");
    const status   = searchParams.get("status");
    const pendingForManager = searchParams.get("pendingForManager") === "true";

    const where: any = {};
    if (clientId) where.clientId = clientId;
    if (userId)   where.requestedById = userId;
    if (status)   where.status = status;
    if (pendingForManager) where.status = "pending";

    const items = await prisma.clientChangeRequest.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: {
        client: { select: { id: true, name: true, rut: true } },
      },
    });

    // Enriquecer con nombre del solicitante (sin relación FK explícita)
    const userIds = Array.from(new Set([
      ...items.map(i => i.requestedById),
      ...items.map(i => i.reviewedById).filter(Boolean) as string[],
    ]));
    const users = await prisma.user.findMany({
      where: { id: { in: userIds } },
      select: { id: true, name: true, email: true },
    });
    const usersById = Object.fromEntries(users.map(u => [u.id, u]));
    const enriched = items.map(i => ({
      ...i,
      requestedBy: usersById[i.requestedById] || null,
      reviewedBy: i.reviewedById ? usersById[i.reviewedById] || null : null,
    }));

    return NextResponse.json(enriched);
  } catch (e: any) {
    console.error("Error GET change-requests:", e);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}

/**
 * POST: crea una solicitud de cambio. Body:
 *   { clientId, requestedById, changes: {field: {before, after}}, reason? }
 */
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { clientId, requestedById, changes, reason } = body;
    if (!clientId || !requestedById || !changes) {
      return NextResponse.json({ error: "clientId, requestedById y changes son requeridos" }, { status: 400 });
    }

    const req = await prisma.clientChangeRequest.create({
      data: {
        clientId,
        requestedById,
        changes: typeof changes === "string" ? changes : JSON.stringify(changes),
        reason: reason || null,
        status: "pending",
      },
    });

    // Notificar a jefatura/admin
    try {
      const client = await prisma.client.findUnique({ where: { id: clientId }, select: { name: true } });
      const requester = await prisma.user.findUnique({ where: { id: requestedById }, select: { name: true } });
      const fields = Object.keys(typeof changes === "string" ? JSON.parse(changes) : changes);
      await notifyManagement({
        actorId: requestedById,
        type: "cambio_datos",
        title: `Solicitud de cambio: ${client?.name || "Cliente"}`,
        description: `${requester?.name || "Un vendedor"} solicita modificar ${fields.length} campo(s): ${fields.slice(0, 4).join(", ")}${fields.length > 4 ? "..." : ""}. ${reason ? "Motivo: " + reason.slice(0, 80) : ""}`,
        link: `/clientes/${clientId}?tab=cambios`,
        entityType: "clientChangeRequest",
        entityId: req.id,
      });
    } catch (e) { console.error("Notif change-req error:", e); }

    return NextResponse.json(req, { status: 201 });
  } catch (e: any) {
    console.error("Error POST change-request:", e);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}
