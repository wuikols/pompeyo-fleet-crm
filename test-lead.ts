import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const newLead = await prisma.lead.create({
    data: {
      name: 'Referido de Prueba',
      email: 'prueba@referido.com',
      phone: '+56912345678',
      source: 'App Referidos',
      interest: 'Toyota Hilux 2026',
      message: 'Prueba de integración en tiempo real desde Supabase',
      status: 'Pendiente',
    }
  });
  console.log('Lead creado exitosamente:', newLead);
}

main()
  .catch(e => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
