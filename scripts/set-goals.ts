const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const month = new Date().getMonth() + 1;
  const year = new Date().getFullYear();

  console.log(`Configurando metas para el mes ${month}/${year}...`);

  // Limpiar metas del mes actual
  await prisma.goal.deleteMany({
    where: { month, year }
  });

  // Metas a insertar
  const goalsToInsert = [
    { month, year, metric: 'nuevos_clientes', targetValue: 30 },
    { month, year, metric: 'reuniones', targetValue: 15 },
    { month, year, metric: 'cotizaciones', targetValue: 20 },
    { month, year, metric: 'cierres', targetValue: 5 },
  ];

  await prisma.goal.createMany({
    data: goalsToInsert
  });

  console.log('Metas configuradas exitosamente:');
  console.table(goalsToInsert);
}

main()
  .catch(e => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
