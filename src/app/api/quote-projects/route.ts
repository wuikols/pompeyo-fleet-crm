import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { generateFolio } from "@/lib/folio";

/**
 * GET /api/quote-projects
 * Filtros: clientId, stage, folio (busca en quotes.folio), ownerId
 * Devuelve project con sus quotes (preliminar + final si existe).
 */
export async function GET(request: NextRequest) {
  try {
    const { requirePermission } = await import("@/lib/server-auth");
    const authResult = await requirePermission(request, "cotizaciones", "view");
    if ("error" in authResult) return authResult.error;

    const { user: authUser, permissions: { ownOnly, teamOnly } } = authResult;

    const { searchParams } = new URL(request.url);
    const clientId = searchParams.get("clientId");
    const stage = searchParams.get("stage");
    const folio = searchParams.get("folio");
    const ownerId = searchParams.get("ownerId");

    const { getAccessibleUserIds } = await import("@/lib/permissions");
    const accessibleIds = await getAccessibleUserIds(authUser.id, ownOnly, teamOnly);

    let where: any = {};
    if (clientId) where.clientId = clientId;
    if (stage) where.stage = stage;
    if (folio) where.quotes = { some: { folio } };

    if (ownerId) {
      if (accessibleIds !== null && !accessibleIds.includes(ownerId)) {
        return NextResponse.json([]); // No tiene acceso a este usuario
      }
      const portfolios = await prisma.portfolio.findMany({
        where: { ownerId },
        select: { name: true },
      });
      const names = portfolios.map((p) => p.name);
      where = {
        ...where,
        client: {
          OR: [
            { portfolio: { in: names } },
            { ownerId: ownerId },
            { creatorId: ownerId }
          ]
        }
      };
    } else if (accessibleIds !== null) {
      const portfolios = await prisma.portfolio.findMany({
        where: { ownerId: { in: accessibleIds } },
        select: { name: true },
      });
      const names = portfolios.map((p) => p.name);
      where = {
        ...where,
        client: {
          OR: [
            { portfolio: { in: names } },
            { ownerId: { in: accessibleIds } },
            { creatorId: { in: accessibleIds } }
          ]
        }
      };
    }

    const projects = await prisma.quoteProject.findMany({
      where,
      include: {
        client: { select: { id: true, name: true, rut: true, portfolio: true, creatorId: true, ownerId: true, address: true, comuna: true, region: true, creator: { select: { id: true, name: true, email: true, phone: true } } } },
        quotes: {
          // Solo la cotización ACTIVA de cada kind — las reemplazadas por una
          // recotización quedan fuera de esta lista (siguen existiendo como historial).
          where: { active: true },
          include: { vehicles: { orderBy: { orden: "asc" } } },
          orderBy: { kind: "asc" }, // FINAL ('F'), PRELIMINAR ('P') — asc pone FINAL primero; resolvemos en cliente
        },
        _count: { select: { minutas: true } },
        minutas: { select: { id: true, status: true, createdAt: true } },
      },
      orderBy: { dateISO: "desc" },
    });

    return NextResponse.json(projects);
  } catch (error) {
    console.error("Error fetching quote projects:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

/**
 * POST /api/quote-projects
 * Crea proyecto + Quote PRELIMINAR vacía en estado borrador (con folio asignado).
 * Body: { clientId, name, date? }
 */
export async function POST(request: NextRequest) {
  try {
    const { requirePermission } = await import("@/lib/server-auth");
    const authResult = await requirePermission(request, "cotizaciones", "create");
    if ("error" in authResult) return authResult.error;

    const body = await request.json();
    const { clientId, name, date, projectedUnits, estimatedPurchaseMonth, estimatedPurchaseYear } = body;

    if (!clientId || !name) {
      return NextResponse.json({ error: "clientId y name son requeridos" }, { status: 400 });
    }

    const today = new Date();
    const dateStr =
      date ||
      today.toLocaleDateString("es-CL", { day: "2-digit", month: "short", year: "numeric" });

    let initialStage = "vigente";
    const currentYear = today.getFullYear();
    const currentMonth = today.getMonth() + 1; // 1-12

    if (
      typeof estimatedPurchaseYear === "number" &&
      typeof estimatedPurchaseMonth === "number" &&
      (estimatedPurchaseYear > currentYear || (estimatedPurchaseYear === currentYear && estimatedPurchaseMonth > currentMonth))
    ) {
      initialStage = "venta_futura";
    }

    const project = await prisma.$transaction(async (tx) => {
      const folio = await generateFolio("PRELIMINAR", undefined, tx);
      return tx.quoteProject.create({
        data: {
          name,
          date: dateStr,
          stage: initialStage,
          clientId,
          projectedUnits: typeof projectedUnits === "number" && projectedUnits > 0 ? projectedUnits : null,
          estimatedPurchaseMonth: typeof estimatedPurchaseMonth === "number" && estimatedPurchaseMonth >= 1 && estimatedPurchaseMonth <= 12 ? estimatedPurchaseMonth : null,
          estimatedPurchaseYear: typeof estimatedPurchaseYear === "number" && estimatedPurchaseYear > 2000 ? estimatedPurchaseYear : null,
          quotes: {
            create: {
              folio,
              kind: "PRELIMINAR",
              status: initialStage,
            },
          },
        },
        include: {
          quotes: { include: { vehicles: true } },
          client: { select: { id: true, name: true, rut: true, portfolio: true, creatorId: true, ownerId: true, address: true, comuna: true, region: true, creator: { select: { id: true, name: true, email: true, phone: true } } } },
        },
      });
    });

    return NextResponse.json(project);
  } catch (error) {
    console.error("Error creating quote project:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
