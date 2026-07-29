import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();
async function main() {
  const role = await prisma.role.findUnique({
    where: { name: 'Jefatura' },
    include: {
      permissions: {
        include: { module: true }
      }
    }
  });
  if (!role) {
    console.log('No role Jefatura');
    return;
  }
  const configPerms = role.permissions.filter(p => p.module.key.startsWith('config_') && p.canView);
  console.log(configPerms.map(p => p.module.key));
}
main().finally(() => prisma.$disconnect());
