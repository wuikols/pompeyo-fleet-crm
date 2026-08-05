/**
 * Backfill one-shot: completa CIT (codigoCit) y Tipo de Vehículo (tipoVehiculo) en los
 * QuoteVehicle de cotizaciones VIGENTES (QuoteProject.stage === "vigente") que todavía
 * no lo tengan. Se agregó campo nuevo al schema, así que las cotizaciones creadas antes
 * de este cambio quedaron sin CIT/Tipo — este script las reprocesa retroactivamente.
 *
 * Lógica (misma que hace el cotizador al elegir un modelo, ver QuoteProjectEditor.tsx):
 *   1) Busca el vehículo (marca + version) en VehiclePriceList → codigoRef (CIT).
 *   2) Busca ese CIT en VehicleHomologacion → tipo. Si no hay match exacto de CIT,
 *      intenta por texto del modelo (mismo fallback que /api/vehicle-homologacion).
 *   3) condicion: si viene null, se deja en "Nuevo" (default del schema).
 *
 * Uso:
 *   npx tsx scripts/backfill-cit-tipo.ts            (preview, no escribe nada)
 *   npx tsx scripts/backfill-cit-tipo.ts --apply     (escribe los cambios)
 *
 * Idempotente: solo toca vehículos con codigoCit/tipoVehiculo aún vacíos.
 */

import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const APPLY = process.argv.includes("--apply");

function normalize(s: string): string {
  return String(s || "").toUpperCase().replace(/\s+/g, " ").trim();
}

async function findCit(marca: string, version: string): Promise<string | null> {
  const entries = await prisma.vehiclePriceList.findMany({
    where: { marca: { equals: marca, mode: "insensitive" } },
    orderBy: [{ anio: "desc" }, { mes: "desc" }],
  });
  const target = normalize(version);
  const match = entries.find((e) => normalize(e.version) === target);
  return match?.codigoRef || null;
}

async function findTipo(cit: string | null, version: string): Promise<string | null> {
  if (cit) {
    const byCit = await prisma.vehicleHomologacion.findFirst({
      where: { cit: { equals: cit, mode: "insensitive" } },
      orderBy: { vigencia: "desc" },
    });
    if (byCit) return byCit.tipo;
  }
  // Fallback: igual que /api/vehicle-homologacion — por token del nombre del modelo.
  const tokens = version.split(/\s+/).filter((t) => t.length > 3);
  for (const token of tokens) {
    const byModel = await prisma.vehicleHomologacion.findFirst({
      where: { modelo: { contains: token, mode: "insensitive" } },
      orderBy: { vigencia: "desc" },
    });
    if (byModel) return byModel.tipo;
  }
  return null;
}

async function main() {
  const vehicles = await prisma.quoteVehicle.findMany({
    where: {
      tipo: { not: "Adicional" }, // excluir ítems adicionales (no son vehículos reales)
      OR: [{ codigoCit: null }, { tipoVehiculo: null }],
      quote: { project: { stage: "vigente" } },
    },
    include: { quote: { include: { project: { select: { name: true, clientId: true } } } } },
  });

  console.log(`Encontrados ${vehicles.length} vehículo(s) de cotizaciones vigentes sin CIT/Tipo.`);
  console.log(APPLY ? "Modo: ESCRIBIENDO cambios (--apply)\n" : "Modo: solo preview (agrega --apply para escribir)\n");

  let resueltos = 0;
  let sinMatch = 0;

  for (const v of vehicles) {
    if (!v.marca || !v.version) { sinMatch++; continue; }
    const cit = await findCit(v.marca, v.version);
    const tipo = await findTipo(cit, v.version);

    if (!cit && !tipo) {
      sinMatch++;
      console.log(`  [sin match] ${v.marca} — ${v.version} (proyecto: ${v.quote.project.name})`);
      continue;
    }

    resueltos++;
    console.log(`  [ok] ${v.marca} — ${v.version} → CIT=${cit || "—"} Tipo=${tipo || "—"}`);

    if (APPLY) {
      await prisma.quoteVehicle.update({
        where: { id: v.id },
        data: {
          codigoCit: cit ?? v.codigoCit,
          tipoVehiculo: tipo ?? v.tipoVehiculo,
          condicion: v.condicion || "Nuevo",
        },
      });
    }
  }

  console.log(`\nResumen: ${resueltos} resueltos, ${sinMatch} sin match de ${vehicles.length} total.`);
  if (!APPLY) console.log("Nada se escribió — vuelve a correr con --apply para aplicar los cambios.");
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
