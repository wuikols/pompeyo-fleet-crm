import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import * as XLSX from "xlsx";

// ── GET: listar registros (filtrables por cit o marca) ──────────────────────
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const cit   = searchParams.get("cit")   ?? undefined;
  const marca = searchParams.get("marca") ?? undefined;

  const where: any = {};
  if (cit)   where.cit   = { contains: cit,   mode: "insensitive" };
  if (marca) where.marca = { contains: marca, mode: "insensitive" };

  const rows = await prisma.vehicleHomologacion.findMany({
    where,
    orderBy: [{ cit: "asc" }, { vigencia: "desc" }],
  });

  // Devolver sólo el más reciente por CIT cuando se consulta por CIT exacto
  if (cit) {
    const found = rows[0] ?? null;
    return NextResponse.json({ record: found });
  }

  const marcas = [...new Set(rows.map((r) => r.marca))].sort();
  return NextResponse.json({ records: rows, marcas });
}

// ── Parsear fecha "DD/MM/YYYY" o número serial de Excel ─────────────────────
function parseVigencia(raw: any): Date {
  if (!raw) return new Date();
  if (typeof raw === "number") {
    // Excel serial date
    const base = new Date(Date.UTC(1899, 11, 30));
    return new Date(base.getTime() + raw * 86400000);
  }
  const s = String(raw).trim();
  // DD/MM/YYYY or DD-MM-YYYY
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
export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const files = formData.getAll("files") as File[];
    if (!files.length) {
      return NextResponse.json({ error: "No se recibieron archivos" }, { status: 400 });
    }

    let totalInserted = 0;
    let totalUpdated  = 0;
    const errors: string[] = [];

    for (const file of files) {
      try {
        const buffer = Buffer.from(await file.arrayBuffer());
        const wb     = XLSX.read(buffer, { type: "buffer", cellDates: false });

        for (const sheetName of wb.SheetNames) {
          const ws   = wb.Sheets[sheetName];
          const rows = XLSX.utils.sheet_to_json<any[]>(ws, { header: 1, defval: "" });

          // Buscar fila de cabeceras (contiene "CIT" o "cit")
          let headerIdx = -1;
          let headers: string[] = [];
          for (let i = 0; i < Math.min(10, rows.length); i++) {
            const row = rows[i] as any[];
            const norm = row.map((c) => String(c ?? "").toUpperCase().trim());
            if (norm.some((h) => h === "CIT" || h.includes("CIT"))) {
              headerIdx = i;
              headers = norm;
              break;
            }
          }
          if (headerIdx < 0) continue; // hoja sin cabeceras CIT — saltar

          // Mapear columnas por nombre
          const col = (name: string) => {
            const idx = headers.findIndex((h) => h.includes(name));
            return idx >= 0 ? idx : -1;
          };

          const iCit        = col("CIT");
          const iMarca      = col("MARCA");
          const iTipo       = col("TIPO");
          const iModelo     = col("MODELO");
          const iTipoLey    = col("TIPO LEY") >= 0 ? col("TIPO LEY") : col("TIPOLEY");
          const iCargaKg    = col("CARGA");
          const iNumeroA    = col("NUMERO A") >= 0 ? col("NUMERO A") : col("NRO");
          const iNox        = col("NOX");
          const iRendim     = col("RENDIMIENTO");
          const iVigencia   = col("VIGENCIA");

          if (iCit < 0) continue;

          for (let r = headerIdx + 1; r < rows.length; r++) {
            const row = rows[r] as any[];
            const citVal = cleanStr(row[iCit]);
            if (!citVal) continue;

            const vigencia = parseVigencia(iVigencia >= 0 ? row[iVigencia] : null);

            const data = {
              cit:         citVal,
              marca:       iMarca >= 0    ? cleanStr(row[iMarca])    : "",
              tipo:        iTipo >= 0     ? cleanStr(row[iTipo])     : "",
              modelo:      iModelo >= 0   ? cleanStr(row[iModelo])   : "",
              tipoLey:     iTipoLey >= 0  ? cleanStr(row[iTipoLey])  : null,
              cargaKg:     iCargaKg >= 0  ? nullIfNegative(row[iCargaKg])  : null,
              numeroA:     iNumeroA >= 0  ? cleanStr(row[iNumeroA])  : null,
              noxGrKm:     iNox >= 0      ? nullIfNegative(row[iNox])      : null,
              rendimiento: iRendim >= 0   ? nullIfNegative(row[iRendim])   : null,
              vigencia,
              fileName:    file.name,
            };

            // Buscar si ya existe mismo CIT con misma vigencia
            const existing = await prisma.vehicleHomologacion.findFirst({
              where: { cit: citVal, vigencia },
            });

            if (existing) {
              await prisma.vehicleHomologacion.update({
                where: { id: existing.id },
                data,
              });
              totalUpdated++;
            } else {
              await prisma.vehicleHomologacion.create({ data });
              totalInserted++;
            }
          }
        }
      } catch (err: any) {
        errors.push(`${file.name}: ${err.message}`);
      }
    }

    return NextResponse.json({
      ok: true,
      inserted: totalInserted,
      updated: totalUpdated,
      errors,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

// ── DELETE: eliminar todos los registros (reset) ─────────────────────────────
export async function DELETE() {
  const { count } = await prisma.vehicleHomologacion.deleteMany({});
  return NextResponse.json({ ok: true, deleted: count });
}
