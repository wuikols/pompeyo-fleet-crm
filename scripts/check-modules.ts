import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();
async function main() {
  const modules = await prisma.appModule.findMany();
  console.log(modules.map(m => m.key));
}
main().finally(() => prisma.$disconnect());
