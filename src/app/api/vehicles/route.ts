import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const brandParam = searchParams.get("brand");

    if (brandParam) {
      const vehicles = await prisma.vehiclePriceList.findMany({
        where: { marca: brandParam },
        select: { marca: true, version: true },
        distinct: ['version']
      });
      const data = vehicles.map(v => ({
        brand: v.marca,
        model: v.version
      }));
      return NextResponse.json(data);
    }

    const vehicles = await prisma.vehiclePriceList.findMany({
      select: { marca: true, version: true },
      distinct: ['marca']
    });

    const data = vehicles.map(v => ({
      brand: v.marca,
      model: v.version
    }));

    return NextResponse.json(data);
  } catch (error) {
    console.error("GET /api/vehicles error:", error);
    return NextResponse.json({ error: "Error fetch vehicles" }, { status: 500 });
  }
}
