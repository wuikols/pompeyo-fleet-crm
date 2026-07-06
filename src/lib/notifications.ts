import { prisma } from "@/lib/prisma";

// Mapping de tipo de notificación a clave de preferencia en User.notificationPrefs.
// Si el usuario tiene la preferencia en false, la notificación se omite.
// Si no existe preferencia configurada (usuario nuevo), por defecto se notifica.
const PREF_KEY_BY_TYPE: Record<string, string> = {
  interaction:       "interaction",
  schedule_reminder: "scheduleReminder",
  schedule_overdue:  "scheduleOverdue",
  schedule:          "interaction",        // agendamiento creado por tercero usa el mismo toggle
  schedule_mgmt:     "interaction",        // supervisión de equipo: llega a jefatura/admin
  reassign:          "cartera",
  client:            "cartera",
  cotizacion:        "cotizacion",
  orden_compra:      "ordenCompra",
  nota_venta:        "notaVenta",
  minuta:            "minuta",
  cambio_datos:      "cambioDatos",
  eliminacion:       "eliminacion",
  login_nuevo:       "loginNuevo",
  quote_expiring:          "quoteExpiring", // cotización preliminar por vencer (1-2 días antes)
  quote_expiring_resolved: "quoteExpiring", // recotización ya tiene precios nuevos, revisar
};

async function shouldNotify(userId: string, type: string): Promise<boolean> {
  const prefKey = PREF_KEY_BY_TYPE[type];
  if (!prefKey) return true; // tipo desconocido → notificar por defecto
  try {
    const u = await prisma.user.findUnique({
      where: { id: userId },
      select: { notificationPrefs: true },
    });
    if (!u?.notificationPrefs) return true;
    const prefs = JSON.parse(u.notificationPrefs);
    // Si la pref está explícitamente en false, suprimir
    return prefs[prefKey] !== false;
  } catch {
    return true;
  }
}

/**
 * Crea una notificación para un usuario. Filtros:
 *  - No autonotificar (actorId === userId)
 *  - Respetar preferencia del destinatario (User.notificationPrefs[<key>])
 */
export async function createNotification(opts: {
  userId: string | null | undefined;
  actorId?: string | null;
  type: string;
  title: string;
  description: string;
  link?: string | null;
  entityType?: string | null;
  entityId?: string | null;
  createdAt?: Date | string | null;
}) {
  if (!opts.userId) return null;
  if (opts.actorId && opts.actorId === opts.userId) return null;
  if (!(await shouldNotify(opts.userId, opts.type))) return null;
  try {
    return await prisma.notification.create({
      data: {
        userId: opts.userId,
        type: opts.type,
        title: opts.title,
        description: opts.description,
        link: opts.link ?? null,
        entityType: opts.entityType ?? null,
        entityId: opts.entityId ?? null,
        ...(opts.createdAt ? { createdAt: new Date(opts.createdAt) } : {}),
      },
    });
  } catch (e) {
    console.error("Error creando notificación:", e);
    return null;
  }
}

/**
 * Notifica a todos los usuarios con rol Administrador/Jefatura/Gerencia,
 * excluyendo al actor.
 */
export async function notifyManagement(opts: {
  actorId?: string | null;
  type: string;
  title: string;
  description: string;
  link?: string | null;
  entityType?: string | null;
  entityId?: string | null;
}) {
  try {
    const managers = await prisma.user.findMany({
      where: {
        status: "Activo",
        role: { in: ["Administrador", "Jefatura", "Gerencia"] },
      },
      select: { id: true },
    });
    await Promise.all(
      managers.map((m) =>
        createNotification({
          userId: m.id,
          actorId: opts.actorId,
          type: opts.type,
          title: opts.title,
          description: opts.description,
          link: opts.link,
          entityType: opts.entityType,
          entityId: opts.entityId,
        })
      )
    );
  } catch (e) {
    console.error("Error notificando jefaturas:", e);
  }
}
