import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

// Migración: la etapa NEGOCIACION desaparece del embudo.
//  - Con cotización en borrador o vigente (enviada) → COTIZACION_ENVIADA
//  - Sin cotización viva → PROSPECTO (Nuevos Clientes Ingresados)
async function main() {
  const opps = await prisma.opportunity.findMany({
    where: { stage: "NEGOCIACION" },
    include: {
      client: {
        include: {
          quoteProjects: {
            where: { stage: { in: ["preliminar", "compra_real"] } },
            include: { quotes: { select: { status: true } } },
          },
        },
      },
    },
  });

  console.log(`Oportunidades en NEGOCIACION: ${opps.length}`);

  let toQuote = 0;
  let toProspect = 0;

  for (const opp of opps) {
    const hasLiveQuote = (opp.client?.quoteProjects ?? []).some(p =>
      p.quotes.some(q => q.status === "borrador" || q.status === "enviada")
    );

    if (hasLiveQuote) {
      await prisma.opportunity.update({
        where: { id: opp.id },
        data: { stage: "COTIZACION_ENVIADA", probability: 60 },
      });
      toQuote++;
    } else {
      await prisma.opportunity.update({
        where: { id: opp.id },
        data: { stage: "PROSPECTO", probability: 10 },
      });
      toProspect++;
    }
  }

  console.log(`→ COTIZACION_ENVIADA (Cotizaciones Generadas): ${toQuote}`);
  console.log(`→ PROSPECTO (Nuevos Clientes Ingresados): ${toProspect}`);
}

main()
  .catch(e => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
