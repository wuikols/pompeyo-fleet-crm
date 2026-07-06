/**
 * Recuperación de datos Neon → Supabase.
 *
 * Copia TODAS las tablas de negocio desde Neon (origen) hacia Supabase (destino),
 * reemplazando lo que haya en Supabase. Omite el catálogo `Vehicle` (81k filas, ya
 * sembrado en Supabase y costoso de transferir desde Neon).
 *
 * Estrategia: dentro de una sola transacción contra Supabase se desactivan las
 * comprobaciones de FK (`session_replication_role = replica`), se vacían las tablas
 * y se reinsertan los registros leídos de Neon. Así no importa el orden de FKs ni
 * los PKs compuestos.
 *
 * Requisitos:
 *   - DIRECT_URL en .env apuntando a Supabase (session pooler 5432).
 *   - Neon accesible (cuota de transferencia liberada). Si Neon devuelve el error
 *     de cuota, el script aborta ANTES de tocar Supabase.
 *
 * Uso:  npx tsx scripts/recover-from-neon.ts
 */
import { PrismaClient } from "@prisma/client";

const NEON_URL =
  process.env.NEON_URL ||
  "postgresql://neondb_owner:npg_SteN90skLjwq@ep-rough-rain-api3scus.c-7.us-east-1.aws.neon.tech/neondb?sslmode=require";

// Orden padres → hijos (solo relevante para createMany; el delete corre con FK off).
// `vehicle` se omite a propósito.
const MODELS = [
  "user", "portfolio", "dropdownOption", "role", "appModule",
  "rolePermission", "userPermission", "aiChatConfig", "quoteCounter",
  "vehicleEquipment", "vehiclePriceList",
  "client", "contact", "opportunity", "activity", "clientFile",
  "changeLog", "scheduleItem",
  "quoteProject", "quote", "quoteVehicle", "minuta", "purchaseOrder", "salesNote",
  "agreement", "clientAgreement", "agreementVisibility",
  "notification", "loginEvent", "supportTicket", "clientChangeRequest",
  "deletionRequest", "assignmentBatch", "assignmentHistory",
] as const;

async function main() {
  const src = new PrismaClient({ datasources: { db: { url: NEON_URL } } });
  const dst = new PrismaClient(); // usa DIRECT_URL/DATABASE_URL de .env (Supabase)

  // ── 1) Leer todo desde Neon (aborta si la cuota sigue bloqueada) ──
  console.log("Leyendo datos desde Neon…");
  const data: Record<string, any[]> = {};
  for (const m of MODELS) {
    try {
      data[m] = await (src as any)[m].findMany();
      console.log(`  Neon ${m}: ${data[m].length}`);
    } catch (e: any) {
      const msg = (e?.message || "").split("\n").filter(Boolean).pop();
      console.error(`\n❌ No se pudo leer ${m} desde Neon: ${msg}`);
      console.error("Abortado SIN modificar Supabase. (¿Cuota de Neon aún bloqueada?)");
      await src.$disconnect(); await dst.$disconnect();
      process.exit(1);
    }
  }

  const total = Object.values(data).reduce((a, r) => a + r.length, 0);
  console.log(`\nTotal de registros leídos de Neon: ${total}`);

  // ── 2) Reescribir Supabase con FK desactivadas, dentro de una transacción ──
  console.log("Reescribiendo Supabase (FK desactivadas dentro de la transacción)…");
  await dst.$transaction(async (tx) => {
    await tx.$executeRawUnsafe("SET session_replication_role = replica");
    // vaciar (orden inverso, aunque con FK off no importa)
    for (const m of [...MODELS].reverse()) {
      await (tx as any)[m].deleteMany({});
    }
    // reinsertar
    for (const m of MODELS) {
      if (data[m].length) {
        await (tx as any)[m].createMany({ data: data[m], skipDuplicates: true });
        console.log(`  Supabase ${m}: +${data[m].length}`);
      }
    }
    await tx.$executeRawUnsafe("SET session_replication_role = DEFAULT");
  }, { timeout: 300000, maxWait: 30000 });

  // ── 3) Verificación rápida ──
  const [clients, quoteProjects, quotes, users] = await Promise.all([
    dst.client.count(), dst.quoteProject.count(), dst.quote.count(), dst.user.count(),
  ]);
  console.log(`\n✅ Recuperación completa. Supabase ahora: clients=${clients}, quoteProjects=${quoteProjects}, quotes=${quotes}, users=${users}`);

  await src.$disconnect();
  await dst.$disconnect();
}

main().catch((e) => { console.error("Error en recuperación:", e); process.exit(1); });
