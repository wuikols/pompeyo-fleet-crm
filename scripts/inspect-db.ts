import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const users = await prisma.user.findMany({
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      rut: true,
      branch: true,
      position: true,
      costCenter: true,
      phone: true,
      status: true,
      canReassignPortfolios: true,
      canApproveDeletions: true,
      canExportData: true,
      canManageUsers: true,
    },
    orderBy: { createdAt: "asc" },
  });
  console.log("=== USERS ===");
  console.log(JSON.stringify(users, null, 2));

  const clients = await prisma.client.findMany({
    include: { contacts: true, creator: { select: { name: true, email: true } } },
    orderBy: { createdAt: "asc" },
  });
  console.log("=== CLIENTS ===");
  console.log(JSON.stringify(clients, null, 2));

  const portfolios = await prisma.portfolio.findMany();
  console.log("=== PORTFOLIOS ===");
  console.log(JSON.stringify(portfolios, null, 2));

  const dropdowns = await prisma.dropdownOption.findMany({ orderBy: [{ type: "asc" }, { value: "asc" }] });
  console.log("=== DROPDOWN OPTIONS ===");
  console.log(JSON.stringify(dropdowns, null, 2));

  const counts = {
    users: await prisma.user.count(),
    clients: await prisma.client.count(),
    contacts: await prisma.contact.count(),
    portfolios: await prisma.portfolio.count(),
    opportunities: await prisma.opportunity.count(),
    activities: await prisma.activity.count(),
    quoteProjects: await prisma.quoteProject.count(),
    minutas: await prisma.minuta.count(),
    purchaseOrders: await prisma.purchaseOrder.count(),
    salesNotes: await prisma.salesNote.count(),
    vehicles: await prisma.vehicle.count(),
    vehicleEquipments: await prisma.vehicleEquipment.count(),
    dropdownOptions: await prisma.dropdownOption.count(),
  };
  console.log("=== COUNTS ===");
  console.log(JSON.stringify(counts, null, 2));
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
