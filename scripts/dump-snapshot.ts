import { PrismaClient } from "@prisma/client";
import fs from "fs";
import path from "path";

const prisma = new PrismaClient();

const OUT_DIR = path.join(process.cwd(), "prisma", "seed-data");

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });

  // ─── Snapshot base (commiteado a Git) ───
  const KEEP_USER_EMAILS = [
    "maykol.ardiles@pompeyo.cl",
    "felipe.gallardo@pompeyo.cl",
    "manuel.urzua@pompeyo.cl",
  ];
  const KEEP_CLIENT_RUTS = ["96.927.260-1"]; // Lugamed S.A

  const users = await prisma.user.findMany({
    where: { email: { in: KEEP_USER_EMAILS } },
    orderBy: { createdAt: "asc" },
  });

  const dropdownOptions = await prisma.dropdownOption.findMany({
    orderBy: [{ type: "asc" }, { value: "asc" }],
  });

  const portfolios = await prisma.portfolio.findMany({
    orderBy: { createdAt: "asc" },
  });

  const clients = await prisma.client.findMany({
    where: { rut: { in: KEEP_CLIENT_RUTS } },
    include: { contacts: true },
    orderBy: { createdAt: "asc" },
  });
  const clientIds = clients.map((c) => c.id);

  const opportunities = await prisma.opportunity.findMany({
    where: { clientId: { in: clientIds } },
    orderBy: { createdAt: "asc" },
  });

  const quoteProjects = await prisma.quoteProject.findMany({
    where: { clientId: { in: clientIds } },
    orderBy: { createdAt: "asc" },
  });

  const activities = await prisma.activity.findMany({
    where: { clientId: { in: clientIds } },
    orderBy: { createdAt: "asc" },
  });

  const baseSnapshot = {
    generatedAt: new Date().toISOString(),
    users,
    dropdownOptions,
    portfolios,
    clients,
    opportunities,
    quoteProjects,
    activities,
  };

  const baseOut = path.join(OUT_DIR, "snapshot.json");
  fs.writeFileSync(baseOut, JSON.stringify(baseSnapshot, null, 2), "utf8");
  console.log(`Snapshot base escrito: ${baseOut}`);
  console.log(
    `  ${users.length} users · ${dropdownOptions.length} dropdowns · ${portfolios.length} portfolios · ${clients.length} clients (${clients.reduce(
      (acc, c) => acc + c.contacts.length,
      0
    )} contacts) · ${opportunities.length} opps · ${quoteProjects.length} quoteProjects · ${activities.length} activities`
  );

  // ─── Snapshot de vehículos SII (NO commiteado a Git) ───
  const vehicleCount = await prisma.vehicle.count();
  console.log(`\nVolcando ${vehicleCount} vehículos por batches…`);
  const vehiclesOut = path.join(OUT_DIR, "vehicles-snapshot.json");
  const BATCH = 5000;
  const writer = fs.createWriteStream(vehiclesOut, "utf8");
  writer.write("[\n");
  let written = 0;
  for (let skip = 0; skip < vehicleCount; skip += BATCH) {
    const rows = await prisma.vehicle.findMany({
      skip,
      take: BATCH,
      orderBy: { id: "asc" },
    });
    for (const r of rows) {
      writer.write((written > 0 ? ",\n" : "") + JSON.stringify(r));
      written++;
    }
    process.stdout.write(`\r  ${written}/${vehicleCount}`);
  }
  writer.write("\n]\n");
  writer.end();
  await new Promise((res) => writer.on("close", res));
  console.log(`\nSnapshot vehículos escrito: ${vehiclesOut}`);

  const equipment = await prisma.vehicleEquipment.findMany({
    orderBy: { codigo: "asc" },
  });
  const equipmentOut = path.join(OUT_DIR, "equipment-snapshot.json");
  fs.writeFileSync(equipmentOut, JSON.stringify(equipment, null, 2), "utf8");
  console.log(`Snapshot equipamientos escrito: ${equipmentOut} (${equipment.length} items)`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
