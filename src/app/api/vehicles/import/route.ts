import { NextRequest, NextResponse } from "next/server";
import { PrismaClient } from "@prisma/client";
import * as XLSX from "xlsx";

const prisma = new PrismaClient();

// 5-minute timeout — 81K rows take a few seconds but leave margin
export const maxDuration = 300;

// Column indexes in LIV2026 sheet (row 12 = headers, 0-based)
const COL = {
  CODIGO_SII:  0,  // A
  ANIO:        1,  // B
  TIPO:        2,  // C
  MARCA:       3,  // D
  MODELO:      4,  // E
  VERSION:     5,  // F
  PUERTAS:     6,  // G
  CILINDRADA:  7,  // H — Cilindrada (CC)
  POTENCIA:    8,  // I — Potencia (HP)
  COMBUSTIBLE: 9,  // J
  TRANSMISION: 10, // K
  MARCHAS:     11, // L
  TRACCION:    12, // M
  PAIS:        13, // N
  EQUIPAMIENTO:14, // O
} as const;

function str(val: unknown): string {
  return val != null ? String(val).trim() : "";
}
function num(val: unknown): number | null {
  const n = Number(val);
  return isNaN(n) || val == null || val === "" ? null : n;
}

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json({ error: "No se recibió ningún archivo." }, { status: 400 });
    }
    if (!file.name.endsWith(".xlsx") && !file.name.endsWith(".xls")) {
      return NextResponse.json({ error: "El archivo debe ser .xlsx o .xls" }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const workbook = XLSX.read(buffer, { type: "buffer" });

    // ── LIV2026 sheet ────────────────────────────────────────────────────────
    const mainSheet = workbook.Sheets["LIV2026"];
    if (!mainSheet) {
      return NextResponse.json({ error: 'No se encontró la hoja "LIV2026" en el archivo.' }, { status: 400 });
    }

    // range: 11 → starts reading at Excel row 12 (0-based index 11)
    // header: 1 → returns arrays; row 12 becomes the header row (index 0)
    const allRows = XLSX.utils.sheet_to_json<unknown[]>(mainSheet, {
      header: 1,
      range: 11,
      defval: null,
    });

    // allRows[0] = header row (Código SII, Año, Tipo...), allRows[1+] = data
    const dataRows = (allRows as unknown[][]).slice(1).filter(
      (row) => row[COL.TIPO] && row[COL.MARCA] && row[COL.MODELO]
    );

    // ── Equipamiento Detallado sheet ─────────────────────────────────────────
    const equipSheet = workbook.Sheets["Equipamiento Detallado"];
    let equipData: { codigo: string; descripcion: string }[] = [];

    if (equipSheet) {
      const equipRows = XLSX.utils.sheet_to_json<unknown[]>(equipSheet, {
        header: 1,
        defval: null,
      }) as unknown[][];

      // Find first row where col[0] looks like a short code (≤10 chars) and col[1] has text
      const startIdx = equipRows.findIndex(
        (r) => r[0] && r[1] && String(r[0]).trim().length <= 10 && String(r[1]).trim().length > 2
      );

      if (startIdx !== -1) {
        const header = equipRows[startIdx];
        // If the first matching row looks like data (not "Código"/"Descripción"), include it
        const isHeaderRow =
          String(header[0]).toLowerCase().includes("cód") ||
          String(header[0]).toLowerCase().includes("cod");
        const dataStart = isHeaderRow ? startIdx + 1 : startIdx;

        equipData = equipRows
          .slice(dataStart)
          .filter((r) => r[0] && r[1])
          .map((r) => ({
            codigo: String(r[0]).trim(),
            descripcion: String(r[1]).trim(),
          }));
      }
    }

    // ── Replace all data ─────────────────────────────────────────────────────
    await prisma.vehicle.deleteMany({});
    if (equipData.length > 0) await prisma.vehicleEquipment.deleteMany({});

    // Batch insert vehicles — 500 per batch avoids SQLite statement limits
    const BATCH = 500;
    let vehicleCount = 0;

    for (let i = 0; i < dataRows.length; i += BATCH) {
      const batch = dataRows.slice(i, i + BATCH).map((row) => ({
        codigoSii:   str(row[COL.CODIGO_SII]),
        anio:        Number(row[COL.ANIO]) || 0,
        tipo:        str(row[COL.TIPO]),
        marca:       str(row[COL.MARCA]),
        modelo:      str(row[COL.MODELO]),
        version:     str(row[COL.VERSION]),
        puertas:     num(row[COL.PUERTAS]),
        cilindrada:  num(row[COL.CILINDRADA]),
        potencia:    num(row[COL.POTENCIA]),
        combustible: str(row[COL.COMBUSTIBLE]) || null,
        transmision: str(row[COL.TRANSMISION]) || null,
        marchas:     num(row[COL.MARCHAS]),
        traccion:    str(row[COL.TRACCION]) || null,
        pais:        str(row[COL.PAIS]) || null,
        equipamiento:str(row[COL.EQUIPAMIENTO]) || null,
      }));

      await prisma.vehicle.createMany({ data: batch });
      vehicleCount += batch.length;
    }

    // Batch insert equipment
    let equipCount = 0;
    if (equipData.length > 0) {
      for (let i = 0; i < equipData.length; i += BATCH) {
        await prisma.vehicleEquipment.createMany({
          data: equipData.slice(i, i + BATCH),
        });
      }
      equipCount = equipData.length;
    }

    return NextResponse.json({
      success: true,
      vehicleCount,
      equipCount,
      message: `Se importaron ${vehicleCount.toLocaleString("es-CL")} vehículos${equipCount > 0 ? ` y ${equipCount} equipamientos` : ""}.`,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("[vehicles/import]", message);
    return NextResponse.json(
      { error: `Error: ${message}` },
      { status: 500 }
    );
  }
}
