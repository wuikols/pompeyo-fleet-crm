import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/server-auth";

/**
 * POST /api/admin/wipe-orphan-opportunities
 *
 * Endpoint admin-only que elimina:
 *  - Todas las actividades cuya oportunidad no tiene clientId (clientId = null)
 *  - Todas las oportunidades con clientId = null
 *
 * Útil para limpiar data de pruebas que ensucia el pipeline.
 * Requiere header `x-user-role: Administrador`.
 */
export async function POST(request: NextRequest) {
  const auth = requireRole(request, ["Administrador"]);
  if ("error" in auth) return auth.error;

  try {
    const userRole = request.headers.get("x-user-role");
    if (userRole !== "Administrador") {
      return NextResponse.json(
        { error: "Solo Administradores pueden ejecutar este wipe" },
        { status: 403 }
      );
    }

    // Buscar oportunidades huérfanas
    const orphans = await prisma.opportunity.findMany({
      where: { clientId: null },
      select: { id: true },
    });
    const orphanIds = orphans.map((o) => o.id);

    if (orphanIds.length === 0) {
      return NextResponse.json({
        success: true,
        activitiesDeleted: 0,
        opportunitiesDeleted: 0,
        message: "No hay oportunidades huérfanas para limpiar.",
      });
    }

    // Eliminar actividades asociadas (Prisma onDelete: Cascade ya las borraría al
    // borrar la oportunidad, pero lo hacemos explícito para devolver el count).
    const deletedActivities = await prisma.activity.deleteMany({
      where: { opportunityId: { in: orphanIds } },
    });

    const deletedOpportunities = await prisma.opportunity.deleteMany({
      where: { clientId: null },
    });

    return NextResponse.json({
      success: true,
      activitiesDeleted: deletedActivities.count,
      opportunitiesDeleted: deletedOpportunities.count,
    });
  } catch (error: any) {
    console.error("Error en wipe-orphan-opportunities:", error);
    return NextResponse.json(
      { error: "Error interno del servidor", details: error.message },
      { status: 500 }
    );
  }
}
