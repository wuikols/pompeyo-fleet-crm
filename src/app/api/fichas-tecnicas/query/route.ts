import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// Normaliza para comparar: colapsa espacios múltiples a uno solo, quita espacios
// en los extremos y compara sin distinguir mayúsculas/minúsculas. Antes la
// coincidencia era por texto EXACTO, así que un solo espacio de más/menos entre
// la lista de precios y la ficha técnica subida (típico entre Excel de distintos
// meses) hacía que la ficha "desapareciera" del PDF sin haberse borrado nunca.
function normalizeForMatch(s: string): string {
  return String(s || "").trim().replace(/\s+/g, " ").toLowerCase();
}

export async function POST(req: Request) {
  try {
    const { vehicles } = await req.json(); // Array of { brand, model }

    if (!Array.isArray(vehicles) || vehicles.length === 0) {
      return NextResponse.json([]);
    }

    // Trae todas las fichas y compara normalizado en memoria (tabla chica — no
    // amerita filtro SQL, y así tampoco se pierde nada por diferencias de
    // mayúsculas/acentos en el nombre de la marca).
    const allSheets = await prisma.technicalSheet.findMany();
    const wanted = new Set(vehicles.map((v: any) => `${normalizeForMatch(v.brand)}|${normalizeForMatch(v.model)}`));
    const sheets = allSheets.filter((s) =>
      wanted.has(`${normalizeForMatch(s.brand)}|${normalizeForMatch(s.model)}`)
    );

    // Deduplicate the matched sheets based on their originalName or fileData length.
    // If multiple vehicles match sheets with the same underlying file, we only append it once.
    const uniqueSheetsMap = new Map();
    for (const sheet of sheets) {
      if (!uniqueSheetsMap.has(sheet.originalName)) {
        uniqueSheetsMap.set(sheet.originalName, sheet);
      }
    }
    const deduplicatedSheets = Array.from(uniqueSheetsMap.values());

    const processedSheets = deduplicatedSheets.map(sheet => {
      let base64Data = "";
      if (sheet.fileData) {
        const text = Buffer.from(sheet.fileData).toString("utf8");
        if (text.startsWith("data:")) {
          base64Data = text.split(",")[1];
        } else {
          base64Data = Buffer.from(sheet.fileData).toString("base64");
        }
      }
      return { ...sheet, fileData: base64Data };
    });

    return NextResponse.json(processedSheets);
  } catch (e: any) {
    console.error("POST /api/fichas-tecnicas/query error:", e);
    return NextResponse.json({ error: "Error al consultar fichas técnicas" }, { status: 500 });
  }
}
