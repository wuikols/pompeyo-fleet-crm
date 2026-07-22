import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(req: Request) {
  try {
    const { vehicles } = await req.json(); // Array of { brand, model }
    
    if (!Array.isArray(vehicles) || vehicles.length === 0) {
      return NextResponse.json([]);
    }

    const conditions = vehicles.map(v => ({
      brand: v.brand,
      model: v.model
    }));

    // Find all sheets that match any of the provided brand+model combinations
    const sheets = await prisma.technicalSheet.findMany({
      where: {
        OR: conditions
      }
    });

    return NextResponse.json(sheets);
  } catch (e: any) {
    console.error("POST /api/fichas-tecnicas/query error:", e);
    return NextResponse.json({ error: "Error al consultar fichas técnicas" }, { status: 500 });
  }
}
