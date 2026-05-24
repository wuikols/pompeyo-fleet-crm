import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createNotification } from "@/lib/notifications";

/**
 * Cron de notificaciones programadas.
 * Dispara:
 *  - Recordatorios de agendamientos próximos (según prefs scheduleReminderDays del usuario)
 *  - Avisos de agendamientos vencidos (no marcados como completados)
 *
 * Se ejecuta vía Vercel Cron (vercel.json) cada hora.
 * Idempotente: cada ScheduleItem solo genera UN recordatorio y UN aviso vencido
 * (rastreado por entityType=schedule + entityId + type específico).
 */
export async function GET(request: Request) {
  // Autenticación simple para Vercel Cron
  const authHeader = request.headers.get("authorization");
  const cronSecret = process.env.CRON_SECRET;
  if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
    // Si no hay secret configurado, permitir (modo dev)
    if (cronSecret) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let remindersCreated = 0;
  let overdueCreated = 0;

  try {
    // Cargar todos los agendamientos futuros próximos (hasta 30 días) y los recientes vencidos (últimos 7)
    const startWindow = new Date(today); startWindow.setDate(startWindow.getDate() - 7);
    const endWindow   = new Date(today); endWindow.setDate(endWindow.getDate() + 30);
    const startStr = startWindow.toISOString().slice(0, 10);
    const endStr   = endWindow.toISOString().slice(0, 10);

    const items = await prisma.scheduleItem.findMany({
      where: { date: { gte: startStr, lte: endStr } },
      include: { client: { select: { id: true, name: true, creatorId: true } } },
    });

    // Cargar prefs de los creators afectados
    const creatorIds = Array.from(new Set(items.map(i => i.client?.creatorId).filter(Boolean) as string[]));
    const users = await prisma.user.findMany({
      where: { id: { in: creatorIds } },
      select: { id: true, notificationPrefs: true },
    });
    const prefsByUser: Record<string, { scheduleReminder: boolean; scheduleReminderDays: number; scheduleOverdue: boolean }> = {};
    for (const u of users) {
      let p: any = {};
      try { p = u.notificationPrefs ? JSON.parse(u.notificationPrefs) : {}; } catch {}
      prefsByUser[u.id] = {
        scheduleReminder: p.scheduleReminder !== false,
        scheduleReminderDays: typeof p.scheduleReminderDays === "number" ? p.scheduleReminderDays : 1,
        scheduleOverdue: p.scheduleOverdue !== false,
      };
    }

    // Set de notificaciones ya emitidas (idempotencia)
    const existing = await prisma.notification.findMany({
      where: {
        entityType: "schedule",
        entityId: { in: items.map(i => i.id) },
        type: { in: ["schedule_reminder", "schedule_overdue"] },
      },
      select: { entityId: true, type: true, userId: true },
    });
    const existingKey = new Set(existing.map(n => `${n.userId}|${n.entityId}|${n.type}`));

    for (const item of items) {
      const userId = item.client?.creatorId;
      if (!userId) continue;
      const prefs = prefsByUser[userId];
      if (!prefs) continue;

      const itemDate = new Date(item.date + "T" + (item.time || "09:00") + ":00");
      const itemDay  = new Date(itemDate.getFullYear(), itemDate.getMonth(), itemDate.getDate());
      const diffDays = Math.round((itemDay.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

      // Recordatorio: si scheduleReminder activo y diffDays === scheduleReminderDays
      if (prefs.scheduleReminder && diffDays === prefs.scheduleReminderDays) {
        const key = `${userId}|${item.id}|schedule_reminder`;
        if (!existingKey.has(key)) {
          await createNotification({
            userId,
            type: "schedule_reminder",
            title: `Recordatorio: ${item.type} en ${diffDays === 0 ? "hoy" : diffDays === 1 ? "1 día" : diffDays + " días"}`,
            description: `${item.client?.name || "Cliente"} — ${item.date}${item.time ? " " + item.time : ""} · ${item.description.slice(0, 100)}`,
            link: `/clientes/${item.clientId}`,
            entityType: "schedule",
            entityId: item.id,
          });
          remindersCreated++;
        }
      }

      // Vencido: pasó la fecha y aún no se generó aviso
      if (prefs.scheduleOverdue && diffDays < 0) {
        const key = `${userId}|${item.id}|schedule_overdue`;
        if (!existingKey.has(key)) {
          await createNotification({
            userId,
            type: "schedule_overdue",
            title: `Agendamiento vencido: ${item.type}`,
            description: `${item.client?.name || "Cliente"} — Vencido el ${item.date}. ${item.description.slice(0, 100)}`,
            link: `/clientes/${item.clientId}`,
            entityType: "schedule",
            entityId: item.id,
          });
          overdueCreated++;
        }
      }
    }

    return NextResponse.json({ success: true, remindersCreated, overdueCreated, scanned: items.length });
  } catch (e: any) {
    console.error("Error en cron de notificaciones:", e);
    return NextResponse.json({ error: "Error interno", detail: e?.message }, { status: 500 });
  }
}
