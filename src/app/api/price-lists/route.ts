import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import * as XLSX from "xlsx";
import { validateSpreadsheetFile } from "@/lib/upload-validation";
import { recalcPendingQuotesForBrands } from "@/lib/recalcPendingQuotes";
import { requirePermission, requireAuth } from "@/lib/server-auth";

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
    // "STORE" (STORE PEUGEOT, STORE, etc.) tiene una estructura de columnas totalmente
    // distinta (tabla de tienda online) — forzarla contra el layout estándar produce
    // aportes/bonos con valores basura, y como se procesa después de PASAJEROS/COMERCIALES,
    // esos valores mal leídos PISABAN el precio correcto para vehículos duplicados
    // (ej. Landtrek: "Aporte Financiera" $500.000 real → terminaba en $6.475.000).
    return !sl.includes("MESES") && !sl.includes("TASA") && !sl.includes("BONO") && !sl.includes("ZONA") && !sl.includes("STORE");
  });

  for (const sheetName of relevantSheets) {
    const ws = wb.Sheets[sheetName];
    const rows: any[][] = XLSX.utils.sheet_to_json(ws, { header: 1, defval: "" });
    const { mes, anio } = parseMesAnio(rows);
    const sheetUpper = sheetName.toUpperCase();
    const isComercial = sheetUpper.includes("COMERCIAL");

    // Detectar dinámicamente columna "CIT" y "Margen Red" desde la fila de cabecera
    let citCol = 0;           // columna A por defecto
    let margenRedCol = -1;
    for (let ri = 0; ri < Math.min(15, rows.length); ri++) {
      const headerRow = rows[ri];
      for (let ci = 0; ci < headerRow.length; ci++) {
        const cellUpper = String(headerRow[ci]).toUpperCase().replace(/\s+/g, '');
        const cellLower = String(headerRow[ci]).toLowerCase().replace(/\s+/g, '');
        if (cellUpper === 'CIT' || cellUpper.startsWith('CIT') || cellUpper.endsWith('CIT') || cellUpper.includes('CODIGOCIT') || cellUpper.includes('CÓDIGOCIT')) {
          citCol = ci;
        }
        if (cellLower.includes('margenred') || cellLower === 'margen_red') {
          margenRedCol = ci;
        }
      }
      if (citCol > 0 || margenRedCol >= 0) break;
    }

    for (const row of rows) {
      if (!row || row.length < 25) continue;

      let precioSinIva = row[7];
      let precioConIva = row[6];
      const version = row[2];
      const codigoRef = row[citCol];

      if (
        typeof precioSinIva !== "number" || precioSinIva < 100000 ||
        typeof precioConIva !== "number" || precioConIva < 100000 ||
        typeof version !== "string" || version.trim() === "" ||
        version.toUpperCase() === version.toLowerCase()
      ) continue;

      // El IVA (19%) siempre encarece el precio, por lo que CON IVA > SIN IVA.
      // Si vienen invertidos (error de tipeo en el Excel del fabricante), se corrigen aquí.
      if (precioConIva < precioSinIva) {
        [precioConIva, precioSinIva] = [precioSinIva, precioConIva];
      }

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

      // "Margen Red" — columna detectada dinámicamente desde el header (varía por marca/sheet)
      const margenRedRaw = margenRedCol >= 0 ? row[margenRedCol] : undefined;
      let margenRed: number | null = null;
      if (typeof margenRedRaw === 'number' && margenRedRaw > 0 && margenRedRaw <= 1) {
        margenRed = margenRedRaw;
      } else if (typeof margenRedRaw === 'number' && margenRedRaw > 1 && margenRedRaw <= 100) {
        margenRed = margenRedRaw / 100;
      } else if (typeof margenRedRaw === 'string') {
        const str = margenRedRaw.replace('%', '').trim();
        const p = parseFloat(str);
        if (!isNaN(p) && p > 0) margenRed = p > 1 ? p / 100 : p;
      }
      // Fallback para Leapmotor si la columna no fue encontrada
      if (margenRed === null && marca === 'Leapmotor') {
        const vLow = typeof version === 'string' ? version.toLowerCase() : '';
        margenRed = vLow.includes('b10') ? 0.09 : 0.10;
      }

      const n = (v: any) => Math.round((cleanMoney(v) / factor) * 1000) / 1000;
      const mediosPago = {
          tipo: isComercial ? "Comercial" : "Pasajero",
          margen_red: margenRed,
          contado: {
              aporte_stellantis_neto: n(row[indices.tmp_stellantis]),
              aporte_red_neto:        n(row[indices.tmp_red]),
              aporte_fi_neto:         0
          },
          credito_convencional: {
              aporte_stellantis_neto: n(row[indices.cc_stellantis]),
              aporte_red_neto:        n(row[indices.cc_red]),
              aporte_fi_neto:         n(row[indices.cc_fi])
          },
          compra_inteligente: {
              aporte_stellantis_neto: n(row[indices.ci_stellantis]),
              aporte_red_neto:        n(row[indices.ci_red]),
              aporte_fi_neto:         n(row[indices.ci_fi])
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

// Variantes de un nombre para equiparar nomenclaturas distintas entre el archivo
// de descuentos y la lista de precios (BlueHDi↔Diesel, Puretech↔Gasolina).
function synonymKeys(name: string): string[] {
  const base = normalizeString(name);
  const keys = new Set<string>([base]);
  keys.add(base.replace(/BLUEHDI/g, "DIESEL"));
  keys.add(base.replace(/PURETECH/g, "GASOLINA"));
  return [...keys].filter(k => k.length >= 2);
}

// Indexa todas las claves útiles de un nombre de la tabla de descuentos: el nombre
// completo (col A/C), variantes de motor, y para filas "Familia X" la(s) familia(s)
// — separando "/" y "," y quitando prefijo NEW/NUEVO ("Familia Nuevo 3008" → 3008).
function addDiscountKeys(cache: Record<string, any>, name: any, entry: any) {
  const n = String(name || '').trim();
  if (n.length <= 3 || n === 'Versión' || n.includes('ACCIONES') || n.includes('TABLA')) return;
  for (const k of synonymKeys(n)) cache[k] = entry;
  const fam = n.match(/^familia\s+(.+)$/i);
  if (fam && fam[1]) {
    const parts = fam[1].split(/[\/,]/).map(s => s.trim()).filter(Boolean);
    for (const part of parts) {
      for (const k of synonymKeys(part)) cache[k] = entry;
      const m = part.match(/^(new|nuevo)\s+(.+)$/i);
      if (m && m[2]) for (const k of synonymKeys(m[2])) cache[k] = entry;
    }
  } else {
    // Fila con nombre de modelo específico en vez de "Familia X" (ej. "COMBO MCA LITE 1,5 TD")
    // Se extraen los tokens principales ignorando palabras basura comunes como MCA, para generar
    // claves más precisas (ej: "COMBO" y "COMBOLITE").
    const sinPrefijo = n.replace(/^(new|nuevo)\s+/i, '');
    const tokens = sinPrefijo
      .toUpperCase()
      .split(/\s+/)
      .filter((w: string) => w.length >= 2 && !['MCA', 'DIESEL', 'BLUEHDI', 'PURETECH', 'GASOLINA', 'MT', 'AT', 'HP', 'TD', 'CC'].includes(w));
    
    if (tokens.length > 0) {
      // 1. Primera palabra sola (ej: COMBO) como fallback base
      for (const k of synonymKeys(tokens[0])) cache[k] = entry;
      
      // 2. Primeras dos palabras (ej: COMBO LITE) para alta precisión contra otras versiones (ej: COMBO CARGO)
      if (tokens.length >= 2) {
        const t2 = tokens[0] + ' ' + tokens[1];
        for (const k of synonymKeys(t2)) cache[k] = entry;
      }
    }
  }
}

// ── Parsear archivo de descuentos B2B ────────────────────────────────────────
function parseDiscountFile(wb: XLSX.WorkBook): Record<string, any> {
  const b2bDataCache: Record<string, any> = {};

  wb.SheetNames.forEach(sheetName => {
    const data = XLSX.utils.sheet_to_json<any[]>(wb.Sheets[sheetName], { header: 1 });
    for(let i=0; i<data.length; i++){
      const row = data[i];
      if(!row || i+2 >= data.length) continue;
      const rowStellantis = data[i+1] || [];
      const rowRed = data[i+2] || [];
      // Una fila de descuento válida es la "Total", seguida de "Stellantis" y "RED".
      if(!(String(rowStellantis[4] || '').includes('Stellantis') && String(rowRed[4] || '').includes('RED'))) continue;
      const entry = {
          stellantis: {
              prof_t1: parseFloat(rowStellantis[5])||0,
              prof_t2: parseFloat(rowStellantis[6])||0,
              noprof_t1: parseFloat(rowStellantis[7])||0,
              noprof_t2: parseFloat(rowStellantis[8])||0,
              gc: parseFloat(rowStellantis[9])||0
          },
          red: {
              prof_t1: parseFloat(rowRed[5])||0,
              prof_t2: parseFloat(rowRed[6])||0,
              noprof_t1: parseFloat(rowRed[7])||0,
              noprof_t2: parseFloat(rowRed[8])||0,
              gc: parseFloat(rowRed[9])||0
          }
      };
      // El nombre puede venir en la col A (nombre comercial, p.ej. "JUMPER MCA L2H2
      // BlueHDi") y/o en la col C ("Versión": nombre coincidente con la lista de
      // precios — p.ej. "Jumper MCA L2H2 Diesel" — o una "Familia X"). Indexamos
      // ambas columnas con todas sus variantes/familias.
      addDiscountKeys(b2bDataCache, row[0], entry);
      addDiscountKeys(b2bDataCache, row[2], entry);
    }
  });
  return b2bDataCache;
}

// ── POST: upload Excel ────────────────────────────────────────────────────────
export async function POST(req: NextRequest) {
  const authResult = await requirePermission(req as any, "config_precios", "create");
  if ("error" in authResult) return authResult.error;

  try {
    const formData = await req.formData();
    const files = formData.getAll("files") as File[];
    if (!files.length) return NextResponse.json({ error: "No se recibieron archivos" }, { status: 400 });

    // Validar todos los archivos antes de procesar cualquiera
    for (const file of files) {
      const validationError = validateSpreadsheetFile(file);
      if (validationError) {
        return NextResponse.json(
          { error: `Archivo "${file.name}": ${validationError.error}` },
          { status: validationError.status }
        );
      }
    }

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
          codigoRef: p.codigoRef,
          precioConIva: p.precioConIva,
          precioSinIva: p.precioSinIva,
          mediosPago: p.mediosPago,
          b2bData: p.b2bData,
          fileName: p.fileName,
        },
      });
      saved++;
    }

    // Recalcular automáticamente las cotizaciones "Pendiente de precios" (creadas por
    // Recotizar) cuyos vehículos sean de alguna de las marcas recién actualizadas.
    // No debe frenar la respuesta de la subida si algo falla acá.
    let recalc = { quotesResolved: 0, quotesChecked: 0 };
    try {
      recalc = await recalcPendingQuotesForBrands(Array.from(brandDates.keys()));
    } catch (e) {
      console.error("Error en recálculo automático de cotizaciones pendientes de precios:", e);
    }

    return NextResponse.json({ saved, total: allPrices.length, pendingQuotesResolved: recalc.quotesResolved });
  } catch (error: any) {
    console.error("Error en /api/price-lists POST:", error);
    return NextResponse.json({ error: error.message || "Error al procesar archivos" }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  const authResult = requireAuth(request);
  if ("error" in authResult) return authResult.error;

  const { searchParams } = new URL(request.url);
  const marca = searchParams.get("marca");
  const q = searchParams.get("q");

  try {
    const where: any = {};
    if (marca) where.marca = marca;
    if (q) where.version = { contains: q, mode: "insensitive" };

    const limit = Math.min(parseInt(searchParams.get("limit") ?? "2000"), 5000);

    const rawEntries = await prisma.vehiclePriceList.findMany({
      where,
      orderBy: [{ marca: "asc" }, { version: "asc" }],
      take: limit,
    });

    const entries = rawEntries.map((e) => ({
      ...e,
      tipo: (e.mediosPago as any)?.tipo ?? "Pasajero",
    }));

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
  const authResult = await requirePermission(request as any, "config_precios", "delete");
  if ("error" in authResult) return authResult.error;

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
