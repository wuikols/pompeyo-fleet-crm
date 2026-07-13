import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { checkPermission, FORBIDDEN_RESPONSE } from "@/lib/permissions";

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const userRole = request.headers.get("x-user-role");
    const userId = request.headers.get("x-user-id") ?? "";

    if (userRole !== "Administrador" && userId) {
      const { allowed } = await checkPermission(userId, "agenda", "delete");
      if (!allowed) return NextResponse.json(FORBIDDEN_RESPONSE, { status: 403 });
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
    const body = await request.json();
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
    const originalItem = await prisma.scheduleItem.findUnique({ where: { id } });
    const item = await prisma.scheduleItem.update({ where: { id }, data });
    
    // Auto-registrar observación como interacción (Activity) al reagendar
    const isReschedule = originalItem && (
      (data.date !== undefined && data.date !== originalItem.date) || 
      (data.time !== undefined && data.time !== originalItem.time)
    );

    if (isReschedule) {
      try {
        const userIdHeader = request.headers.get("x-user-id");
        const activityUserId = userIdHeader || item.createdById || item.assigneeId;
        
        if (activityUserId) {
          await prisma.activity.create({
            data: {
              type: "Agendamiento",
              description: `REAGENDAMIENTO: ${item.type} para el ${item.date}${item.time ? ' a las ' + item.time : ''}${item.description ? ' | ' + item.description : ''}`,
              clientId: item.clientId,
              userId: activityUserId,
            },
          });
        }
      } catch (e) {
        console.error("Auto-activity reschedule error:", e);
      }
    }

    return NextResponse.json(item);
  } catch (error: any) {
    console.error("Error PATCH schedule:", error);
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}
