const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const count = await prisma.vehicle.count();
  console.log(`Vehicles count: ${count}`);
  const vehicles = await prisma.vehicle.findMany({ take: 5 });
  console.log(vehicles);
}
main().catch(e => console.error(e)).finally(() => prisma.$disconnect());
