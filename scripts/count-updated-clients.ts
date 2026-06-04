import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();

async function run() {
  const count = await prisma.client.count({
    where: {
      NOT: { ownerId: null }
    }
  });
  const historyCount = await prisma.assignmentHistory.count();
  const agreementCount = await prisma.agreement.count();
  const clientAgreementCount = await prisma.clientAgreement.count();

  console.log("=== PROGRESS REPORT ===");
  console.log("Clients with ownerId:", count);
  console.log("AssignmentHistory count:", historyCount);
  console.log("Agreement count:", agreementCount);
  console.log("ClientAgreement count:", clientAgreementCount);
}

run().finally(() => prisma.$disconnect());
