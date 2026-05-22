import { NextRequest, NextResponse } from "next/server";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const tipo        = searchParams.get("tipo")        ?? "";
  const marca       = searchParams.get("marca")       ?? "";
  const modelo      = searchParams.get("modelo")      ?? "";
  const version     = searchParams.get("version")     ?? "";
  const transmision = searchParams.get("transmision") ?? undefined;
  const traccion    = searchParams.get("traccion")    ?? undefined;

  try {
    const rows = await prisma.vehicle.findMany({
      where: {
        tipo,
        marca,
        modelo,
        version,
        ...(transmision !== undefined ? { transmision } : {}),
        ...(traccion    !== undefined ? { traccion }    : {}),
      },
      distinct: ["anio"],
      select: { anio: true },
      orderBy: { anio: "desc" },
    });
    return NextResponse.json(rows.map((r) => r.anio));
  } catch {
    return NextResponse.json([]);
  }
}
