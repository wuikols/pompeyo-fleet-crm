import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

// Migración de tipos de gestión (ScheduleItem) al nuevo set reducido:
//   Reunión Terreno · Reunión Sucursal · Reunión OnLine · "Llamada, WP, Mail" · Otro
// Los tipos renombrados van a su equivalente; los eliminados sin equivalente van a "Otro".
const SCHEDULE_TYPE_MAP: Record<string, string> = {
  "Reunión en sucursal": "Reunión Sucursal",
  "Reunión en piso":     "Reunión Sucursal",
  "Reunión en terreno":  "Reunión Terreno",
  "Visita a terreno":    "Reunión Terreno",
  "Reunión Online":      "Reunión OnLine",
  "Llamada":             "Llamada, WP, Mail",
  "Correo":              "Llamada, WP, Mail",
  "Envío de cotización": "Otro",
  "Seguimiento de OC":   "Otro",
  "Entrega de Vehículo": "Otro",
  "Firma de Contrato":   "Otro",
};

async function main() {
  for (const [from, to] of Object.entries(SCHEDULE_TYPE_MAP)) {
    const r = await prisma.scheduleItem.updateMany({ where: { type: from }, data: { type: to } });
    if (r.count > 0) console.log(`ScheduleItem: "${from}" → "${to}" (${r.count})`);
  }

  // Interacciones (Activity): "Cita en Piso" pasa a llamarse "Cita en Sucursal"
  const a = await prisma.activity.updateMany({ where: { type: "Cita en Piso" }, data: { type: "Cita en Sucursal" } });
  if (a.count > 0) console.log(`Activity: "Cita en Piso" → "Cita en Sucursal" (${a.count})`);

  console.log("Migración de tipos de gestión completada.");
}

main()
  .catch(e => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
