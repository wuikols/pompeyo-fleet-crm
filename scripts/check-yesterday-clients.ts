import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  // Date range for 01-06-2026 in UTC, including some of 02-06-2026 to cover Chile timezone differences
  const start = new Date("2026-06-01T00:00:00.000Z");
  const end = new Date("2026-06-02T23:59:59.999Z");

  console.log(`Buscando clientes creados entre: ${start.toISOString()} y ${end.toISOString()}`);

  const clients = await prisma.client.findMany({
    where: {
      createdAt: {
        gte: start,
        lte: end,
      },
    },
    include: {
      contacts: true,
      creator: { select: { name: true, email: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  console.log(`\nSe encontraron ${clients.length} clientes:\n`);

  clients.forEach((client) => {
    console.log(`=========================================`);
    console.log(`CLIENTE: ${client.name}`);
    console.log(`RUT: ${client.rut}`);
    console.log(`Creado el: ${client.createdAt.toISOString()}`);
    console.log(`Cartera: ${client.portfolio}`);
    console.log(`Vendedor creador: ${client.creator?.name || "Sin asignar"} (${client.creator?.email || ""})`);
    console.log(`Contactos en BD (${client.contacts.length}):`);
    if (client.contacts.length === 0) {
      console.log(`  [SIN CONTACTOS EN BD]`);
    } else {
      client.contacts.forEach((contact) => {
        console.log(`  - Nombre: ${contact.name}`);
        console.log(`    Cargo: ${contact.role || "—"}`);
        console.log(`    Email: ${contact.email || "—"}`);
        console.log(`    Teléfono: ${contact.phone || "—"}`);
        console.log(`    Es Principal: ${contact.isPrimary ? "SÍ" : "NO"}`);
      });
    }
    console.log(`=========================================\n`);
  });
}

main()
  .catch((e) => console.error("Error running script:", e))
  .finally(() => prisma.$disconnect());
