import { NextRequest, NextResponse } from "next/server";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

export async function GET(request: NextRequest) {
  const tipo = request.nextUrl.searchParams.get("tipo") ?? "";
  try {
    const rows = await prisma.vehicle.findMany({
      where: { tipo },
      distinct: ["marca"],
      select: { marca: true },
      orderBy: { marca: "asc" },
    });
    return NextResponse.json(rows.map((r) => r.marca));
  } catch {
    return NextResponse.json([]);
  }
}
