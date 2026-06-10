import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const entries = await prisma.vehiclePriceList.findMany({
    where: {
      marca: {
        contains: "peugeot",
        mode: "insensitive"
      }
    }
  });
  console.log("Found", entries.length, "entries for Peugeot:");
  for (const entry of entries) {
    console.log(`- Version: ${entry.version} | Precio: ${entry.precioSinIva} | File: ${entry.fileName} | Date: ${entry.mes}/${entry.anio}`);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
