/**
 * Migración única: hashea con bcrypt todas las contraseñas en texto plano.
 * Ejecutar: npx tsx scripts/migrate-passwords.ts
 * Seguro de re-ejecutar: solo toca contraseñas que aún no están hasheadas.
 */
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const users = await prisma.user.findMany({
    select: { id: true, email: true, name: true, password: true },
  });

  const pending = users.filter((u) => !u.password.startsWith("$2"));

  if (pending.length === 0) {
    console.log("✅ Todas las contraseñas ya están hasheadas. Nada que hacer.");
    return;
  }

  console.log(`🔐 Migrando ${pending.length} contraseña(s)...\n`);

  for (const user of pending) {
    const hashed = await bcrypt.hash(user.password, 10);
    await prisma.user.update({
      where: { id: user.id },
      data: { password: hashed },
    });
    console.log(`  ✔ ${user.email} (${user.name})`);
  }

  console.log(`\n✅ Migración completada. ${pending.length} contraseña(s) hasheada(s).`);
}

main()
  .catch((e) => {
    console.error("❌ Error en migración:", e.message);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
