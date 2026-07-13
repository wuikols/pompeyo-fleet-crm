import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/server-auth";
import { auditLog, getRequestMeta } from "@/lib/audit";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = requireAuth(request);
  if ("error" in auth) return auth.error;

  try {
    const { id } = await params;
    const body = await request.json();
    const { salesStage } = body;

    if (!salesStage) {
      return NextResponse.json(
        { error: "salesStage es requerido" },
        { status: 400 }
      );
    }

    const validStages = [
      "Contacto Inicial",
      "Análisis",
      "Cotización Enviada",
      "Negociación",
      "Cierre"
    ];

    if (!validStages.includes(salesStage)) {
      return NextResponse.json(
        { error: "Etapa de ventas inválida" },
        { status: 400 }
      );
    }

    const project = await prisma.quoteProject.findUnique({
      where: { id },
      include: { client: true }
    });

    if (!project) {
      return NextResponse.json(
        { error: "Proyecto de cotización no encontrado" },
        { status: 404 }
      );
    }

    // Actualizar etapa
    const updatedProject = await prisma.quoteProject.update({
      where: { id },
      data: { salesStage },
    });

    const { ip, userAgent } = getRequestMeta(request);
    
    // Registrar la auditoría/actividad
    await auditLog({
      userId: auth.user.id,
      userEmail: auth.user.email,
      userRole: auth.user.role,
      action: "UPDATE",
      entityType: "QuoteProject",
      entityId: id,
      description: `Etapa de ventas actualizada manualmente a "${salesStage}"`,
      ip,
      userAgent,
      success: true,
    });

    // Registrar en activities SOLO si no existe ya un registro previo idéntico para este cliente
    const existingActivity = await prisma.activity.findFirst({
      where: {
        clientId: project.clientId,
        type: "Nota",
        description: `El estado del negocio cambió a: ${salesStage}`,
      }
    });

    if (!existingActivity) {
      await prisma.activity.create({
        data: {
          type: "Nota",
          description: `El estado del negocio cambió a: ${salesStage}`,
          userId: auth.user.id,
          clientId: project.clientId,
        }
      });
    }

    return NextResponse.json({ success: true, project: updatedProject });
  } catch (error) {
    console.error("Error updating quote project stage:", error);
    return NextResponse.json(
      { error: "Error interno del servidor" },
      { status: 500 }
    );
  }
}
