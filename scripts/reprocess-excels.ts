import { PrismaClient } from "@prisma/client";
import * as XLSX from "xlsx";
import * as fs from "fs";
import * as path from "path";

const prisma = new PrismaClient();

function normalizeString(s: string): string {
  return String(s).toUpperCase().replace(/ /g, '').trim();
}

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

function parsePriceFile(wb: XLSX.WorkBook, marca: string, fileName: string): any[] {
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
                  const normName = normalizeString(carName);
                  b2bDataCache[normName] = {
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
              }
          }
      }
    }
  });
  return b2bDataCache;
}

async function main() {
  const folder = "c:\\Users\\mayko\\Desktop\\Calculadora Ventas";
  const files = fs.readdirSync(folder).filter(f => f.endsWith(".xlsx") && !f.startsWith("~$"));
  console.log("Archivos encontrados:", files);

  let b2bDataCache: Record<string, any> = {};
  let allPrices: any[] = [];

  // 1. Cargar B2B si está presente
  for (const file of files) {
    const filePath = path.join(folder, file);
    const brand = detectMarca(file);
    if (brand === "_DESCUENTOS") {
      console.log("Procesando descuentos B2B:", file);
      const wb = XLSX.readFile(filePath);
      b2bDataCache = parseDiscountFile(wb);
    }
  }

  // 2. Cargar listas de precios
  for (const file of files) {
    const filePath = path.join(folder, file);
    const brand = detectMarca(file);
    if (brand !== "_DESCUENTOS" && brand !== "Otra") {
      console.log(`Procesando lista de precios (${brand}):`, file);
      const wb = XLSX.readFile(filePath);
      const prices = parsePriceFile(wb, brand, file);
      allPrices = allPrices.concat(prices);
    }
  }

  console.log(`Total de precios parseados: ${allPrices.length}`);

  // Cruzar con B2B
  if (Object.keys(b2bDataCache).length > 0) {
    console.log("Aplicando B2B a los precios parseados...");
    allPrices = allPrices.map(p => {
      const normName = normalizeString(p.version);
      const normCode = p.codigoRef ? normalizeString(p.codigoRef) : "";
      let b2b = b2bDataCache[normName] || (normCode ? b2bDataCache[normCode] : null);
      if (!b2b) {
        for (const [k, v] of Object.entries(b2bDataCache)) {
          if (
            normName.includes(k) || k.includes(normName) ||
            (normCode && (normCode.includes(k) || k.includes(normCode)))
          ) {
            b2b = v;
            break;
          }
        }
      }
      return { ...p, b2bData: b2b || null };
    });
  }

  // Guardar en la base de datos (Upsert)
  let saved = 0;
  for (const p of allPrices) {
    await prisma.vehiclePriceList.upsert({
      where: {
        marca_version_mes_anio: {
          marca: p.marca,
          version: p.version,
          mes: p.mes,
          anio: p.anio
        }
      },
      create: p,
      update: {
        precioConIva: p.precioConIva,
        precioSinIva: p.precioSinIva,
        mediosPago: p.mediosPago,
        b2bData: p.b2bData,
        fileName: p.fileName
      }
    });
    saved++;
  }

  console.log(`\n✓ Repoblado exitosamente ${saved} registros en la base de datos.`);
}

main()
  .catch(e => {
    console.error("Error en repopulate script:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
