const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
async function main() {
  const vehicles = await prisma.vehiclePriceList.findMany({ select: { marca: true, version: true }, take: 10 });
  console.log(vehicles);
}
main().finally(() => prisma.$disconnect());
