import { NextResponse } from "next/server";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

export async function GET() {
  try {
    const rows = await prisma.vehicle.findMany({
      distinct: ["tipo"],
      select: { tipo: true },
      orderBy: { tipo: "asc" },
    });
    return NextResponse.json(rows.map((r) => r.tipo));
  } catch {
    return NextResponse.json([]);
  }
}
