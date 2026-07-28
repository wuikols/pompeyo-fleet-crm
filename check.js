const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
async function main() {
  const count = await prisma.vehicle.count();
  console.log('Vehicles:', count);
  const plCount = await prisma.vehiclePriceList.count();
  console.log('PriceList:', plCount);
}
main().finally(() => prisma.$disconnect());
