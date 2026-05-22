import { NextRequest, NextResponse } from "next/server";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

export type VersionOption = {
  version:    string;
  transmision: string | null;
  traccion:   string | null;
  label:      string; // "SDRIVE20I · Automática · 4x2 (2WD)"
};

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const tipo   = searchParams.get("tipo")   ?? "";
  const marca  = searchParams.get("marca")  ?? "";
  const modelo = searchParams.get("modelo") ?? "";

  try {
    const rows = await prisma.vehicle.findMany({
      where: { tipo, marca, modelo },
      distinct: ["version", "transmision", "traccion"],
      select: { version: true, transmision: true, traccion: true },
      orderBy: [{ version: "asc" }, { transmision: "asc" }],
    });

    const result: VersionOption[] = rows.map((r) => {
      const parts = [r.version, r.transmision, r.traccion].filter(Boolean);
      return {
        version:     r.version,
        transmision: r.transmision,
        traccion:    r.traccion,
        label:       parts.join(" · "),
      };
    });

    return NextResponse.json(result);
  } catch {
    return NextResponse.json([]);
  }
}
