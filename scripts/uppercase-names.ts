import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("Migrando nombres a mayúsculas...\n");

  // Empresas (clientes)
  const clients = await prisma.client.findMany({ select: { id: true, name: true } });
  let clientsUpdated = 0;
  for (const c of clients) {
    const upper = c.name.trim().toUpperCase();
    if (upper !== c.name) {
      await prisma.client.update({ where: { id: c.id }, data: { name: upper } });
      console.log(`  Cliente: "${c.name}" → "${upper}"`);
      clientsUpdated++;
    }
  }
  console.log(`\n✓ ${clientsUpdated} de ${clients.length} empresas actualizadas.\n`);

  // Contactos
  const contacts = await prisma.contact.findMany({ select: { id: true, name: true } });
  let contactsUpdated = 0;
  for (const c of contacts) {
    const upper = c.name.trim().toUpperCase();
    if (upper !== c.name) {
      await prisma.contact.update({ where: { id: c.id }, data: { name: upper } });
      contactsUpdated++;
    }
  }
  console.log(`✓ ${contactsUpdated} de ${contacts.length} contactos actualizados.\n`);

  console.log("Migración completada.");
}

main()
  .catch((e) => {
    console.error("Error durante la migración:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
