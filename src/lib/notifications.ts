import { prisma } from "@/lib/prisma";

/**
 * Crea una notificación para un usuario. Si actorId === userId, se ignora
 * (no notificar al propio autor de la acción).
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
}) {
  if (!opts.userId) return null;
  if (opts.actorId && opts.actorId === opts.userId) return null;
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
