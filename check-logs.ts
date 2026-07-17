import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

async function main() {
  const logs = await prisma.webhookLog.findMany({
    orderBy: { createdAt: 'desc' },
    take: 5
  });

  for (const log of logs) {
    console.log(`--- Log ${log.id} (${log.createdAt}) ---`);
    console.log(`Status: ${log.status}`);
    console.log(`Payload snippet: ${log.payload?.substring(0, 300)}`);
  }
}

main().finally(() => prisma.$disconnect());
