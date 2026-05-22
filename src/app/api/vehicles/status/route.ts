import { NextResponse } from "next/server";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

export async function GET() {
  try {
    const [vehicleCount, equipCount, newest] = await Promise.all([
      prisma.vehicle.count(),
      prisma.vehicleEquipment.count(),
      prisma.vehicle.findFirst({ orderBy: { createdAt: "desc" }, select: { createdAt: true } }),
    ]);

    return NextResponse.json({
      vehicleCount,
      equipCount,
      lastUpdated: newest?.createdAt ?? null,
    });
  } catch {
    return NextResponse.json({ vehicleCount: 0, equipCount: 0, lastUpdated: null });
  }
}
