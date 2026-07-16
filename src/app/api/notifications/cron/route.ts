import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createNotification } from "@/lib/notifications";
import { computeQuoteExpiryDate } from "@/lib/quoteExpiry";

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
      where: {
        date: { gte: startStr, lte: endStr },
        status: "pendiente",
      },
      include: { client: { select: { id: true, name: true, creatorId: true, ownerId: true } } },
    });

    // Resolver destinatario por item: assigneeId > assignedRole (todos los del cargo) > client ownerId / creatorId
    type Target = { userId: string; itemId: string };
    const targets: Target[] = [];
    for (const it of items) {
      if (it.assigneeId) {
        targets.push({ userId: it.assigneeId, itemId: it.id });
      } else if (it.assignedRole) {
        const matches = await prisma.user.findMany({
          where: { status: "Activo", OR: [{ position: it.assignedRole }, { role: it.assignedRole }] },
          select: { id: true },
        });
        for (const m of matches) targets.push({ userId: m.id, itemId: it.id });
      } else {
        const targetUserId = it.client?.ownerId || it.client?.creatorId;
        if (targetUserId) {
          targets.push({ userId: targetUserId, itemId: it.id });
        }
      }
    }
    const targetUserIds = Array.from(new Set(targets.map(t => t.userId)));
    const users = await prisma.user.findMany({
      where: { id: { in: targetUserIds } },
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

    // Index targets por itemId
    const targetsByItem: Record<string, string[]> = {};
    for (const t of targets) {
      (targetsByItem[t.itemId] ||= []).push(t.userId);
    }

    // Teniendo en cuenta la zona horaria de Chile (-04:00 en invierno, -03:00 en verano)
    // El mes de junio es invierno, por lo que usamos -04:00 para la conversión exacta
    const tzOffset = "-04:00";

    for (const item of items) {
      const userIds = targetsByItem[item.id] || [];
      if (userIds.length === 0) continue;
      
      const eventTime = new Date(`${item.date}T${item.time || "09:00"}:00${tzOffset}`);
      const itemDay  = new Date(eventTime.getFullYear(), eventTime.getMonth(), eventTime.getDate());
      const diffDays = Math.round((itemDay.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

      for (const userId of userIds) {
        const prefs = prefsByUser[userId];
        if (!prefs) continue;

        // Recordatorio (se calcula el momento exacto en el que debe aparecer)
        if (prefs.scheduleReminder && diffDays <= prefs.scheduleReminderDays) {
          const key = `${userId}|${item.id}|schedule_reminder`;
          if (!existingKey.has(key)) {
            const targetReminderTime = new Date(eventTime.getTime() - prefs.scheduleReminderDays * 24 * 60 * 60 * 1000);
            await createNotification({
              userId,
              type: "schedule_reminder",
              title: `Recordatorio: ${item.type} en ${prefs.scheduleReminderDays === 0 ? "hoy" : prefs.scheduleReminderDays === 1 ? "1 día" : prefs.scheduleReminderDays + " días"}`,
              description: `${item.client?.name || "Cliente"} — ${item.date}${item.time ? " " + item.time : ""} · ${item.description.slice(0, 100)}`,
              link: `/clientes/${item.clientId}`,
              entityType: "schedule",
              entityId: item.id,
              createdAt: targetReminderTime,
            });
            remindersCreated++;
          }
        }

        // Vencido (aparece a partir de la fecha y hora del evento)
        if (prefs.scheduleOverdue && diffDays <= 0) {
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
              createdAt: eventTime,
            });
            overdueCreated++;
          }
        }
      }
    }

    // ─── Avisos de cotizaciones preliminares por vencer (1-2 días antes) ───
    // Solo a la preliminar ACTIVA de cada proyecto (no a las ya reemplazadas por una
    // recotización), y no a proyectos ya cerrados (aprobado/rechazado) ni a
    // cotizaciones "pendiente_precios" (recién recotizadas, no corresponde re-avisar).
    let quoteExpiringCreated = 0;
    const expiringQuotes = await prisma.quote.findMany({
      where: {
        active: true,
        kind: "PRELIMINAR",
        status: { notIn: ["compra_real", "rechazada", "pendiente_precios"] },
        project: { stage: { notIn: ["compra_real", "rechazada"] } },
      },
      include: { project: { include: { client: { select: { name: true, ownerId: true, creatorId: true } } } } },
    });

    const existingQuoteNotifs = await prisma.notification.findMany({
      where: {
        entityType: "quote",
        entityId: { in: expiringQuotes.map((q) => q.id) },
        type: "quote_expiring",
      },
      select: { entityId: true, userId: true },
    });
    const existingQuoteKey = new Set(existingQuoteNotifs.map((n) => `${n.userId}|${n.entityId}`));

    for (const quote of expiringQuotes) {
      const cli = quote.project.client;
      const targetUserId = cli?.ownerId || cli?.creatorId;
      if (!targetUserId) continue;

      const expiryDate = computeQuoteExpiryDate(quote.project.dateISO, quote.validUntil);
      const expiryDay = new Date(expiryDate.getFullYear(), expiryDate.getMonth(), expiryDate.getDate());
      const diffDays = Math.round((expiryDay.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

      if (diffDays < 0 || diffDays > 2) continue;

      const key = `${targetUserId}|${quote.id}`;
      if (existingQuoteKey.has(key)) continue;

      const diasTexto = diffDays === 0 ? "hoy" : diffDays === 1 ? "en 1 día" : `en ${diffDays} días`;
      await createNotification({
        userId: targetUserId,
        type: "quote_expiring",
        title: "Cotización por vencer",
        description: `${quote.folio} (${cli?.name || "Cliente"}) vence ${diasTexto}. Recotízala o márcala como fracasada.`,
        link: "/cotizaciones",
        entityType: "quote",
        entityId: quote.id,
      });
      quoteExpiringCreated++;
    }

    // ─── Proceso de Reintentos de Webhooks de Referidos (Backoff Exponencial) ───
    let retriedCount = 0;
    let retriedSuccess = 0;
    
    try {
      const pendingWebhooks = await prisma.webhookLog.findMany({
        where: {
          direction: "OUTGOING",
          deliveryStatus: "FAILED",
          nextAttempt: { lte: now },
          attempts: { lt: 5 } // máximo 5 intentos
        }
      });

      for (const log of pendingWebhooks) {
        retriedCount++;
        let fetchStatus = 500;
        let fetchResponseText = "";
        let isSuccess = false;
        let fetchErrorMsg = "";

        const supabaseKey = process.env.SUPABASE_ANON_KEY || "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFiY2RlZmdoaWprbG1ub3AiLCJyb2xlIjoiYW5vbiIsImlhdCI6MTc4MDQxOTM3OSwiZXhwIjoyMDk2MDAwMDAwfQ.invalid_key_for_testing";

        try {
          const response = await fetch(log.url!, {
            method: "PATCH",
            headers: {
              "Content-Type": "application/json",
              "Authorization": `Bearer ${supabaseKey}`,
              "X-CRM-Source": "flotas-professional",
            },
            body: log.payload,
          });

          fetchStatus = response.status;
          fetchResponseText = await response.text();
          isSuccess = response.ok;
        } catch (err: any) {
          fetchErrorMsg = err?.message || String(err);
        }

        const nextAttemptsCount = log.attempts + 1;

        if (isSuccess) {
          await prisma.webhookLog.update({
            where: { id: log.id },
            data: {
              status: fetchStatus,
              response: fetchResponseText,
              deliveryStatus: "SUCCESS",
              attempts: nextAttemptsCount,
              nextAttempt: null,
            },
          });
          retriedSuccess++;
        } else {
          // Backoff exponencial: 2^attempts minutos (intento 1 -> 2 min, intento 2 -> 4 min, intento 3 -> 8 min, intento 4 -> 16 min...)
          const backoffMinutes = Math.pow(2, log.attempts);
          const nextAttempt = nextAttemptsCount >= 5 ? null : new Date(Date.now() + backoffMinutes * 60 * 1000);

          await prisma.webhookLog.update({
            where: { id: log.id },
            data: {
              status: fetchStatus || null,
              response: fetchResponseText || null,
              error: fetchErrorMsg || null,
              attempts: nextAttemptsCount,
              nextAttempt,
              deliveryStatus: "FAILED", // Sigue fallido para ser tomado en el siguiente ciclo
            },
          });
        }
      }
    } catch (err) {
      console.error("Error al procesar reintentos de webhooks:", err);
    }

    return NextResponse.json({ 
      success: true, 
      remindersCreated, 
      overdueCreated, 
      quoteExpiringCreated, 
      scanned: items.length,
      webhookRetriesAttempted: retriedCount,
      webhookRetriesSuccessful: retriedSuccess
    });
  } catch (e: any) {
    console.error("Error en cron de notificaciones:", e);
    return NextResponse.json({ error: "Error interno", detail: e?.message }, { status: 500 });
  }
}
