import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import * as XLSX from "xlsx";

// GET /api/clients/export?sellerId=xxx  (admin: filtra por vendedor; sin param: todos)
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const sellerId = searchParams.get("sellerId");

    let portfolioNames: string[] | null = null;
    if (sellerId) {
      const portfolios = await prisma.portfolio.findMany({
        where: { ownerId: sellerId },
        select: { name: true },
      });
      portfolioNames = portfolios.map((p) => p.name);
    }

    const clients = await prisma.client.findMany({
      where: portfolioNames !== null
        ? { OR: [{ portfolio: { in: portfolioNames } }, { creatorId: sellerId! }] }
        : undefined,
      include: {
        creator: { select: { name: true, email: true } },
        contacts: { where: { isPrimary: true }, take: 1 },
        activities: { orderBy: { date: "desc" }, take: 1, select: { date: true } },
      },
      orderBy: { name: "asc" },
    });

    const rows = clients.map((c) => ({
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
      "Vendedor":             c.creator?.name || "",
      "Email Vendedor":       c.creator?.email || "",
      "Contacto Principal":   c.contacts[0]?.name || "",
      "Email Contacto":       c.contacts[0]?.email || "",
      "Teléfono Contacto":    c.contacts[0]?.phone || "",
      "Último Contacto":      c.activities[0]?.date
                                ? new Date(c.activities[0].date).toLocaleDateString("es-CL")
                                : "Sin interacciones",
      "Fecha Ingreso":        new Date(c.createdAt).toLocaleDateString("es-CL"),
    }));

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
