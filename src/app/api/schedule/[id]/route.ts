import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { checkPermission, FORBIDDEN_RESPONSE } from "@/lib/permissions";

// Un item es "propio" del usuario si lo creó, si es el ejecutivo asignado, o si la
// asignación es genérica por cargo (assignedRole) y coincide con su rol — usado para
// aplicar el scoping ownOnly que la matriz de permisos ya declara.
function isOwnItem(
  item: { createdById: string | null; assigneeId: string | null; assignedRole: string | null },
  userId: string,
  userRole: string | null
) {
  return item.createdById === userId || item.assigneeId === userId || (!!item.assignedRole && item.assignedRole === userRole);
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const userRole = request.headers.get("x-user-role");
    const userId = request.headers.get("x-user-id") ?? "";

    const item = await prisma.scheduleItem.findUnique({ where: { id } });
    if (!item) return NextResponse.json({ error: "Gestión no encontrada" }, { status: 404 });

    if (userRole !== "Administrador" && userId) {
      const { allowed, ownOnly } = await checkPermission(userId, "agenda", "delete");
      if (!allowed) return NextResponse.json(FORBIDDEN_RESPONSE, { status: 403 });
      if (ownOnly && !isOwnItem(item, userId, userRole)) {
        return NextResponse.json(FORBIDDEN_RESPONSE, { status: 403 });
      }
    }

    await prisma.scheduleItem.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("Error DELETE schedule:", error);
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const userRole = request.headers.get("x-user-role");
    const userId = request.headers.get("x-user-id") ?? "";

    const originalItem = await prisma.scheduleItem.findUnique({ where: { id } });
    if (!originalItem) return NextResponse.json({ error: "Gestión no encontrada" }, { status: 404 });

    const body = await request.json();

    if (userRole !== "Administrador" && userId) {
      const { allowed, ownOnly } = await checkPermission(userId, "agenda", "edit");
      if (!allowed) return NextResponse.json(FORBIDDEN_RESPONSE, { status: 403 });
      if (ownOnly && !isOwnItem(originalItem, userId, userRole)) {
        return NextResponse.json(FORBIDDEN_RESPONSE, { status: 403 });
      }
      // Reasignar a otro ejecutivo (assigneeId) es una acción de jefatura, no del dueño del item.
      if (body.assigneeId !== undefined && body.assigneeId !== originalItem.assigneeId && userRole !== "Jefatura") {
        return NextResponse.json(FORBIDDEN_RESPONSE, { status: 403 });
      }
    }

    const data: any = {};
    if (body.type !== undefined) data.type = body.type;
    if (body.date !== undefined) data.date = body.date;
    if (body.time !== undefined) data.time = body.time;
    if (body.description !== undefined) data.description = body.description;
    if (body.location !== undefined) data.location = body.location;
    if (body.assigneeId !== undefined) data.assigneeId = body.assigneeId;
    if (body.status !== undefined) {
      data.status = body.status;
      if (body.status === "completada") data.completedAt = new Date();
      if (body.status !== "completada") data.completedAt = null;
    }

    // Si envían un comment u historyEntry, lo agregamos al arreglo history
    if (body.historyEntry) {
      const currentHistory = Array.isArray(originalItem.history) ? originalItem.history : [];
      data.history = [...currentHistory, body.historyEntry];
    }

    const item = await prisma.scheduleItem.update({ where: { id }, data });

    return NextResponse.json(item);
  } catch (error: any) {
    console.error("Error PATCH schedule:", error);
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}
