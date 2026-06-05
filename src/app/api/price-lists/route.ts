import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import * as XLSX from "xlsx";

// ── Detectar marca desde nombre de archivo ──────────────────────────────────
function detectMarca(fileName: string): string {
  const name = fileName.toLowerCase();
  if (name.includes("descuento") || name.includes("descuentos") || name.includes("b2b")) return "_DESCUENTOS";
  if (name.includes("opel")) return "Opel";
  if (name.includes("peugeot")) return "Peugeot";
  if (name.includes("citro")) return "Citroën";
  if (name.includes("leapmotor")) return "Leapmotor";
  if (name.includes("fiat")) return "Fiat";
  if (name.includes("jeep")) return "Jeep";
  if (name.includes("ram")) return "RAM";
  return "Otra";
}

// ── Parsear mes/año desde el archivo ("Nº 05 - 2026") ──────────────────────
function parseMesAnio(rows: any[][]): { mes: number; anio: number } {
  for (const row of rows.slice(0, 10)) {
    for (const cell of row) {
      if (typeof cell === "string") {
        const m = cell.match(/N[ºo°]\s*(\d{1,2})\s*[-–]\s*(\d{4})/i);
        if (m) return { mes: parseInt(m[1]), anio: parseInt(m[2]) };
        const m2 = cell.match(/(\d{4})/);
        if (m2 && parseInt(m2[1]) >= 2020) return { mes: new Date().getMonth() + 1, anio: parseInt(m2[1]) };
      }
    }
  }
  return { mes: new Date().getMonth() + 1, anio: new Date().getFullYear() };
}

// ── Parsear archivo de precios (Opel/Peugeot/Citroën/Leapmotor) ─────────────
function parsePriceFile(
  wb: XLSX.WorkBook,
  marca: string,
  fileName: string
): Array<{
  marca: string;
  version: string;
  codigoRef: string;
  precioConIva: number;
  precioSinIva: number;
  mes: number;
  anio: number;
  tramo1Pct: number;
  tramo2Pct: number;
  gcPct: number;
  bonoStellantis: number;
  bonoRed: number;
  bonoFi: number;
  fileName: string;
}> {
  const results: any[] = [];

  // Hojas relevantes (excluir MESES, TASA, BONO, etc.)
  const relevantSheets = wb.SheetNames.filter((s) => {
    const sl = s.toUpperCase();
    return !sl.includes("MESES") && !sl.includes("TASA") && !sl.includes("BONO") && !sl.includes("ZONA");
  });

  for (const sheetName of relevantSheets) {
    const ws = wb.Sheets[sheetName];
    const rows: any[][] = XLSX.utils.sheet_to_json(ws, { header: 1, defval: "" });
    const { mes, anio } = parseMesAnio(rows);
    const sheetUpper = sheetName.toUpperCase();
    const isComercial = sheetUpper.includes("COMERCIAL");

    for (const row of rows) {
      const precioSinIva = row[7];
      const precioConIva = row[6];
      const version = row[2];
      const codigoRef = row[0];

      // Solo filas con precios numéricos reales y versión de texto (filtro para descartar porcentajes de descuento de B2B u otros datos incorrectos)
      if (
        typeof precioSinIva !== "number" || precioSinIva < 100000 ||
        typeof precioConIva !== "number" || precioConIva < 100000 ||
        typeof version !== "string" || version.trim() === "" ||
        version.toUpperCase() === version.toLowerCase() // skip rows with all-caps section headers
      ) continue;

      // Saltar cabeceras y separadores
      const versionLower = version.toLowerCase();
      if (
        versionLower.includes("precio lista") ||
        versionLower.includes("vehículo") ||
        versionLower.includes("modelo") ||
        versionLower === "sin iva"
      ) continue;

      let bonoRed = 0;
      let bonoStellantis = 0;
      let bonoFi = 0;

      if (isComercial) {
        bonoRed = typeof row[11] === "number" ? Math.round(row[11]) : 0;
        bonoStellantis = typeof row[12] === "number" ? Math.round(row[12]) : 0;
        bonoFi = typeof row[20] === "number" ? Math.round(row[20]) : 0;
      } else {
        bonoRed = typeof row[10] === "number" ? Math.round(row[10]) : 0;
        bonoStellantis = typeof row[11] === "number" ? Math.round(row[11]) : 0;
        bonoFi = typeof row[17] === "number" ? Math.round(row[17]) : 0;
      }

      results.push({
        marca,
        version: version.trim(),
        codigoRef: typeof codigoRef === "string" ? codigoRef.trim() : "",
        precioConIva: Math.round(precioConIva),
        precioSinIva: Math.round(precioSinIva),
        mes,
        anio,
        tramo1Pct: 0,
        tramo2Pct: 0,
        gcPct: 0,
        bonoStellantis,
        bonoRed,
        bonoFi,
        fileName,
      });
    }
  }
  return results;
}

// ── Parsear archivo de descuentos B2B ────────────────────────────────────────
function parseDiscountFile(
  wb: XLSX.WorkBook
): Map<string, { tramo1Pct: number; tramo2Pct: number; gcPct: number }> {
  const map = new Map<string, { tramo1Pct: number; tramo2Pct: number; gcPct: number }>();

  for (const sheetName of wb.SheetNames) {
    if (sheetName.toUpperCase() === "MES") continue;
    const ws = wb.Sheets[sheetName];
    const rows: any[][] = XLSX.utils.sheet_to_json(ws, { header: 1, defval: "" });

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const version = row[2];
      const tipo = row[4];

      if (typeof version !== "string" || version.trim() === "") continue;
      if (typeof tipo !== "string" || tipo.trim().toLowerCase() !== "total") continue;

      const tramo1 = typeof row[5] === "number" ? row[5] : 0;
      const tramo2 = typeof row[6] === "number" ? row[6] : 0;
      const gc = typeof row[10] === "number" ? row[10] : 0;

      const key = version.trim().toLowerCase();
      map.set(key, { tramo1Pct: tramo1, tramo2Pct: tramo2, gcPct: gc });
    }
  }
  return map;
}

// ── Aplicar descuentos a los precios ─────────────────────────────────────────
function applyDiscounts(
  prices: any[],
  discounts: Map<string, { tramo1Pct: number; tramo2Pct: number; gcPct: number }>
): any[] {
  return prices.map((p) => {
    const key = p.version.toLowerCase();
    // Búsqueda exacta primero, luego parcial
    let disc = discounts.get(key);
    if (!disc) {
      for (const [k, v] of discounts.entries()) {
        if (key.includes(k) || k.includes(key)) { disc = v; break; }
      }
    }
    return disc ? { ...p, ...disc } : p;
  });
}

// ── POST: upload Excel ────────────────────────────────────────────────────────
export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const files = formData.getAll("files") as File[];
    if (!files.length) return NextResponse.json({ error: "No se recibieron archivos" }, { status: 400 });

    let allPrices: any[] = [];
    let discountMap = new Map<string, any>();

    // Primera pasada: detectar y parsear archivo de descuentos
    for (const file of files) {
      const buffer = Buffer.from(await file.arrayBuffer());
      const wb = XLSX.read(buffer, { type: "buffer" });
      const marca = detectMarca(file.name);
      if (marca === "_DESCUENTOS") {
        discountMap = parseDiscountFile(wb);
      }
    }

    // Segunda pasada: parsear archivos de precios
    for (const file of files) {
      const buffer = Buffer.from(await file.arrayBuffer());
      const wb = XLSX.read(buffer, { type: "buffer" });
      const marca = detectMarca(file.name);
      if (marca === "_DESCUENTOS") continue;
      const prices = parsePriceFile(wb, marca, file.name);
      allPrices = allPrices.concat(prices);
    }

    // Aplicar descuentos si hay archivo de descuentos
    if (discountMap.size > 0) {
      allPrices = applyDiscounts(allPrices, discountMap);
    }

    if (allPrices.length === 0) {
      return NextResponse.json({ error: "No se encontraron precios en los archivos. Verifica el formato." }, { status: 400 });
    }

    // Identificar las marcas y sus meses/años máximos que se están cargando
    const brandDates = new Map<string, { mes: number; anio: number }>();
    for (const p of allPrices) {
      const existing = brandDates.get(p.marca);
      if (!existing) {
        brandDates.set(p.marca, { mes: p.mes, anio: p.anio });
      } else {
        const isNewer = p.anio > existing.anio || (p.anio === existing.anio && p.mes > existing.mes);
        if (isNewer) {
          brandDates.set(p.marca, { mes: p.mes, anio: p.anio });
        }
      }
    }

    // Purgar registros de meses anteriores para las marcas que se están importando
    for (const [marca, date] of brandDates.entries()) {
      await prisma.vehiclePriceList.deleteMany({
        where: {
          marca,
          OR: [
            { anio: { lt: date.anio } },
            { anio: date.anio, mes: { lt: date.mes } }
          ]
        }
      });
    }

    // Upsert en BD (ignorar duplicados por marca+version+mes+anio)
    let saved = 0;
    for (const p of allPrices) {
      await prisma.vehiclePriceList.upsert({
        where: { marca_version_mes_anio: { marca: p.marca, version: p.version, mes: p.mes, anio: p.anio } },
        create: p,
        update: {
          precioConIva: p.precioConIva,
          precioSinIva: p.precioSinIva,
          tramo1Pct: p.tramo1Pct,
          tramo2Pct: p.tramo2Pct,
          gcPct: p.gcPct,
          bonoStellantis: p.bonoStellantis,
          bonoRed: p.bonoRed,
          bonoFi: p.bonoFi,
          fileName: p.fileName,
        },
      });
      saved++;
    }

    return NextResponse.json({ saved, total: allPrices.length });
  } catch (error: any) {
    console.error("Error en /api/price-lists POST:", error);
    return NextResponse.json({ error: error.message || "Error al procesar archivos" }, { status: 500 });
  }
}

// ── GET: listar / buscar precios ──────────────────────────────────────────────
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const marca = searchParams.get("marca");
  const q = searchParams.get("q");

  try {
    const where: any = {};
    if (marca) where.marca = marca;
    if (q) where.version = { contains: q, mode: "insensitive" };

    const entries = await prisma.vehiclePriceList.findMany({
      where,
      orderBy: [{ marca: "asc" }, { version: "asc" }],
      take: 200,
    });

    // También devolver marcas disponibles para el filtro
    const marcas = await prisma.vehiclePriceList.findMany({
      select: { marca: true },
      distinct: ["marca"],
      orderBy: { marca: "asc" },
    });

    return NextResponse.json({ entries, marcas: marcas.map((m) => m.marca) });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// ── DELETE: limpiar precios por marca o todos ─────────────────────────────────
export async function DELETE(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const marca = searchParams.get("marca");
  try {
    const where = marca ? { marca } : {};
    const { count } = await prisma.vehiclePriceList.deleteMany({ where });
    return NextResponse.json({ deleted: count });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
