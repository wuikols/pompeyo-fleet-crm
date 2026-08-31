import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import * as XLSX from "xlsx";
import { requirePermission } from "@/lib/server-auth";
import { getAccessibleUserIds } from "@/lib/permissions";

// GET /api/clients/export?sellerId=xxx  (admin: filtra por vendedor; sin param: todos)
export async function GET(request: NextRequest) {
  try {
    const authResult = await requirePermission(request, "clientes", "export");
    if ("error" in authResult) return authResult.error;
    const authUser = authResult.user;
    const { ownOnly, teamOnly } = authResult.permissions;

    const { searchParams } = new URL(request.url);
    let sellerId = searchParams.get("sellerId");

    const accessibleIds = await getAccessibleUserIds(authUser.id, ownOnly, teamOnly);

    if (accessibleIds !== null) {
      if (sellerId && !accessibleIds.includes(sellerId)) {
        return NextResponse.json(
          { error: "No dispones de permisos para exportar la cartera de este vendedor" },
          { status: 403 }
        );
      }
      if (!sellerId && ownOnly) {
        sellerId = authUser.id;
      }
    }

    let portfolioNames: string[] | null = null;
    if (sellerId) {
      const portfolios = await prisma.portfolio.findMany({
        where: { ownerId: sellerId },
        select: { name: true },
      });
      portfolioNames = portfolios.map((p) => p.name);
    } else if (accessibleIds !== null) {
      const portfolios = await prisma.portfolio.findMany({
        where: { ownerId: { in: accessibleIds } },
        select: { name: true },
      });
      portfolioNames = portfolios.map((p) => p.name);
    }

    const clients = await prisma.client.findMany({
      where: portfolioNames !== null
        ? { portfolio: { in: portfolioNames } }
        : undefined,
      include: {
        creator: { select: { name: true, email: true } },
        contacts: { where: { isPrimary: true }, take: 1 },
        activities: { orderBy: { date: "desc" }, take: 1, select: { date: true } },
      },
      orderBy: { name: "asc" },
    });

    // Mapear dueños de carteras en memoria para resolución dinámica
    const allPortfolios = await prisma.portfolio.findMany({
      select: { name: true, ownerId: true },
    });
    const portfolioToOwnerMap = new Map(
      allPortfolios.map((p) => [p.name, p.ownerId])
    );

    const allUsers = await prisma.user.findMany({
      select: { id: true, name: true, email: true },
    });
    const userMap = new Map(allUsers.map((u) => [u.id, u]));

    const rows = clients.map((c) => {
      const currentOwnerId = portfolioToOwnerMap.get(c.portfolio) || null;
      const currentOwner = currentOwnerId ? userMap.get(currentOwnerId) : null;

      return {
        "Razón Social":         c.name,
        "RUT":                  c.rut || "",
        "Estado":               c.status,
        "Industria":            c.industry,
        "Tamaño":               c.size,
        "Tramo Flota":          c.fleetSize,
        "Vehículos":            c.vehicles,
        "Región":               c.region,
        "Provincia":            c.provincia,
        "Comuna":               c.comuna,
        "Dirección":            c.address || "",
        "Cartera Asignada":     c.portfolio,
        "Vendedor":             currentOwner?.name || c.creator?.name || "",
        "Email Vendedor":       currentOwner?.email || c.creator?.email || "",
        "Contacto Principal":   c.contacts[0]?.name || "",
        "Email Contacto":       c.contacts[0]?.email || "",
        "Teléfono Contacto":    c.contacts[0]?.phone || "",
        "Último Contacto":      c.activities[0]?.date
                                  ? new Date(c.activities[0].date).toLocaleDateString("es-CL")
                                  : "Sin interacciones",
        "Fecha Ingreso":        new Date(c.createdAt).toLocaleDateString("es-CL"),
      };
    });

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(rows);

    // Ancho automático de columnas
    const colWidths = Object.keys(rows[0] || {}).map((key) => ({
      wch: Math.max(key.length, ...rows.map((r: any) => String(r[key] || "").length)) + 2,
    }));
    ws["!cols"] = colWidths;

    XLSX.utils.book_append_sheet(wb, ws, "Cartera");
    const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });

    const fileName = sellerId
      ? `Cartera_vendedor_${Date.now()}.xlsx`
      : `Cartera_completa_${Date.now()}.xlsx`;

    return new NextResponse(buf, {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${fileName}"`,
      },
    });
  } catch (e) {
    console.error("export error:", e);
    return NextResponse.json({ error: "Error al generar Excel" }, { status: 500 });
  }
}
