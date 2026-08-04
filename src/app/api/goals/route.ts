import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth, requirePermission } from "@/lib/server-auth";

export async function GET(request: NextRequest) {
  try {
    const authResult = requireAuth(request);
    if ("error" in authResult) return authResult.error;

    const { searchParams } = new URL(request.url);
    const month = searchParams.get("month");
    const year = searchParams.get("year");
    const userId = searchParams.get("userId"); // opcional: filtrar por ejecutivo

    let where: any = {};
    if (month && year) {
      where.month = parseInt(month);
      where.year = parseInt(year);
    }
    if (userId !== null) {
      // Si se pasa userId explícito (incluido "" o "null" para globales)
      where.userId = userId === "" || userId === "null" ? null : userId;
    }

    const goals = await prisma.goal.findMany({
      where,
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json(goals);
  } catch (error) {
    console.error("Error fetching goals:", error);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const authResult = await requirePermission(request, "config_metas", "edit");
    if ("error" in authResult) return authResult.error;

    const body = await request.json();
    const { month, year, goals, userId } = body;
    // goals: [{ metric: "nuevos_clientes", targetValue: 10 }, ...]
    // userId: string | null  — null significa meta global

    if (!month || !year || !Array.isArray(goals)) {
      return NextResponse.json({ error: "Parámetros inválidos" }, { status: 400 });
    }

    const resolvedUserId = userId && userId !== "" ? userId : null;

    // Transacción: borrar metas del mes para este usuario y recrear
    await prisma.$transaction(async (tx) => {
      await tx.goal.deleteMany({
        where: {
          month: parseInt(month),
          year: parseInt(year),
          userId: resolvedUserId,
        },
      });

      const newGoals = goals.map((g) => ({
        month: parseInt(month),
        year: parseInt(year),
        userId: resolvedUserId,
        metric: g.metric,
        targetValue: parseFloat(g.targetValue),
      }));

      await tx.goal.createMany({ data: newGoals });
    });

    return NextResponse.json({ success: true, message: "Metas actualizadas" });
  } catch (error) {
    console.error("Error saving goals:", error);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}
