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

async function generateBackupSnapshot(targetType: string, targetIds: string[]): Promise<string> {
  if (targetType === "Client") {
    const records = await prisma.client.findMany({
      where: { id: { in: targetIds } },
      include: {
        contacts: true,
        opportunities: {
          include: {
            activities: { include: { user: { select: { id: true, name: true, email: true } } } },
            assignee: { select: { id: true, name: true, email: true } },
          },
        },
      },
    });
    return JSON.stringify({ targetType, generatedAt: new Date().toISOString(), records }, null, 2);
  }
  if (targetType === "Portfolio") {
    const records = await prisma.portfolio.findMany({ where: { id: { in: targetIds } } });
    return JSON.stringify({ targetType, generatedAt: new Date().toISOString(), records }, null, 2);
  }
  if (targetType === "Agreement") {
    const records = await prisma.agreement.findMany({
      where: { id: { in: targetIds } },
      include: {
        clients: { include: { client: { select: { id: true, name: true } } } },
        visibilities: { include: { user: { select: { id: true, name: true } } } }
      }
    });
    return JSON.stringify({ targetType, generatedAt: new Date().toISOString(), records }, null, 2);
  }
  if (targetType === "User") {
    const records = await prisma.user.findMany({
      where: { id: { in: targetIds } },
      select: { id: true, rut: true, name: true, email: true, role: true, position: true, branch: true, costCenter: true, createdAt: true },
    });
    return JSON.stringify({ targetType, generatedAt: new Date().toISOString(), records }, null, 2);
  }
  return JSON.stringify({ targetType, generatedAt: new Date().toISOString(), records: [] });
}

async function executeDeletion(targetType: string, targetIds: string[]) {
  if (targetType === "Client") {
    // Borrado en cascada: Opportunity.clientId tiene onDelete: SetNull en el
    // schema, así que las oportunidades sobrevivirían al borrado y seguirían
    // apareciendo en el pipeline. Las eliminamos primero para que todo lo
    // relacionado al cliente se vaya con él.
    await prisma.$transaction([
      prisma.opportunity.deleteMany({ where: { clientId: { in: targetIds } } }),
      prisma.client.deleteMany({ where: { id: { in: targetIds } } }),
    ]);
  } else if (targetType === "Portfolio") {
    const portfolios = await prisma.portfolio.findMany({ where: { id: { in: targetIds } }, select: { name: true } });
    const names = portfolios.map((p) => p.name);
    if (names.length > 0) {
      await prisma.client.updateMany({ where: { portfolio: { in: names } }, data: { portfolio: "Sin asignar" } });
    }
    await prisma.portfolio.deleteMany({ where: { id: { in: targetIds } } });
  } else if (targetType === "Agreement") {
    await prisma.agreement.deleteMany({ where: { id: { in: targetIds } } });
  } else if (targetType === "User") {
    await prisma.user.deleteMany({ where: { id: { in: targetIds } } });
  }
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const userRole = request.headers.get("x-user-role");
    const userId = request.headers.get("x-user-id");
    const approver = await canApprove(userId, userRole);
    if (!approver) {
      return NextResponse.json({ error: "Solo aprobadores pueden aprobar solicitudes" }, { status: 403 });
    }

    const req = await prisma.deletionRequest.findUnique({ where: { id } });
    if (!req) {
      return NextResponse.json({ error: "Solicitud no encontrada" }, { status: 404 });
    }
    if (req.status !== "pending") {
      return NextResponse.json({ error: `La solicitud ya está ${req.status}` }, { status: 400 });
    }

    const targetIds: string[] = JSON.parse(req.targetIds || "[]");
    const snapshot = await generateBackupSnapshot(req.targetType, targetIds);

    const updated = await prisma.deletionRequest.update({
      where: { id },
      data: {
        status: "approved",
        reviewedById: userId,
        reviewedAt: new Date(),
        backupSnapshot: snapshot,
      },
    });

    // Ejecutar borrado después de guardar el snapshot
    await executeDeletion(req.targetType, targetIds);

    // Notificar al solicitante
    try {
      const reviewer = userId ? await prisma.user.findUnique({ where: { id: userId }, select: { name: true } }) : null;
      await createNotification({
        userId: req.requestedById,
        actorId: userId,
        type: "eliminacion",
        title: `Eliminación aprobada · ${req.targetType}`,
        description: `${reviewer?.name || "Una jefatura"} aprobó tu solicitud de eliminación. Los registros fueron eliminados (respaldo generado).`,
        link: `/configuracion?tab=seguridad`,
        entityType: "deletionRequest",
        entityId: id,
      });
    } catch (e) { console.error("Notif deletion approve error:", e); }

    return NextResponse.json(updated);
  } catch (error: any) {
    console.error("Error al aprobar solicitud:", error);
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}
