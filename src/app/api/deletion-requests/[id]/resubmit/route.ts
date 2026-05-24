import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { notifyManagement } from "@/lib/notifications";

/**
 * POST /api/deletion-requests/[id]/resubmit
 * Reenvía una solicitud rechazada con un motivo actualizado.
 * Solo el solicitante original puede reenviar.
 * Body: { reason: string, userId: string }
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const body = await request.json().catch(() => ({}));
    const { reason, userId } = body;

    if (!reason || !String(reason).trim()) {
      return NextResponse.json({ error: "Motivo requerido" }, { status: 400 });
    }
    if (!userId) {
      return NextResponse.json({ error: "userId requerido" }, { status: 400 });
    }

    const req = await prisma.deletionRequest.findUnique({ where: { id } });
    if (!req) return NextResponse.json({ error: "Solicitud no encontrada" }, { status: 404 });
    if (req.requestedById !== userId) {
      return NextResponse.json({ error: "Solo el solicitante puede reenviar" }, { status: 403 });
    }
    if (req.status !== "rejected") {
      return NextResponse.json({ error: "Solo se pueden reenviar solicitudes rechazadas" }, { status: 400 });
    }

    const updated = await prisma.deletionRequest.update({
      where: { id },
      data: {
        status: "pending",
        reason: String(reason).trim(),
        reviewedById: null,
        reviewedAt: null,
        rejectionReason: null,
      },
    });

    // Notificar a jefatura/admin que hay una solicitud reenviada
    try {
      const requester = await prisma.user.findUnique({ where: { id: userId }, select: { name: true } });
      await notifyManagement({
        actorId: userId,
        type: "eliminacion",
        title: `Solicitud de eliminación reenviada · ${req.targetType}`,
        description: `${requester?.name || "Un vendedor"} corrigió y reenvió una solicitud. Nuevo motivo: ${String(reason).slice(0, 120)}`,
        link: `/configuracion?tab=seguridad`,
        entityType: "deletionRequest",
        entityId: id,
      });
    } catch (e) { console.error("Notif deletion resubmit error:", e); }

    return NextResponse.json(updated);
  } catch (e: any) {
    console.error("Error reenviar deletion request:", e);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}
