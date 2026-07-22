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
