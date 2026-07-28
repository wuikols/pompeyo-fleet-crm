const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function check() {
  const qs = await prisma.quote.findMany({
    where: { 
      project: { stage: 'compra_real' }
    },
    include: {
      vehicles: true,
      project: true
    }
  });

  for (const q of qs) {
    if (q.active) {
      console.log('Project:', q.project.name, '| Quote Kind:', q.kind, '| status:', q.status, '| DB vehicleCount:', q.vehicleCount);
      for (const v of q.vehicles) {
         console.log(`  - Vehicle: ${v.marca} ${v.modelo}, tipo: "${v.tipo}", cantidad: ${v.cantidad}`);
      }
    }
  }
}

check().catch(console.error).finally(() => prisma.$disconnect());
