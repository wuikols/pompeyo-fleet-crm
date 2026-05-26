import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createNotification } from "@/lib/notifications";

/**
 * PATCH: aprobar/rechazar una solicitud.
 * Body: { action: "approve"|"reject"|"resubmit", reviewerId, rejectionReason?, changes?, reason? }
 *  - approve: aplica los cambios al Client y marca como approved
 *  - reject: marca como rejected con motivo
 *  - resubmit: el vendedor reenvía cambios actualizados (vuelve a pending)
 */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const { action, reviewerId, rejectionReason, changes, reason } = body;

    const req = await prisma.clientChangeRequest.findUnique({
      where: { id },
      include: { client: { select: { id: true, name: true } } },
    });
    if (!req) return NextResponse.json({ error: "Solicitud no encontrada" }, { status: 404 });

    if (action === "approve") {
      // Validar rol del reviewer
      if (!reviewerId) return NextResponse.json({ error: "reviewerId requerido" }, { status: 400 });
      const reviewer = await prisma.user.findUnique({ where: { id: reviewerId } });
      if (!reviewer || !["Administrador", "Jefatura", "Gerencia"].includes(reviewer.role)) {
        return NextResponse.json({ error: "No autorizado para aprobar" }, { status: 403 });
      }

      // Aplicar cambios al cliente
      let parsed: any = {};
      try { parsed = JSON.parse(req.changes); } catch {}
      const updateData: any = {};
      let contactsAfter: any[] | null = null;
      for (const [field, val] of Object.entries(parsed as Record<string, any>)) {
        if (val && typeof val === "object" && "after" in val) {
          if (field === "contacts") {
            contactsAfter = Array.isArray(val.after) ? val.after : null;
          } else {
            updateData[field] = val.after;
          }
        }
      }

      // Construir operaciones de transacción
      const txOps: any[] = [
        prisma.client.update({ where: { id: req.clientId }, data: updateData }),
        prisma.clientChangeRequest.update({
          where: { id },
          data: { status: "approved", reviewedById: reviewerId, reviewedAt: new Date(), rejectionReason: null },
        }),
        prisma.changeLog.create({
          data: { clientId: req.clientId, action: `Se aprobaron los cambios solicitados en los datos generales`, userName: reviewer.name },
        }),
      ];

      // Si hay cambios en contacts, reemplazar todos los contactos existentes
      if (contactsAfter !== null) {
        txOps.push(prisma.contact.deleteMany({ where: { clientId: req.clientId } }));
        for (const c of contactsAfter) {
          if (c && c.name) {
            txOps.push(prisma.contact.create({
              data: {
                clientId: req.clientId,
                name: c.name || "",
                email: c.email || "",
                phone: c.phone || null,
                role: c.role || null,
                isPrimary: c.isPrimary ?? false,
              },
            }));
          }
        }
      }

      await prisma.$transaction(txOps);

      // Notificar al vendedor
      await createNotification({
        userId: req.requestedById,
        actorId: reviewerId,
        type: "cambio_datos",
        title: `Cambio aprobado: ${req.client?.name || "Cliente"}`,
        description: `${reviewer.name} aprobó tu solicitud de modificación. Los cambios ya están aplicados.`,
        link: `/clientes/${req.clientId}`,
        entityType: "clientChangeRequest",
        entityId: id,
      });

      return NextResponse.json({ success: true, status: "approved" });
    }

    if (action === "reject") {
      if (!reviewerId) return NextResponse.json({ error: "reviewerId requerido" }, { status: 400 });
      if (!rejectionReason || !rejectionReason.trim()) {
        return NextResponse.json({ error: "Motivo de rechazo requerido" }, { status: 400 });
      }
      const reviewer = await prisma.user.findUnique({ where: { id: reviewerId } });
      if (!reviewer || !["Administrador", "Jefatura", "Gerencia"].includes(reviewer.role)) {
        return NextResponse.json({ error: "No autorizado" }, { status: 403 });
      }

      await prisma.$transaction([
        prisma.clientChangeRequest.update({
          where: { id },
          data: {
            status: "rejected",
            reviewedById: reviewerId,
            reviewedAt: new Date(),
            rejectionReason: rejectionReason.trim(),
          },
        }),
        prisma.changeLog.create({
          data: {
            clientId: req.clientId,
            action: `Se rechazaron los cambios solicitados en los datos generales. Motivo: ${rejectionReason.trim()}`,
            userName: reviewer.name,
          },
        }),
      ]);

      // Notificar al vendedor con motivo
      await createNotification({
        userId: req.requestedById,
        actorId: reviewerId,
        type: "cambio_datos",
        title: `Cambio rechazado: ${req.client?.name || "Cliente"}`,
        description: `${reviewer.name} rechazó tu solicitud. Motivo: ${rejectionReason.slice(0, 160)}`,
        link: `/clientes/${req.clientId}?tab=cambios`,
        entityType: "clientChangeRequest",
        entityId: id,
      });

      return NextResponse.json({ success: true, status: "rejected" });
    }

    if (action === "resubmit") {
      // Solo el solicitante original puede reenviar
      if (req.requestedById !== body.userId) {
        return NextResponse.json({ error: "Solo el solicitante puede reenviar" }, { status: 403 });
      }
      if (!changes) {
        return NextResponse.json({ error: "changes requerido" }, { status: 400 });
      }
      const updated = await prisma.clientChangeRequest.update({
        where: { id },
        data: {
          changes: typeof changes === "string" ? changes : JSON.stringify(changes),
          reason: reason ?? req.reason,
          status: "pending",
          reviewedById: null,
          reviewedAt: null,
          rejectionReason: null,
        },
      });
      return NextResponse.json(updated);
    }

    return NextResponse.json({ error: "Acción no soportada" }, { status: 400 });
  } catch (e: any) {
    console.error("Error PATCH change-request:", e);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    await prisma.clientChangeRequest.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (e: any) {
    console.error("Error DELETE change-request:", e);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}
