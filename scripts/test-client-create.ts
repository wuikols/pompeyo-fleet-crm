import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("=== SIMULANDO CREACIÓN DE CLIENTE ===");
  
  const primaryContact = {
    name: "JUAN PEREZ TEST",
    email: "juan@dibco.cl",
    phone: "+56 9 1234 5678",
    role: "Gerente"
  };

  const contactsToCreate = [];
  if (primaryContact && primaryContact.name) {
    contactsToCreate.push({
      name: primaryContact.name.trim().toUpperCase(),
      email: primaryContact.email || "",
      phone: primaryContact.phone || null,
      role: primaryContact.role || null,
      isPrimary: true,
    });
  }

  const client = await prisma.client.create({
    data: {
      rut: "85.718.000-9", // Rut diferente para no chocar
      name: "DIBCO TEST S.A.",
      industry: "Manufactura",
      region: "Región Metropolitana de Santiago",
      provincia: "Santiago",
      comuna: "Pudahuel",
      contacts: {
        create: contactsToCreate,
      },
    },
    include: {
      contacts: true,
    }
  });

  console.log("Cliente creado:");
  console.log(JSON.stringify(client, null, 2));

  // Limpiar el test
  await prisma.contact.deleteMany({ where: { clientId: client.id } });
  await prisma.client.delete({ where: { id: client.id } });
  console.log("Test de creación limpiado correctamente.");
}

main()
  .catch((e) => console.error(e))
  .finally(() => prisma.$disconnect());
