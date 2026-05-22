import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

/**
 * GET /api/admin/auto-assign-orphan-clients
 * Devuelve diagnóstico: lista de clientes "Sin asignar" y de Vendedores que tienen
 * carteras propias (candidatos para asignar). No modifica nada.
 *
 * POST /api/admin/auto-assign-orphan-clients
 * Asigna automáticamente los clientes "Sin asignar":
 *  - Si solo existe UN Vendedor con carteras propias → asigna todos los huérfanos
 *    a su primera cartera (priorizando coincidencia de región).
 *  - Body opcional `{ portfolioName: "..." }` para forzar una cartera específica
 *    sobre TODOS los huérfanos.
 *  - Body opcional `{ clientId, portfolioName }` para asignar un cliente puntual.
 *
 * Requiere header `x-user-role: Administrador` o `Jefatura`.
 */

function isAuthorized(request: Request): boolean {
  const role = request.headers.get("x-user-role");
  return role === "Administrador" || role === "Jefatura";
}

export async function GET(request: Request) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  }
  try {
    const orphans = await prisma.client.findMany({
      where: { portfolio: "Sin asignar" },
      select: { id: true, name: true, rut: true, region: true, createdAt: true },
    });
    const sellersWithPortfolios = await prisma.user.findMany({
      where: { role: "Vendedor" },
      select: { id: true, name: true, email: true },
    });
    const portfolios = await prisma.portfolio.findMany({
      where: { ownerId: { not: null } },
      select: { id: true, name: true, region: true, ownerId: true },
    });
    const sellersById = new Map(sellersWithPortfolios.map((s) => [s.id, s]));
    const candidates = portfolios
      .filter((p) => p.ownerId && sellersById.has(p.ownerId))
      .map((p) => ({ ...p, owner: sellersById.get(p.ownerId!) }));

    return NextResponse.json({
      orphans,
      candidates,
    });
  } catch (error: any) {
    console.error("Error en auto-assign-orphan-clients GET:", error);
    return NextResponse.json({ error: "Error interno", details: error.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  }
  try {
    const body = await request.json().catch(() => ({} as any));
    const forcedPortfolio: string | undefined = body?.portfolioName;
    const specificClientId: string | undefined = body?.clientId;

    const orphans = await prisma.client.findMany({
      where: specificClientId
        ? { id: specificClientId }
        : { portfolio: "Sin asignar" },
    });

    if (orphans.length === 0) {
      return NextResponse.json({ success: true, updated: 0, message: "No hay clientes huérfanos." });
    }

    // Caso 1: portfolio forzado por el llamador
    if (forcedPortfolio) {
      const exists = await prisma.portfolio.findUnique({ where: { name: forcedPortfolio } });
      if (!exists) {
        return NextResponse.json({ error: `La cartera "${forcedPortfolio}" no existe` }, { status: 400 });
      }
      const res = await prisma.client.updateMany({
        where: { id: { in: orphans.map((o) => o.id) } },
        data: { portfolio: forcedPortfolio },
      });
      return NextResponse.json({ success: true, updated: res.count, portfolio: forcedPortfolio });
    }

    // Caso 2: heurística — vendedores con carteras propias
    const sellers = await prisma.user.findMany({
      where: { role: "Vendedor" },
      select: { id: true },
    });
    const sellerIds = sellers.map((s) => s.id);
    const sellerPortfolios = await prisma.portfolio.findMany({
      where: { ownerId: { in: sellerIds } },
      orderBy: { createdAt: "asc" },
    });
    const sellersWithPortfolios = new Set(sellerPortfolios.map((p) => p.ownerId));

    if (sellersWithPortfolios.size === 0) {
      return NextResponse.json(
        { error: "Ningún Vendedor tiene carteras propias. Asigna manualmente con `portfolioName`." },
        { status: 400 }
      );
    }
    if (sellersWithPortfolios.size > 1) {
      return NextResponse.json(
        {
          error: "Hay más de un Vendedor con carteras propias. Re-llama con `portfolioName` para forzar una.",
          candidates: sellerPortfolios.map((p) => ({ name: p.name, region: p.region, ownerId: p.ownerId })),
        },
        { status: 409 }
      );
    }

    // Único vendedor con carteras
    const ownerId = [...sellersWithPortfolios][0]!;
    const ownersPortfolios = sellerPortfolios.filter((p) => p.ownerId === ownerId);

    let updated = 0;
    const assignments: { clientId: string; clientName: string; portfolio: string }[] = [];
    for (const c of orphans) {
      const match = ownersPortfolios.find((p) => c.region && p.region === c.region) ?? ownersPortfolios[0];
      if (!match) continue;
      await prisma.client.update({
        where: { id: c.id },
        data: { portfolio: match.name },
      });
      assignments.push({ clientId: c.id, clientName: c.name, portfolio: match.name });
      updated++;
    }

    return NextResponse.json({ success: true, updated, assignments });
  } catch (error: any) {
    console.error("Error en auto-assign-orphan-clients POST:", error);
    return NextResponse.json({ error: "Error interno", details: error.message }, { status: 500 });
  }
}
