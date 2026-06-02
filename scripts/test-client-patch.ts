import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const id = "62206178-ef99-42ab-af89-d8be972a692f"; // DIBCO S.A.
  console.log(`=== SIMULANDO PATCH PARA CLIENTE ID ${id} ===`);

  const payload = {
    primaryContact: {
      name: "CARLOS MENDOZA",
      email: "carlos.mendoza@dibco.cl",
      phone: "+56 9 1234 5678",
      role: "Gerente"
    },
    additionalContacts: []
  };

  const actorUserId = "u3"; // Maykol Ardiles (Admin)
  const actor = await prisma.user.findUnique({ where: { id: actorUserId } });
  console.log(`Actor: ${actor?.name} (Rol: ${actor?.role})`);

  // Ejecutar lógica de PATCH
  const client = await prisma.client.findUnique({ where: { id } });
  if (!client) {
    console.log("Cliente no encontrado.");
    return;
  }

  // 1. Transaction
  const updatedClient = await prisma.$transaction(async (tx) => {
    // Si vienen contactos
    if (payload.primaryContact !== undefined || payload.additionalContacts !== undefined) {
      await tx.contact.deleteMany({
        where: { clientId: id },
      });

      const contactsToCreate = [];
      if (payload.primaryContact && payload.primaryContact.name) {
        contactsToCreate.push({
          name: payload.primaryContact.name,
          email: payload.primaryContact.email || "",
          phone: payload.primaryContact.phone || null,
          role: payload.primaryContact.role || null,
          isPrimary: true,
          clientId: id,
        });
      }

      if (Array.isArray(payload.additionalContacts)) {
        for (const contact of payload.additionalContacts) {
          if (contact && contact.name) {
            contactsToCreate.push({
              name: contact.name,
              email: contact.email || "",
              phone: contact.phone || null,
              role: contact.role || null,
              isPrimary: false,
              clientId: id,
            });
          }
        }
      }

      if (contactsToCreate.length > 0) {
        await tx.contact.createMany({
          data: contactsToCreate,
        });
      }
    }

    return tx.client.findUnique({
      where: { id },
      include: { contacts: true }
    });
  });

  console.log("Cliente actualizado:");
  console.log(JSON.stringify(updatedClient, null, 2));
}

main()
  .catch((e) => console.error(e))
  .finally(() => prisma.$disconnect());
