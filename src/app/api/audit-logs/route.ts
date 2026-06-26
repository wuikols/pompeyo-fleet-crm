import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/server-auth";

// GET /api/audit-logs?action=LOGIN&entityType=User&userId=...&from=2026-01-01&limit=100
export async function GET(request: NextRequest) {
  const auth = requireRole(request, ["Administrador"]);
  if ("error" in auth) return auth.error;

  try {
    const { searchParams } = new URL(request.url);
    const action     = searchParams.get("action")     ?? undefined;
    const entityType = searchParams.get("entityType") ?? undefined;
    const entityId   = searchParams.get("entityId")   ?? undefined;
    const userId     = searchParams.get("userId")     ?? undefined;
    const from       = searchParams.get("from")       ?? undefined;
    const to         = searchParams.get("to")         ?? undefined;
    const limit      = Math.min(Number(searchParams.get("limit") ?? "100"), 500);

    const where: Record<string, unknown> = {};
    if (action)     where.action     = action;
    if (entityType) where.entityType = entityType;
    if (entityId)   where.entityId   = entityId;
    if (userId)     where.userId     = userId;
    if (from || to) {
      where.createdAt = {
        ...(from ? { gte: new Date(from) } : {}),
        ...(to   ? { lte: new Date(to)   } : {}),
      };
    }

    const logs = await prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: limit,
      select: {
        id: true,
        userId: true,
        userEmail: true,
        userRole: true,
        action: true,
        entityType: true,
        entityId: true,
        description: true,
        ip: true,
        success: true,
        createdAt: true,
        // metadata omitido por defecto (puede ser grande)
      },
    });

    return NextResponse.json({ logs, count: logs.length });
  } catch (error) {
    console.error("Error GET audit-logs:", error);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}
