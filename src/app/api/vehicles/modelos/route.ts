import { NextRequest, NextResponse } from "next/server";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const tipo  = searchParams.get("tipo")  ?? "";
  const marca = searchParams.get("marca") ?? "";
  try {
    const rows = await prisma.vehicle.findMany({
      where: { tipo, marca },
      distinct: ["modelo"],
      select: { modelo: true },
      orderBy: { modelo: "asc" },
    });
    return NextResponse.json(rows.map((r) => r.modelo));
  } catch {
    return NextResponse.json([]);
  }
}
