/**
 * Migración one-shot: QuoteProject legacy (con projectData JSON + folio plano)
 *   ─→ Modelo nuevo: QuoteProject contenedor + Quote PRELIMINAR + QuoteVehicle[]
 *
 * Como `prisma db push` con el nuevo schema BORRA las columnas legacy
 * (folio, status, projectData, vehicleCount, amount, statusLabel), la
 * migración se hace en DOS PASOS:
 *
 *   1) PRE  — Con el schema ANTIGUO aún vigente, volcar los datos a JSON:
 *        npx tsx scripts/migrate-quotes.ts dump
 *      Genera prisma/seed-data/legacy-quotes.json
 *
 *   2) Aplicar el nuevo schema:
 *        npx prisma db push
 *
 *   3) POST — Con el schema NUEVO, importar desde el JSON:
 *        npx tsx scripts/migrate-quotes.ts import          (preview)
 *        npx tsx scripts/migrate-quotes.ts import --apply  (escribe)
 *
 * Idempotente: si el proyecto ya tiene una Quote PRELIMINAR, lo salta.
 */

import { PrismaClient } from "@prisma/client";
import fs from "fs";
import path from "path";

const prisma = new PrismaClient();
const MODE = process.argv[2]; // "dump" | "import"
const APPLY = process.argv.includes("--apply");
const DUMP_PATH = path.join(process.cwd(), "prisma", "seed-data", "legacy-quotes.json");

function mapStatus(oldStatus: string): { stage: string; status: string } {
  switch ((oldStatus || "").toLowerCase()) {
    case "borrador":           return { stage: "preliminar", status: "borrador" };
    case "enviada":
    case "negociacion":
    case "pendiente":          return { stage: "preliminar", status: "enviada" };
    case "aprobada":           return { stage: "aprobada",   status: "aprobada" };
    case "rechazada":          return { stage: "rechazada",  status: "rechazada" };
    case "vencida":            return { stage: "vencida",    status: "vencida" };
    default:                   return { stage: "preliminar", status: "borrador" };
  }
}

function normalizeFolio(legacy: string, fallbackYear: number, seq: number): string {
  if (!legacy || legacy.startsWith("BORRADOR-")) {
    return `COT-${fallbackYear}-${String(seq).padStart(4, "0")}`;
  }
  const m = legacy.match(/^COT-(\d{4})\d{4}(\d{3})$/);
  if (m) return `COT-${m[1]}-${String(parseInt(m[2], 10)).padStart(4, "0")}`;
  return legacy;
}

// ─── Paso 1: DUMP (corre con schema antiguo) ─────────────────────────────
async function dump() {
  const projects = await (prisma as any).quoteProject.findMany({
    orderBy: { createdAt: "asc" },
  });
  fs.mkdirSync(path.dirname(DUMP_PATH), { recursive: true });
  fs.writeFileSync(DUMP_PATH, JSON.stringify(projects, null, 2));
  console.log(`✓ Volcados ${projects.length} proyectos a ${DUMP_PATH}`);
}

// ─── Paso 3: IMPORT (corre con schema nuevo) ──────────────────────────────
type LegacyVehicle = {
  id?: string; tipo?: string; marca?: string; modelo?: string;
  version?: string; anio?: number | string;
  transmision?: string; traccion?: string;
  cantidad?: number;
  precioUnitarioNet?: number; precioUnitarioBruto?: number; precioNet?: number;
  descuentoPct?: number; observaciones?: string;
};

async function importDump() {
  if (!fs.existsSync(DUMP_PATH)) {
    console.error(`No existe ${DUMP_PATH}. Corre primero: tsx scripts/migrate-quotes.ts dump`);
    process.exit(1);
  }
  const projects: any[] = JSON.parse(fs.readFileSync(DUMP_PATH, "utf-8"));
  console.log(`Leídos ${projects.length} proyectos legacy del dump.\n`);

  let migrated = 0;
  let skipped = 0;
  const counterByYear: Record<number, number> = {};

  for (const proj of projects) {
    const existing = await prisma.quote.findFirst({
      where: { projectId: proj.id, kind: "PRELIMINAR" },
    });
    if (existing) { skipped++; continue; }

    // Verificar que el cliente existe
    const client = await prisma.client.findUnique({ where: { id: proj.clientId } });
    if (!client) {
      console.log(`⊘ ${proj.folio} | Cliente no encontrado (${proj.clientId}), saltando`);
      skipped++;
      continue;
    }

    const year = new Date(proj.dateISO || proj.createdAt).getFullYear();
    counterByYear[year] = (counterByYear[year] || 0) + 1;
    const folio = normalizeFolio(proj.folio || "", year, counterByYear[year]);
    const { stage, status } = mapStatus(proj.status || "borrador");

    let parsed: any = {};
    try { parsed = JSON.parse(proj.projectData || "{}"); } catch {}
    const vehicles: LegacyVehicle[] = Array.isArray(parsed.vehicles) ? parsed.vehicles : [];
    const conditions = parsed.conditions ?? null;
    const accessories = parsed.accessories ?? [];

    console.log(`→ ${proj.folio} → ${folio} | stage=${stage} | ${vehicles.length} vehículos`);

    if (!APPLY) continue;

    await prisma.$transaction(async (tx) => {
      const existing = await tx.quoteProject.findUnique({ where: { id: proj.id } });
      if (existing) {
        await tx.quoteProject.update({
          where: { id: proj.id },
          data: { name: proj.name, stage, date: proj.date },
        });
      } else {
        await tx.quoteProject.create({
          data: {
            id: proj.id,
            name: proj.name,
            stage,
            date: proj.date,
            dateISO: new Date(proj.dateISO || proj.createdAt),
            clientId: proj.clientId,
          },
        });
      }

      await tx.quote.create({
        data: {
          folio, kind: "PRELIMINAR", status,
          amount: proj.amount || 0,
          vehicleCount: proj.vehicleCount || 0,
          conditionsJson: JSON.stringify({ conditions, accessories }),
          lockedAt: stage === "aprobada" || stage === "rechazada" ? new Date() : null,
          projectId: proj.id,
          vehicles: {
            create: vehicles.map((v, idx) => ({
              vehicleSiiId: v.id || null,
              tipo: v.tipo || null,
              marca: v.marca || "",
              modelo: v.modelo || "",
              version: v.version || null,
              anio: typeof v.anio === "string" ? parseInt(v.anio, 10) || null : v.anio || null,
              transmision: v.transmision || null,
              traccion: v.traccion || null,
              cantidad: v.cantidad || 1,
              precioUnitarioNet: v.precioUnitarioNet ?? v.precioNet ?? v.precioUnitarioBruto ?? 0,
              descuentoPct: v.descuentoPct || 0,
              observaciones: v.observaciones || null,
              orden: idx,
            })),
          },
        },
      });
    });

    migrated++;
  }

  if (APPLY) {
    // Sincronizar QuoteCounter al máx real por año
    const allQuotes = await prisma.quote.findMany({ select: { folio: true } });
    const maxByYear: Record<number, number> = {};
    for (const q of allQuotes) {
      const m = q.folio.match(/^COT-(\d{4})-(\d{4})/);
      if (m) {
        const y = parseInt(m[1], 10);
        const n = parseInt(m[2], 10);
        if (!maxByYear[y] || n > maxByYear[y]) maxByYear[y] = n;
      }
    }
    for (const [yStr, n] of Object.entries(maxByYear)) {
      const y = parseInt(yStr, 10);
      await prisma.quoteCounter.upsert({
        where: { year: y },
        update: { lastNumber: n },
        create: { year: y, lastNumber: n },
      });
      console.log(`  QuoteCounter[${y}] = ${n}`);
    }
  }

  console.log(`\nResumen: ${migrated} migrados, ${skipped} omitidos.`);
  if (!APPLY) console.log("(modo PREVIEW — corre con --apply para escribir)\n");
}

async function main() {
  if (MODE === "dump")        await dump();
  else if (MODE === "import") await importDump();
  else {
    console.log("Uso:");
    console.log("  npx tsx scripts/migrate-quotes.ts dump");
    console.log("  npx prisma db push");
    console.log("  npx tsx scripts/migrate-quotes.ts import [--apply]");
    process.exit(1);
  }
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
