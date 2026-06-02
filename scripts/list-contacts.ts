import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("=== TODOS LOS CONTACTOS EN BD ===");
  const contacts = await prisma.contact.findMany({
    include: {
      client: { select: { name: true } }
    }
  });
  console.log(JSON.stringify(contacts, null, 2));
}

main()
  .catch((e) => console.error(e))
  .finally(() => prisma.$disconnect());
