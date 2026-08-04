import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  await prisma.appModule.upsert({
    where: { key: "config_metas" },
    update: {},
    create: {
      key: "config_metas",
      label: "Cfg: Metas Mensuales",
      icon: "Target",
      order: 25,
      description: "Configuración de metas comerciales",
      isActive: true
    }
  });
  console.log("Módulo config_metas insertado exitosamente");
}

main().catch(console.error).finally(() => prisma.$disconnect());
