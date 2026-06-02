import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("=== SOLICITUDES DE CAMBIO PENDIENTES ===");
  const requests = await prisma.clientChangeRequest.findMany({
    include: {
      client: { select: { name: true } }
    }
  });
  console.log(JSON.stringify(requests, null, 2));
}

main()
  .catch((e) => console.error(e))
  .finally(() => prisma.$disconnect());
