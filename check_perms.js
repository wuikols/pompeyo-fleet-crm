const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function check() {
  const modules = await prisma.appModule.findMany();
  console.log('Modules:', modules.map(m => m.key).join(', '));

  const role = await prisma.role.findFirst({ where: { name: 'Jefatura' } });
  if (role) {
    const perms = await prisma.rolePermission.findMany({
      where: { roleId: role.id },
      include: { module: true }
    });
    console.log('\nJefatura Permissions:');
    for (const p of perms) {
      console.log(`- ${p.module.key}: view=${p.canView}, edit=${p.canEdit}, create=${p.canCreate}`);
    }
  } else {
    console.log('Role Jefatura not found');
  }
}

check().catch(console.error).finally(() => prisma.$disconnect());
