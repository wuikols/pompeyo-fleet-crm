import { PrismaClient } from '@prisma/client';
import dotenv from 'dotenv';
dotenv.config();

const prisma = new PrismaClient();

async function main() {
  const projectRef = "mkuhsyvobyfeincoqksv";
  const serviceKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1rdWhzeXZvYnlmZWluY29xa3N2Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc4NDIxODM1MCwiZXhwIjoyMDk5Nzk0MzUwfQ.HghRajyztSSDoyiU2lbSqWX9V9sTnJtYPxOuVfYljpc";

  console.log("Fetching current referrals from Supabase...");
  let res = await fetch(`https://${projectRef}.supabase.co/rest/v1/referrals?select=id`, {
    headers: {
      "apikey": serviceKey,
      "Authorization": `Bearer ${serviceKey}`,
      "Content-Type": "application/json"
    }
  });

  if (!res.ok) {
    throw new Error(`Failed to fetch from Supabase: ${await res.text()}`);
  }

  const supabaseReferrals = await res.json();
  const supabaseIds = new Set(supabaseReferrals.map((r: any) => r.id));
  console.log(`Found ${supabaseIds.size} referrals in Supabase.`);

  console.log("Fetching referrals from CRM database...");
  const crmLeads = await prisma.lead.findMany({
    where: { 
      source: "App Referidos",
      externalId: { not: null }
    }
  });

  console.log(`Found ${crmLeads.length} referrals in CRM.`);

  let deletedCount = 0;
  for (const lead of crmLeads) {
    if (!supabaseIds.has(lead.externalId)) {
      console.log(`Deleting lead ID ${lead.id} (External ID: ${lead.externalId}) because it's no longer in Supabase...`);
      await prisma.lead.delete({
        where: { id: lead.id }
      });
      deletedCount++;
    }
  }

  console.log(`Cleanup complete. Deleted ${deletedCount} leads from CRM.`);
}

main().finally(() => prisma.$disconnect());
