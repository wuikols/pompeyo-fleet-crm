import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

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
    await prisma.client.deleteMany({ where: { id: { in: targetIds } } });
  } else if (targetType === "Portfolio") {
    // Antes de eliminar, desasignar clientes (igual que el DELETE individual)
    const portfolios = await prisma.portfolio.findMany({ where: { id: { in: targetIds } }, select: { name: true } });
    const names = portfolios.map((p) => p.name);
    if (names.length > 0) {
      await prisma.client.updateMany({ where: { portfolio: { in: names } }, data: { portfolio: "Sin asignar" } });
    }
    await prisma.portfolio.deleteMany({ where: { id: { in: targetIds } } });
  } else if (targetType === "User") {
    await prisma.user.deleteMany({ where: { id: { in: targetIds } } });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { targetType, targetIds, reason, requestedById, autoApprove } = body;

    if (!targetType || !Array.isArray(targetIds) || targetIds.length === 0 || !reason || !requestedById) {
      return NextResponse.json(
        { error: "targetType, targetIds (array), reason y requestedById son requeridos" },
        { status: 400 }
      );
    }
    if (!["Client", "Portfolio", "User"].includes(targetType)) {
      return NextResponse.json({ error: "targetType debe ser Client, Portfolio o User" }, { status: 400 });
    }

    const userRole = request.headers.get("x-user-role");
    const isApprover = autoApprove === true && await canApprove(requestedById, userRole);

    if (isApprover) {
      // Flujo: crear request + auto-aprobar + ejecutar borrado en transacción
      const snapshot = await generateBackupSnapshot(targetType, targetIds);
      const now = new Date();
      const created = await prisma.deletionRequest.create({
        data: {
          targetType,
          targetIds: JSON.stringify(targetIds),
          reason,
          status: "approved",
          requestedById,
          requestedAt: now,
          reviewedById: requestedById,
          reviewedAt: now,
          backupSnapshot: snapshot,
        },
      });
      await executeDeletion(targetType, targetIds);
      return NextResponse.json({ ...created, autoApproved: true }, { status: 201 });
    }

    // Flujo normal: solo crear solicitud pendiente
    const created = await prisma.deletionRequest.create({
      data: {
        targetType,
        targetIds: JSON.stringify(targetIds),
        reason,
        status: "pending",
        requestedById,
      },
    });
    return NextResponse.json(created, { status: 201 });
  } catch (error: any) {
    console.error("Error al crear solicitud de eliminación:", error);
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}

export async function GET(request: Request) {
  try {
    const userRole = request.headers.get("x-user-role");
    const userId = request.headers.get("x-user-id");
    const approver = await canApprove(userId, userRole);
    if (!approver) {
      return NextResponse.json({ error: "Solo aprobadores pueden listar solicitudes" }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status"); // "pending" | "approved" | "rejected"

    const requests = await prisma.deletionRequest.findMany({
      where: status ? { status } : undefined,
      orderBy: { requestedAt: "desc" },
    });

    // Enriquecer con info del solicitante/aprobador (best-effort)
    const userIds = Array.from(new Set(requests.flatMap((r) => [r.requestedById, r.reviewedById].filter(Boolean) as string[])));
    const users = await prisma.user.findMany({
      where: { id: { in: userIds } },
      select: { id: true, name: true, email: true, role: true },
    });
    const userMap = Object.fromEntries(users.map((u) => [u.id, u]));

    const enriched = requests.map((r) => ({
      ...r,
      targetIds: JSON.parse(r.targetIds || "[]"),
      requestedBy: userMap[r.requestedById] ?? null,
      reviewedBy: r.reviewedById ? (userMap[r.reviewedById] ?? null) : null,
    }));

    return NextResponse.json(enriched);
  } catch (error: any) {
    console.error("Error al listar solicitudes:", error);
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}
