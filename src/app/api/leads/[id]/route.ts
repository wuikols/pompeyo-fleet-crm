import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthUser } from "@/lib/server-auth";
import { checkPermission } from "@/lib/permissions";

// PATCH /api/leads/[id] - Actualiza un lead (ej: marcar como procesado y vincular cliente)
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const user = getAuthUser(request);
    if (!user) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    // Verificar permisos
    const { allowed } = await checkPermission(user.id, "leads", "edit");
    if (!allowed && user.role !== "Administrador") {
      return NextResponse.json({ error: "No dispones de suficientes permisos para esto" }, { status: 403 });
    }

    const body = await request.json();
    const { status, clientId } = body;

    // Validar que el lead exista
    const existingLead = await prisma.lead.findUnique({
      where: { id },
    });

    if (!existingLead) {
      return NextResponse.json({ error: "Lead no encontrado" }, { status: 404 });
    }

    const updatedLead = await prisma.lead.update({
      where: { id },
      data: {
        status: status !== undefined ? status : existingLead.status,
        clientId: clientId !== undefined ? clientId : existingLead.clientId,
      },
      include: {
        client: {
          select: {
            id: true,
            name: true,
            rut: true,
          }
        }
      }
    });

    return NextResponse.json(updatedLead);
  } catch (error: any) {
    console.error("Error al actualizar lead:", error);
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}

// DELETE /api/leads/[id] - Elimina un lead
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const user = getAuthUser(request);
    if (!user) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    // Verificar permisos
    const { allowed } = await checkPermission(user.id, "leads", "delete");
    if (!allowed && user.role !== "Administrador") {
      return NextResponse.json({ error: "No dispones de suficientes permisos para esto" }, { status: 403 });
    }

    await prisma.lead.delete({
      where: { id },
    });

    return NextResponse.json({ success: true, message: "Lead eliminado correctamente" });
  } catch (error: any) {
    console.error("Error al eliminar lead:", error);
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}
