import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function runInBatches<T>(items: T[], batchSize: number, fn: (item: T) => Promise<any>) {
  for (let i = 0; i < items.length; i += batchSize) {
    const batch = items.slice(i, i + batchSize);
    await Promise.all(batch.map(fn));
  }
}

async function main() {
  console.log("==> Iniciando migración de carteras (BATCHING E IDEMPOTENTE) a ejecutivo responsable y convenios...");

  const users = await prisma.user.findMany({ select: { id: true, role: true } });
  if (users.length === 0) {
    console.error("No hay usuarios en la base de datos para registrar los traspasos.");
    process.exit(1);
  }

  const fallbackAdmin = users.find(u => u.role === "Administrador" || u.role === "Jefatura") ?? users[0];
  console.log(`Autor de logs por defecto: User ID ${fallbackAdmin.id} (${fallbackAdmin.role})`);

  const portfolios = await prisma.portfolio.findMany();
  console.log(`Se encontraron ${portfolios.length} carteras para migrar.`);

  for (const port of portfolios) {
    console.log(`\nProcesando cartera: "${port.name}" (Propietario: ${port.ownerId || "Ninguno"})`);

    const agreement = await prisma.agreement.upsert({
      where: { name: port.name },
      update: {},
      create: {
        name: port.name,
        description: `Convenio migrado desde la cartera "${port.name}" de la región ${port.region}`,
        status: "Activo",
      },
    });
    console.log(`  ✓ Convenio creado/verificado: "${agreement.name}" (ID: ${agreement.id})`);

    if (port.ownerId) {
      await prisma.agreementVisibility.upsert({
        where: {
          agreementId_userId: {
            agreementId: agreement.id,
            userId: port.ownerId,
          },
        },
        update: {},
        create: {
          agreementId: agreement.id,
          userId: port.ownerId,
        },
      });
      console.log(`  ✓ Visibilidad del convenio otorgada al ejecutivo responsable ID ${port.ownerId}`);
    }

    const clients = await prisma.client.findMany({
      where: { portfolio: port.name },
    });
    console.log(`  ✓ Encontrados ${clients.length} clientes bajo esta cartera.`);

    const stats = { updated: 0, linked: 0, history: 0 };

    await runInBatches(clients, 5, async (client) => {
      if (port.ownerId) {
        if (client.ownerId !== port.ownerId) {
          await prisma.client.update({
            where: { id: client.id },
            data: { ownerId: port.ownerId },
          });
          stats.updated++;
        }

        const existingHistory = await prisma.assignmentHistory.findFirst({
          where: {
            clientId: client.id,
            newOwnerId: port.ownerId,
            reason: "Migración inicial del sistema de carteras a ejecutivo responsable",
          },
        });

        if (!existingHistory) {
          await prisma.assignmentHistory.create({
            data: {
              clientId: client.id,
              previousOwnerId: null,
              newOwnerId: port.ownerId,
              changedById: fallbackAdmin.id,
              reason: "Migración inicial del sistema de carteras a ejecutivo responsable",
              type: "DEFINITIVE",
            },
          });
          stats.history++;
        }
      }

      const existingLink = await prisma.clientAgreement.findUnique({
        where: {
          clientId_agreementId: {
            clientId: client.id,
            agreementId: agreement.id,
          },
        },
      });

      if (!existingLink) {
        await prisma.clientAgreement.create({
          data: {
            clientId: client.id,
            agreementId: agreement.id,
          },
        });
        stats.linked++;
      }
    });

    console.log(`  ✓ Resultados de la cartera "${port.name}":`);
    console.log(`    - Asignaciones de ejecutivo nuevas: ${stats.updated}`);
    console.log(`    - Convenios vinculados nuevos: ${stats.linked}`);
    console.log(`    - Traza de historial de auditoría nueva: ${stats.history}`);
  }

  // 6. Manejar clientes que tengan cartera "Sin asignar" o no listada
  const orphanClients = await prisma.client.findMany({
    where: {
      portfolio: "Sin asignar",
    },
  });

  if (orphanClients.length > 0) {
    console.log(`\nProcesando ${orphanClients.length} clientes sin cartera asignada...`);
    console.log("  ✓ Clientes dejados como 'Huérfanos' (ownerId = null, sin convenio).");
  }

  console.log("\n==> Migración completada exitosamente.");
}

main()
  .catch((e) => {
    console.error("Error durante la migración:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
