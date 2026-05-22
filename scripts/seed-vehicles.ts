import { PrismaClient } from "@prisma/client";
import fs from "fs";
import path from "path";

const prisma = new PrismaClient();

const VEHICLES_PATH = path.join(process.cwd(), "prisma", "seed-data", "vehicles-snapshot.json");
const EQUIPMENT_PATH = path.join(process.cwd(), "prisma", "seed-data", "equipment-snapshot.json");

async function main() {
  const wipe = process.argv.includes("--wipe");

  if (!fs.existsSync(VEHICLES_PATH)) {
    throw new Error(
      `Falta ${VEHICLES_PATH}. Ejecuta primero "npx tsx scripts/dump-snapshot.ts" apuntando al dev.db local, o sube liv2026.xlsx desde la UI Admin.`
    );
  }

  if (wipe) {
    console.log("Borrando Vehicle y VehicleEquipment…");
    await prisma.vehicleEquipment.deleteMany({});
    await prisma.vehicle.deleteMany({});
  }

  console.log("Leyendo snapshot de vehículos…");
  const vehicles: any[] = JSON.parse(fs.readFileSync(VEHICLES_PATH, "utf8"));
  console.log(`${vehicles.length} vehículos en snapshot.`);

  const BATCH = 1000;
  let inserted = 0;
  for (let i = 0; i < vehicles.length; i += BATCH) {
    const slice = vehicles.slice(i, i + BATCH).map((v) => ({
      id: v.id,
      codigoSii: v.codigoSii,
      anio: v.anio,
      tipo: v.tipo,
      marca: v.marca,
      modelo: v.modelo,
      version: v.version,
      puertas: v.puertas ?? null,
      cilindrada: v.cilindrada ?? null,
      potencia: v.potencia ?? null,
      combustible: v.combustible ?? null,
      transmision: v.transmision ?? null,
      marchas: v.marchas ?? null,
      traccion: v.traccion ?? null,
      pais: v.pais ?? null,
      equipamiento: v.equipamiento ?? null,
      createdAt: v.createdAt ? new Date(v.createdAt) : new Date(),
    }));
    await prisma.vehicle.createMany({ data: slice, skipDuplicates: true });
    inserted += slice.length;
    process.stdout.write(`\r  ${inserted}/${vehicles.length}`);
  }
  console.log(`\n${inserted} vehículos insertados.`);

  if (fs.existsSync(EQUIPMENT_PATH)) {
    const equip: any[] = JSON.parse(fs.readFileSync(EQUIPMENT_PATH, "utf8"));
    console.log(`Sembrando ${equip.length} equipamientos…`);
    for (const e of equip) {
      await prisma.vehicleEquipment.upsert({
        where: { codigo: e.codigo },
        update: { descripcion: e.descripcion },
        create: { id: e.id, codigo: e.codigo, descripcion: e.descripcion },
      });
    }
  }

  console.log("Seed de vehículos completado.");
}

main()
  .catch((e) => {
    console.error("Error sembrando vehículos:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
