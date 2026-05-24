import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createNotification } from "@/lib/notifications";

const APPROVER_ROLES = new Set(["Administrador", "Jefatura", "Gerencia"]);

async function canApprove(userId: string | null, role: string | null): Promise<boolean> {
  if (role && APPROVER_ROLES.has(role)) return true;
  if (!userId) return false;
  const u = await prisma.user.findUnique({ where: { id: userId }, select: { canApproveDeletions: true, role: true } });
  if (!u) return false;
  if (u.canApproveDeletions) return true;
  return APPROVER_ROLES.has(u.role);
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const userRole = request.headers.get("x-user-role");
    const userId = request.headers.get("x-user-id");
    const approver = await canApprove(userId, userRole);
    if (!approver) {
      return NextResponse.json({ error: "Solo aprobadores pueden rechazar solicitudes" }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const { rejectionReason } = body;

    const req = await prisma.deletionRequest.findUnique({ where: { id } });
    if (!req) return NextResponse.json({ error: "Solicitud no encontrada" }, { status: 404 });
    if (req.status !== "pending") {
      return NextResponse.json({ error: `La solicitud ya está ${req.status}` }, { status: 400 });
    }

    if (!rejectionReason || !String(rejectionReason).trim()) {
      return NextResponse.json({ error: "Motivo del rechazo requerido" }, { status: 400 });
    }

    const updated = await prisma.deletionRequest.update({
      where: { id },
      data: {
        status: "rejected",
        reviewedById: userId,
        reviewedAt: new Date(),
        rejectionReason: String(rejectionReason).trim(),
      },
    });

    // Notificar al solicitante con el motivo
    try {
      const reviewer = userId ? await prisma.user.findUnique({ where: { id: userId }, select: { name: true } }) : null;
      await createNotification({
        userId: req.requestedById,
        actorId: userId,
        type: "eliminacion",
        title: `Eliminación rechazada · ${req.targetType}`,
        description: `${reviewer?.name || "Una jefatura"} rechazó tu solicitud. Motivo: ${String(rejectionReason).slice(0, 160)}. Puedes corregir y reenviar.`,
        link: `/configuracion?tab=seguridad`,
        entityType: "deletionRequest",
        entityId: id,
      });
    } catch (e) { console.error("Notif deletion reject error:", e); }

    return NextResponse.json(updated);
  } catch (error: any) {
    console.error("Error al rechazar solicitud:", error);
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}
