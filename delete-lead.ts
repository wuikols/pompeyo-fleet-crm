import { PrismaClient } from '@prisma/client'
const prisma = new PrismaClient()

async function main() {
  const leads = await prisma.lead.findMany({
    where: {
      name: { contains: "prueba api", mode: "insensitive" }
    }
  })
  
  if (leads.length === 0) {
    console.log("No leads found matching 'prueba api'")
    return
  }

  for (const lead of leads) {
    await prisma.lead.delete({
      where: { id: lead.id }
    })
    console.log(`Deleted lead: ${lead.name} (${lead.id})`)
  }
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect())
