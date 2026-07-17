import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

async function main() {
  console.log("Fetching triggers for referrals table...");
  const triggers: any[] = await prisma.$queryRaw`
    SELECT 
      event_object_table AS table_name,
      trigger_name,
      event_manipulation AS event,
      action_statement AS definition
    FROM information_schema.triggers
    WHERE event_object_table = 'referrals';
  `;

  console.log(JSON.stringify(triggers, null, 2));
}

main().finally(() => prisma.$disconnect());
