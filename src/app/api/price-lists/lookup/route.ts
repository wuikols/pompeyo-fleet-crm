import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

/**
 * GET /api/price-lists/lookup?version=...&marca=...
 * Busca el precio más reciente que coincida con la versión del vehículo.
 * Devuelve { precioSinIva, precioConIva, tramo1Pct, tramo2Pct, gcPct } o null.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const version = searchParams.get("version")?.trim();
  const marca = searchParams.get("marca")?.trim();

  if (!version) return NextResponse.json(null);

  try {
    // 1. Búsqueda exacta
    const exact = await prisma.vehiclePriceList.findFirst({
      where: {
        version: { equals: version, mode: "insensitive" },
        ...(marca ? { marca: { equals: marca, mode: "insensitive" } } : {}),
      },
      orderBy: [{ anio: "desc" }, { mes: "desc" }],
    });
    if (exact) return NextResponse.json(exact);

    // 2. Búsqueda parcial (contains)
    const partial = await prisma.vehiclePriceList.findFirst({
      where: {
        version: { contains: version, mode: "insensitive" },
        ...(marca ? { marca: { equals: marca, mode: "insensitive" } } : {}),
      },
      orderBy: [{ anio: "desc" }, { mes: "desc" }],
    });
    if (partial) return NextResponse.json(partial);

    // 3. Búsqueda inversa (la versión del SII podría ser más larga que la del price list)
    // Tokenizar y buscar por palabras clave relevantes
    const tokens = version
      .split(/\s+/)
      .filter((t) => t.length > 3)
      .slice(0, 4);

    for (const token of tokens) {
      const tokenMatch = await prisma.vehiclePriceList.findFirst({
        where: {
          version: { contains: token, mode: "insensitive" },
          ...(marca ? { marca: { equals: marca, mode: "insensitive" } } : {}),
        },
        orderBy: [{ anio: "desc" }, { mes: "desc" }],
      });
      if (tokenMatch) return NextResponse.json(tokenMatch);
    }

    return NextResponse.json(null);
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
