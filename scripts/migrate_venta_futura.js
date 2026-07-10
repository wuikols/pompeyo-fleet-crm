require("dotenv").config();
const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

async function main() {
  console.log("Iniciando migración de proyectos a Venta Futura...");
  const today = new Date();
  const currentYear = today.getFullYear();
  const currentMonth = today.getMonth() + 1;

  // Buscar todos los proyectos vigentes
  const proyectos = await prisma.quoteProject.findMany({
    where: {
      stage: "vigente",
      estimatedPurchaseYear: { not: null },
      estimatedPurchaseMonth: { not: null },
    },
    include: {
      quotes: {
        where: { active: true },
      },
    },
  });

  let count = 0;
  for (const p of proyectos) {
    if (
      p.estimatedPurchaseYear > currentYear ||
      (p.estimatedPurchaseYear === currentYear && p.estimatedPurchaseMonth > currentMonth)
    ) {
      await prisma.quoteProject.update({
        where: { id: p.id },
        data: { stage: "venta_futura" },
      });

      for (const q of p.quotes) {
        if (q.status === "vigente") {
          await prisma.quote.update({
            where: { id: q.id },
            data: { status: "venta_futura" },
          });
        }
      }

      console.log(`Migrado proyecto ${p.name} (ID: ${p.id}) a venta_futura`);
      count++;
    }
  }

  console.log(`Migración completada. ${count} proyectos actualizados.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
