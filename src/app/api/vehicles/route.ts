import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const brandParam = searchParams.get("brand");

    if (brandParam) {
      const vehicles = await prisma.vehicle.findMany({
        where: { marca: brandParam },
        select: { marca: true, modelo: true }
      });
      const data = vehicles.map(v => ({
        brand: v.marca,
        model: v.modelo
      }));
      return NextResponse.json(data);
    }

    const vehicles = await prisma.vehicle.findMany({
      select: { marca: true, modelo: true }
    });

    const data = vehicles.map(v => ({
      brand: v.marca,
      model: v.modelo
    }));

    return NextResponse.json(data);
  } catch (error) {
    console.error("GET /api/vehicles error:", error);
    return NextResponse.json({ error: "Error fetch vehicles" }, { status: 500 });
  }
}
