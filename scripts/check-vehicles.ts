import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const quotes = await prisma.quote.findMany({
    orderBy: { createdAt: "desc" },
    take: 5,
    include: {
      vehicles: true,
      project: true,
    },
  });

  for (const q of quotes) {
    console.log(`Quote Folio: ${q.folio}, ID: ${q.id}, Kind: ${q.kind}, CreatedAt: ${q.createdAt}`);
    console.log(`Project: ${q.project.name}, Stage: ${q.project.stage}`);
    console.log(`Vehicles count in DB: ${q.vehicles.length}`);
    q.vehicles.forEach((v, idx) => {
      console.log(`  [${idx + 1}] ID: ${v.id}, Marca: ${v.marca}, Modelo: ${v.modelo}, Cantidad: ${v.cantidad}, PrecioNeto: ${v.precioUnitarioNet}`);
    });
    console.log("--------------------------------------------------");
  }
}

main()
  .catch((e) => console.error(e))
  .finally(() => prisma.$disconnect());
