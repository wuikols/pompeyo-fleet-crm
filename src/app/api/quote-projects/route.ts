import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

/**
 * GET /api/quote-projects
 * Filtros opcionales (todos por query string):
 *   - clientId   : solo cotizaciones de un cliente
 *   - status     : "borrador" | "enviada" | "aprobada" | ...
 *   - folio      : búsqueda por folio exacto
 *   - ownerId    : solo cotizaciones de clientes en carteras del usuario (para gating)
 */
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const clientId = searchParams.get("clientId");
    const status = searchParams.get("status");
    const folio = searchParams.get("folio");
    const ownerId = searchParams.get("ownerId");

    let where: any = {};
    if (clientId) where.clientId = clientId;
    if (status) where.status = status;
    if (folio) where.folio = folio;

    if (ownerId) {
      const portfolios = await prisma.portfolio.findMany({
        where: { ownerId },
        select: { name: true },
      });
      const portfolioNames = portfolios.map((p) => p.name);
      if (portfolioNames.length === 0) {
        return NextResponse.json([]);
      }
      where = { ...where, client: { portfolio: { in: portfolioNames } } };
    }

    const projects = await prisma.quoteProject.findMany({
      where,
      include: {
        client: { select: { id: true, name: true, rut: true, portfolio: true } },
        _count: { select: { minutas: true } },
        minutas: { select: { id: true, status: true, createdAt: true } },
      },
      orderBy: { dateISO: 'desc' },
    });

    return NextResponse.json(projects);
  } catch (error) {
    console.error("Error fetching quote projects:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { clientId, name, amount, vehicleCount, date, projectData } = body;

    // Generar Folio: BORRADOR-timestamp o COT-YYYYMMDD-XXX
    const count = await prisma.quoteProject.count();
    const today = new Date();
    const dateStr = today.toISOString().split('T')[0].replace(/-/g, ''); // "YYYYMMDD"
    const folio = body.status === "borrador" || !body.status 
      ? `BORRADOR-${Date.now()}` 
      : `COT-${dateStr}${String(count + 1).padStart(3, '0')}`;

    const project = await prisma.quoteProject.create({
      data: {
        folio,
        name,
        amount,
        vehicleCount,
        date,
        projectData: JSON.stringify(projectData),
        clientId,
        status: body.status || "borrador",
        statusLabel: body.statusLabel || "Borrador",
      },
    });

    return NextResponse.json(project);
  } catch (error) {
    console.error("Error creating quote project:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
