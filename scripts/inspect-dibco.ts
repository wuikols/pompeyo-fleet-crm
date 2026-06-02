import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("Buscando cliente Dibco S.A. en la base de datos...");

  const clients = await prisma.client.findMany({
    where: {
      name: {
        contains: "Dibco",
        mode: "insensitive"
      }
    },
    include: {
      contacts: true,
      creator: { select: { name: true, email: true } }
    }
  });

  console.log(`Se encontraron ${clients.length} clientes que coinciden:`);
  console.log(JSON.stringify(clients, null, 2));
}

main()
  .catch((e) => console.error(e))
  .finally(() => prisma.$disconnect());
