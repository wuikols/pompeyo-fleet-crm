import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import * as XLSX from "xlsx";
import { validateSpreadsheetFile } from "@/lib/upload-validation";
import { requirePermission } from "@/lib/server-auth";

// ── GET: listar registros (filtrables por cit o marca) ──────────────────────
export async function GET(req: NextRequest) {
  const authResult = await requirePermission(req as any, "inventario", "view");
  if ("error" in authResult) return authResult.error;

  const { searchParams } = new URL(req.url);
  const cit   = searchParams.get("cit")   ?? undefined;
  const marca = searchParams.get("marca") ?? undefined;

  const version = searchParams.get("version") ?? undefined; // búsqueda fallback por modelo

  const where: any = {};
  // Cuando se busca por CIT no aplicar filtro de marca: el CIT es globalmente
  // único y los nombres de marca pueden diferir en tildes/acentos entre la
  // lista de precios y el archivo de homologación (ej: "Citroën" vs "Citroen").
  if (cit)        where.cit   = { contains: cit,   mode: "insensitive" };
  else if (marca) where.marca = { contains: marca, mode: "insensitive" };

  const rows = await prisma.vehicleHomologacion.findMany({
    where,
    orderBy: [{ cit: "asc" }, { vigencia: "desc" }],
  });

  // Cuando se busca por CIT exacto, devolver sólo el más reciente
  if (cit) {
    const found = rows[0] ?? null;

    // Fallback: si no se encontró por CIT exacto, buscar por nombre de modelo
    // (útil cuando codigoRef en price-list no contiene el CIT real sino un alias)
    if (!found && version) {
      const tokens = version.split(/\s+/).filter((t) => t.length > 3);
      for (const token of tokens) {
        const byModel = await prisma.vehicleHomologacion.findFirst({
          where: { modelo: { contains: token, mode: "insensitive" } },
          orderBy: { vigencia: "desc" },
        });
        if (byModel) return NextResponse.json({ record: byModel, matchedBy: "modelo" });
      }
      return NextResponse.json({ record: null });
    }

    return NextResponse.json({ record: found });
  }

  const marcas = [...new Set(rows.map((r) => r.marca))].sort();
  return NextResponse.json({ records: rows, marcas });
}

// ── Parsear fecha "DD/MM/YYYY" o número serial de Excel ─────────────────────
function parseVigencia(raw: any): Date {
  if (!raw) return new Date();
  if (typeof raw === "number") {
    // Serial de Excel (días desde 1900-01-00)
    const base = new Date(Date.UTC(1899, 11, 30));
    return new Date(base.getTime() + raw * 86400000);
  }
  const s = String(raw).trim();
  const m = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (m) return new Date(parseInt(m[3]), parseInt(m[2]) - 1, parseInt(m[1]));
  const d = new Date(s);
  return isNaN(d.getTime()) ? new Date() : d;
}

function nullIfNegative(val: any): number | null {
  const n = parseFloat(String(val ?? "").replace(",", "."));
  if (isNaN(n) || n < 0) return null;
  return n;
}

function cleanStr(val: any): string {
  return String(val ?? "").trim();
}

// ── POST: subir Excel/CSV de homologación ───────────────────────────────────
// Usa operaciones batch: collect → deduplicate → deleteMany → createMany
// para evitar timeout con archivos de 7000+ filas.
export async function POST(req: NextRequest) {
  const authResult = await requirePermission(req as any, "inventario", "create");
  if ("error" in authResult) return authResult.error;

  try {
    const formData = await req.formData();
    const files = formData.getAll("files") as File[];
    if (!files.length) {
      return NextResponse.json({ error: "No se recibieron archivos" }, { status: 400 });
    }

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

    // Mapa CIT → registro más reciente (deduplicar antes de insertar en DB)
    const latestByCIT = new Map<string, any>();
    const errors: string[] = [];

    for (const file of files) {
      try {
        const buffer = Buffer.from(await file.arrayBuffer());
        const wb     = XLSX.read(buffer, { type: "buffer", cellDates: false });

        for (const sheetName of wb.SheetNames) {
          const ws   = wb.Sheets[sheetName];
          const rows = XLSX.utils.sheet_to_json<any[]>(ws, { header: 1, defval: "" });

          // ── Detectar fila de cabeceras (debe contener "CIT") ──────────────
          let headerIdx = -1;
          let headers: string[] = [];
          for (let i = 0; i < Math.min(15, rows.length); i++) {
            const row = rows[i] as any[];
            const norm = row.map((c) => String(c ?? "").toUpperCase().trim());
            if (norm.some((h) => h === "CIT" || (h.startsWith("CIT") && h.length <= 20))) {
              headerIdx = i;
              headers = norm;
              break;
            }
          }

          // Sin fila CIT en cabecera: intentar parseo posicional (col 0 = CIT)
          // Los archivos de homologación del Ministerio no siempre tienen header
          if (headerIdx < 0) {
            const firstDataRow = rows.find((r: any) => {
              const c0 = String((r as any[])[0] ?? "").trim();
              return /^[A-Z]{2}\d{4}/.test(c0); // formato típico CIT: PG1234...
            }) as any[] | undefined;
            if (firstDataRow) {
              // Modo posicional: CIT=0, Marca=1, Tipo=2, Modelo=3, Carga=4, Nro=5, NOx=6, Rendim=7, Vigencia=8
              headerIdx = 0;
              headers = ["CIT","MARCA","TIPO","MODELO","CARGA","NUMERO A","NOX","RENDIMIENTO","VIGENCIA"];
            } else {
              continue; // hoja sin datos reconocibles
            }
          }

          // ── Mapear columnas ────────────────────────────────────────────────
          const col = (name: string) => {
            const idx = headers.findIndex((h) => h.includes(name));
            return idx >= 0 ? idx : -1;
          };

          const iCit      = col("CIT");
          const iMarca    = col("MARCA");
          const iTipo     = col("TIPO");
          const iModelo   = col("MODELO");
          const iCarga    = col("CARGA");
          const iNumero   = col("NUMERO") >= 0 ? col("NUMERO") : col("NRO");
          const iNox      = col("NOX");
          const iRendim   = col("RENDIMIENTO");
          const iVigencia = col("VIGENCIA") >= 0 ? col("VIGENCIA") : col("FECHA");

          if (iCit < 0) continue;

          const dataStart = headerIdx === 0 ? 0 : headerIdx + 1;
          for (let r = dataStart; r < rows.length; r++) {
            const row = rows[r] as any[];
            const citVal = cleanStr(row[iCit]);
            if (!citVal || !/[A-Z0-9]/.test(citVal)) continue; // saltar filas vacías o headers residuales

            const vigencia = parseVigencia(iVigencia >= 0 ? row[iVigencia] : null);

            const record = {
              cit:         citVal,
              marca:       iMarca >= 0   ? cleanStr(row[iMarca])   : "",
              tipo:        iTipo >= 0    ? cleanStr(row[iTipo])    : "",
              modelo:      iModelo >= 0  ? cleanStr(row[iModelo])  : "",
              tipoLey:     null as string | null,
              cargaKg:     iCarga >= 0   ? nullIfNegative(row[iCarga])  : null,
              numeroA:     iNumero >= 0  ? cleanStr(row[iNumero])  : null,
              noxGrKm:     iNox >= 0     ? nullIfNegative(row[iNox])    : null,
              rendimiento: iRendim >= 0  ? nullIfNegative(row[iRendim]) : null,
              vigencia,
              fileName:    file.name,
            };

            // Mantener sólo el registro con vigencia más reciente por CIT
            const existing = latestByCIT.get(citVal);
            if (!existing || vigencia > existing.vigencia) {
              latestByCIT.set(citVal, record);
            }
          }
        }
      } catch (err: any) {
        errors.push(`${file.name}: ${err.message}`);
      }
    }

    if (latestByCIT.size === 0) {
      return NextResponse.json({ ok: true, inserted: 0, updated: 0, errors });
    }

    const allCITs    = [...latestByCIT.keys()];
    const allRecords = [...latestByCIT.values()];

    // ── Batch upsert: borrar CITs existentes → insertar todos nuevos ─────────
    const deleted = await prisma.vehicleHomologacion.deleteMany({
      where: { cit: { in: allCITs } },
    });
    const created = await prisma.vehicleHomologacion.createMany({
      data: allRecords,
    });

    return NextResponse.json({
      ok: true,
      inserted: created.count,
      updated: deleted.count,
      errors,
    });
  } catch (err: any) {
    console.error("vehicle-homologacion POST error:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

// ── DELETE: eliminar todos los registros ────────────────────────────────────
export async function DELETE() {
  const { count } = await prisma.vehicleHomologacion.deleteMany({});
  return NextResponse.json({ ok: true, deleted: count });
}
