const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
async function main() {
  const projects = await prisma.quoteProject.findMany({
    where: { stage: 'compra_real' },
    include: {
      client: true,
      quotes: {
        where: { active: true },
        include: { vehicles: true }
      }
    }
  });
  console.dir(projects, { depth: null });
}
main().finally(() => prisma.$disconnect());
