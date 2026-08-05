import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

/**
 * PATCH /api/activities/[id]
 * Edita una interacción y registra la modificación en ChangeLog (auditoría visible para todos).
 * Body: { type?, description?, date?, userId } — userId del editor para la auditoría.
 */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const { type, description, date, userId } = body;

    const current = await prisma.activity.findUnique({
      where: { id },
      include: {
        user: { select: { name: true } },
      },
    });
    if (!current) {
      return NextResponse.json({ error: "Interacción no encontrada" }, { status: 404 });
    }

    // Construir el set de cambios para auditoría
    const changes: Array<{ field: string; before: string; after: string }> = [];
    const updateData: any = {};
    if (type !== undefined && type !== current.type) {
      changes.push({ field: "Tipo", before: current.type, after: String(type) });
      updateData.type = String(type);
    }
    if (description !== undefined && description !== current.description) {
      changes.push({ field: "Descripción", before: current.description, after: String(description) });
      updateData.description = String(description);
    }
    if (date !== undefined) {
      const newDate = new Date(date);
      if (!isNaN(newDate.getTime()) && newDate.getTime() !== current.date.getTime()) {
        const fmt = (d: Date) => d.toLocaleString("es-CL", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
        changes.push({ field: "Fecha", before: fmt(current.date), after: fmt(newDate) });
        updateData.date = newDate;
      }
    }

    if (changes.length === 0) {
      return NextResponse.json(current);
    }

    const updated = await prisma.activity.update({
      where: { id },
      data: updateData,
      include: { user: { select: { id: true, name: true, email: true } } },
    });

    // Registrar auditoría en ChangeLog (visible a todos los usuarios en la pestaña Registros de Cambios)
    if (current.clientId) {
      let editorName = "Usuario";
      if (userId) {
        const u = await prisma.user.findUnique({ where: { id: userId }, select: { name: true } });
        if (u) editorName = u.name;
      }
      const summary = changes.map((c) => `${c.field}: "${c.before}" → "${c.after}"`).join(" · ");
      await prisma.changeLog.create({
        data: {
          clientId: current.clientId,
          userName: editorName,
          action: `Editó interacción ${current.type} (${current.user?.name || "—"}): ${summary}`,
        },
      });
    }

    return NextResponse.json(updated);
  } catch (e: any) {
    console.error("Error PATCH activity:", e);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}

/**
 * DELETE /api/activities/[id]
 * Elimina una interacción. Solo accesible por Jefatura/Administrador.
 */
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const userRole = request.headers.get("x-user-role");
    if (userRole !== "Administrador" && userRole !== "Jefatura") {
      return NextResponse.json({ error: "No tienes permisos suficientes para esta acción." }, { status: 403 });
    }

    const { id } = await params;
    const current = await prisma.activity.findUnique({ where: { id } });
    if (!current) {
      return NextResponse.json({ error: "Interacción no encontrada" }, { status: 404 });
    }
    await prisma.activity.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (e: any) {
    console.error("Error DELETE activity:", e);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}
