import { NextRequest, NextResponse } from "next/server";
import { resolvePriceEntry } from "@/lib/priceLookup";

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
    const entry = await resolvePriceEntry({ marca, version });
    return NextResponse.json(entry);
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
