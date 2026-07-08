import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("Iniciando migración de estados de cotizaciones...");

  // 1. Update QuoteProject stages
  // preliminar -> vigente
  // aprobada -> compra_real
  
  const updatedProjectsVigente = await prisma.quoteProject.updateMany({
    where: { stage: "preliminar" },
    data: { stage: "vigente" },
  });
  console.log(`QuoteProject (preliminar -> vigente): ${updatedProjectsVigente.count} registros actualizados.`);

  const updatedProjectsCompraReal = await prisma.quoteProject.updateMany({
    where: { stage: "aprobada" },
    data: { stage: "compra_real" },
  });
  console.log(`QuoteProject (aprobada -> compra_real): ${updatedProjectsCompraReal.count} registros actualizados.`);

  // 2. Update Quote statuses
  // borrador, enviada, en_evaluacion -> vigente
  // aprobada -> compra_real
  
  const updatedQuotesVigente = await prisma.quote.updateMany({
    where: {
      status: {
        in: ["borrador", "enviada", "en_evaluacion"],
      },
    },
    data: { status: "vigente" },
  });
  console.log(`Quote (borrador/enviada/en_evaluacion -> vigente): ${updatedQuotesVigente.count} registros actualizados.`);

  const updatedQuotesCompraReal = await prisma.quote.updateMany({
    where: { status: "aprobada" },
    data: { status: "compra_real" },
  });
  console.log(`Quote (aprobada -> compra_real): ${updatedQuotesCompraReal.count} registros actualizados.`);

  console.log("Migración completada exitosamente.");
}

main()
  .catch((e) => {
    console.error("Error durante la migración:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
