import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();

async function main() {
  const result = await prisma.vehiclePriceList.groupBy({
    by: ["marca", "mes", "anio"],
    _count: {
      _all: true
    }
  });
  console.log("Registros en la base de datos por marca, mes y año:");
  console.log(JSON.stringify(result, null, 2));
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
