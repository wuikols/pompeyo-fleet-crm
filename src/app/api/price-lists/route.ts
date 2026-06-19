import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import * as XLSX from "xlsx";

function normalizeString(s: string): string {
  return String(s).toUpperCase().replace(/ /g, '').trim();
}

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

function cleanMoney(val: any): number {
  if (!val) return 0;
  let str = String(val).replace(/\$/g, '').replace(/\./g, '').replace(/ /g, '').trim();
  if (str === '' || str.startsWith('ISO') || str === '#N/D' || str === '-' || str === 'N/A') return 0;
  const num = parseFloat(str);
  return isNaN(num) ? 0 : num;
}

// ── Parsear archivo de precios (Opel/Peugeot/Citroën/Leapmotor) ─────────────
function parsePriceFile(
  wb: XLSX.WorkBook,
  marca: string,
  fileName: string
): any[] {
  const results: any[] = [];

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
      if (!row || row.length < 25) continue;

      const precioSinIva = row[7];
      const precioConIva = row[6];
      const version = row[2];
      const codigoRef = row[0];

      if (
        typeof precioSinIva !== "number" || precioSinIva < 100000 ||
        typeof precioConIva !== "number" || precioConIva < 100000 ||
        typeof version !== "string" || version.trim() === "" ||
        version.toUpperCase() === version.toLowerCase()
      ) continue;

      const versionLower = version.toLowerCase();
      if (
        versionLower.includes("precio lista") ||
        versionLower.includes("vehículo") ||
        versionLower.includes("modelo") ||
        versionLower === "sin iva"
      ) continue;

      let indices = {
          tmp_red: 10, tmp_stellantis: 11,
          cc_red: 15, cc_stellantis: 16, cc_fi: 17,
          ci_red: 21, ci_stellantis: 22, ci_fi: 23
      };

      if (isComercial) {
          indices = {
              tmp_red: 11, tmp_stellantis: 12,
              cc_red: 18, cc_stellantis: 19, cc_fi: 20,
              ci_red: 26, ci_stellantis: 27, ci_fi: 28
          };
      }

      const factor = isComercial ? 1.0 : 1.19;

      const mediosPago = {
          contado: {
              aporte_stellantis_neto: cleanMoney(row[indices.tmp_stellantis]) / factor,
              aporte_red_neto: cleanMoney(row[indices.tmp_red]) / factor,
              aporte_fi_neto: 0
          },
          credito_convencional: {
              aporte_stellantis_neto: cleanMoney(row[indices.cc_stellantis]) / factor,
              aporte_red_neto: cleanMoney(row[indices.cc_red]) / factor,
              aporte_fi_neto: cleanMoney(row[indices.cc_fi]) / factor
          },
          compra_inteligente: {
              aporte_stellantis_neto: cleanMoney(row[indices.ci_stellantis]) / factor,
              aporte_red_neto: cleanMoney(row[indices.ci_red]) / factor,
              aporte_fi_neto: cleanMoney(row[indices.ci_fi]) / factor
          }
      };

      results.push({
        marca,
        version: version.trim(),
        codigoRef: typeof codigoRef === "string" ? codigoRef.trim() : "",
        precioConIva: Math.round(precioConIva),
        precioSinIva: Math.round(precioSinIva),
        mes,
        anio,
        mediosPago,
        b2bData: null,
        fileName,
      });
    }
  }
  return results;
}

// ── Parsear archivo de descuentos B2B ────────────────────────────────────────
function parseDiscountFile(wb: XLSX.WorkBook): Record<string, any> {
  const b2bDataCache: Record<string, any> = {};

  wb.SheetNames.forEach(sheetName => {
    const data = XLSX.utils.sheet_to_json<any[]>(wb.Sheets[sheetName], { header: 1 });
    for(let i=0; i<data.length; i++){
      const row = data[i];
      if(row && (row[0] || row[2]) && i+2 < data.length) {
          const carName = String(row[0] || row[2]).trim();
          if(carName.length > 5 && carName !== 'Versión ' && !carName.includes('ACCIONES') && !carName.includes('TABLA')) {
              const rowStellantis = data[i+1] || [];
              const rowRed = data[i+2] || [];
              if(String(rowStellantis[4] || '').includes('Stellantis') && String(rowRed[4] || '').includes('RED')) {
                  const entry = {
                      stellantis: {
                          prof_t1: parseFloat(rowStellantis[5])||0,
                          prof_t2: parseFloat(rowStellantis[6])||0,
                          noprof_t1: parseFloat(rowStellantis[7])||0,
                          noprof_t2: parseFloat(rowStellantis[8])||0,
                          gc: parseFloat(rowStellantis[10])||0
                      },
                      red: {
                          prof_t1: parseFloat(rowRed[5])||0,
                          prof_t2: parseFloat(rowRed[6])||0,
                          noprof_t1: parseFloat(rowRed[7])||0,
                          noprof_t2: parseFloat(rowRed[8])||0,
                          gc: parseFloat(rowRed[10])||0
                      }
                  };
                  b2bDataCache[normalizeString(carName)] = entry;
                  // Las filas tipo "Familia Jumper" deben matchear los modelos "Jumper MCA …".
                  // Indexamos también sin el prefijo "Familia" para permitir el match por familia.
                  const famMatch = carName.trim().match(/^familia\s+(.+)$/i);
                  if (famMatch && famMatch[1]) {
                      b2bDataCache[normalizeString(famMatch[1])] = entry;
                  }
              }
          }
      }
    }
  });
  // DEBUG: mostrar claves indexadas para diagnóstico Berlingo/Tramo2
  const berlingoKeys = Object.keys(b2bDataCache).filter(k => k.includes("BERLINGO"));
  if (berlingoKeys.length > 0) {
    console.log("[B2B DEBUG Berlingo]", JSON.stringify(
      berlingoKeys.reduce((acc: any, k) => { acc[k] = b2bDataCache[k]; return acc; }, {}), null, 2
    ));
  } else {
    console.log("[B2B DEBUG Berlingo] No se encontró clave BERLINGO en el cache.");
  }
  return b2bDataCache;
}

// ── POST: upload Excel ────────────────────────────────────────────────────────
export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const files = formData.getAll("files") as File[];
    if (!files.length) return NextResponse.json({ error: "No se recibieron archivos" }, { status: 400 });

    let allPrices: any[] = [];
    let b2bDataCache: Record<string, any> = {};

    for (const file of files) {
      const buffer = Buffer.from(await file.arrayBuffer());
      const wb = XLSX.read(buffer, { type: "buffer" });
      const marca = detectMarca(file.name);
      if (marca === "_DESCUENTOS") {
        b2bDataCache = parseDiscountFile(wb);
      }
    }

    for (const file of files) {
      const buffer = Buffer.from(await file.arrayBuffer());
      const wb = XLSX.read(buffer, { type: "buffer" });
      const marca = detectMarca(file.name);
      if (marca === "_DESCUENTOS") continue;
      const prices = parsePriceFile(wb, marca, file.name);
      allPrices = allPrices.concat(prices);
    }

    // Aplicar B2B a todo si subieron ambos
    if (Object.keys(b2bDataCache).length > 0) {
      if (allPrices.length > 0) {
        allPrices = allPrices.map(p => {
          const normName = normalizeString(p.version);
          const normCode = p.codigoRef ? normalizeString(p.codigoRef) : "";
          let b2b = b2bDataCache[normName] || (normCode ? b2bDataCache[normCode] : null);
          if (!b2b) {
            // Elegir la clave más larga (más específica) que coincida, para que
            // "C3 AIRCROSS" gane sobre "C3" y no se crucen descuentos de familias.
            let bestK = "";
            for (const [k, v] of Object.entries(b2bDataCache)) {
              if (
                normName.includes(k) || k.includes(normName) ||
                (normCode && (normCode.includes(k) || k.includes(normCode)))
              ) {
                if (k.length > bestK.length) { bestK = k; b2b = v; }
              }
            }
          }
          return { ...p, b2bData: b2b || null };
        });
      } else {
        // Solo actualizar B2B
        let updatedCount = 0;
        const allVehicles = await prisma.vehiclePriceList.findMany();
        for (const veh of allVehicles) {
           const normName = normalizeString(veh.version);
           let b2b = b2bDataCache[normName];
           if (!b2b) {
             // Clave más larga (más específica) que coincida.
             let bestK = "";
             for (const [k, v] of Object.entries(b2bDataCache)) {
               if ((normName.includes(k) || k.includes(normName)) && k.length > bestK.length) {
                 bestK = k; b2b = v;
               }
             }
           }
           if (b2b) {
             await prisma.vehiclePriceList.update({
                 where: { id: veh.id },
                 data: { b2bData: b2b }
             });
             updatedCount++;
           }
        }
        return NextResponse.json({ message: `Descuentos aplicados a ${updatedCount} vehículos existentes.` });
      }
    }

    if (allPrices.length === 0) {
      return NextResponse.json({ error: "No se encontraron precios en los archivos. Verifica el formato." }, { status: 400 });
    }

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

    let saved = 0;
    for (const p of allPrices) {
      await prisma.vehiclePriceList.upsert({
        where: { marca_version_mes_anio: { marca: p.marca, version: p.version, mes: p.mes, anio: p.anio } },
        create: p,
        update: {
          precioConIva: p.precioConIva,
          precioSinIva: p.precioSinIva,
          mediosPago: p.mediosPago,
          b2bData: p.b2bData,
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
