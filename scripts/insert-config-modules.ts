import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();
async function main() {
  const configModules = [
    { key: 'config_integraciones', label: 'Config. Integraciones', order: 101 },
    { key: 'config_catalogos', label: 'Config. Catálogos', order: 102 },
    { key: 'config_usuarios', label: 'Config. Usuarios', order: 103 },
    { key: 'config_carteras', label: 'Config. Canales de ingreso', order: 104 },
    { key: 'config_precios', label: 'Config. Precios de Lista', order: 105 },
    { key: 'config_homologacion', label: 'Config. Rendim. y Emisiones', order: 106 },
    { key: 'config_solicitudes', label: 'Config. Solicitudes', order: 107 },
    { key: 'config_ia', label: 'Config. Asistente IA', order: 108 },
    { key: 'config_permisos', label: 'Config. Permisos', order: 109 },
    { key: 'config_soporte', label: 'Config. Tickets de Soporte', order: 110 },
  ];

  for (const mod of configModules) {
    await prisma.appModule.upsert({
      where: { key: mod.key },
      update: { label: mod.label },
      create: { key: mod.key, label: mod.label, isSystem: true, order: mod.order }
    });
  }
  console.log('Config modules inserted.');
}
main().finally(() => prisma.$disconnect());
