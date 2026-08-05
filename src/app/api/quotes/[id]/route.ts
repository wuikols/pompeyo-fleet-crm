import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createNotification } from "@/lib/notifications";
import { checkPermission, FORBIDDEN_RESPONSE } from "@/lib/permissions";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const quote = await prisma.quote.findUnique({
    where: { id },
    include: {
      vehicles: { orderBy: { orden: "asc" } },
      project: { include: { client: { select: { id: true, name: true } } } },
    },
  });
  if (!quote) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(quote);
}

/**
 * PATCH /api/quotes/[id]
 * Body: { status?, notes?, conditionsJson?, validUntil?, vehicles? }
 *
 * Reglas críticas:
 *  - PRELIMINAR bloqueada (lockedAt != null) → solo se permite cambiar `status`
 *    (para marcar compra_real/rechazada/vencida en el ciclo final).
 *  - FINAL NO permite añadir/quitar filas ni cambiar marca/modelo/version/anio.
 *    Solo cantidad/precioUnitarioNet/descuentoPct/observaciones.
 *  - Si vehicles llega en PRELIMINAR no bloqueada → reemplazo full (replace all).
 *  - Si status pasa a "compra_real" en FINAL → cierra proyecto (stage=compra_real, closedAt)
 *    y auto-crea PurchaseOrder.
 *  - Si status pasa a "rechazada" en FINAL → stage=rechazada, closedAt.
 */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const userRole = request.headers.get("x-user-role");
    const userId = request.headers.get("x-user-id");

    const current = await prisma.quote.findUnique({
      where: { id },
      include: { vehicles: true, project: { include: { purchaseOrder: true, client: true } } },
    });
    if (!current) return NextResponse.json({ error: "Not found" }, { status: 404 });

    if (userRole === "Vendedor" && userId) {
      const clientOwner = current.project.client?.ownerId || current.project.client?.creatorId;
      if (clientOwner && clientOwner !== userId) {
        return NextResponse.json(
          { error: "No tienes permiso para modificar esta cotización." },
          { status: 403 }
        );
      }
    }

    const body = await request.json();

    const isFinal = current.kind === "FINAL";
    const isLocked = !!current.lockedAt;

    // Validación: bloqueada solo permite cambio de status
    if (isLocked) {
      const allowedKeys = new Set(["status"]);
      const passed = Object.keys(body).filter((k) => !allowedKeys.has(k));
      if (passed.length > 0) {
        return NextResponse.json(
          { error: `Cotización bloqueada — campos no permitidos: ${passed.join(", ")}` },
          { status: 403 }
        );
      }
    }

    // Update de vehículos (solo si vienen)
    if (Array.isArray(body.vehicles)) {
      if (isLocked) {
        return NextResponse.json({ error: "Cotización bloqueada" }, { status: 403 });
      }
      // Mientras espera el precio del mes nuevo (recotización automática), no se
      // permite editar los vehículos a mano — el recálculo automático los pisaría.
      // Sí se permite seguir cambiando el status (ej. Fracasar manualmente).
      if (current.status === "pendiente_precios") {
        return NextResponse.json(
          { error: "Esta cotización está esperando el precio del mes nuevo — no se puede editar hasta que se actualice sola." },
          { status: 403 }
        );
      }

      if (isFinal) {
        // FINAL: solo edita filas existentes (match por id). No añade ni elimina ni cambia estructura.
        const byId = new Map(current.vehicles.map((v) => [v.id, v]));
        for (const vIn of body.vehicles) {
          if (!vIn.id || !byId.has(vIn.id)) {
            return NextResponse.json(
              { error: "FINAL no permite añadir vehículos. Hazlo en la preliminar." },
              { status: 403 }
            );
          }
          const orig = byId.get(vIn.id)!;
          for (const f of ["marca", "modelo", "version", "anio", "tipo", "transmision", "traccion"] as const) {
            if (vIn[f] !== undefined && vIn[f] !== (orig as any)[f]) {
              return NextResponse.json(
                { error: `FINAL no permite cambiar ${f}. Hazlo en la preliminar.` },
                { status: 403 }
              );
            }
          }
        }
        // IDs presentes en current pero ausentes en body → no se permite eliminar
        const incomingIds = new Set(body.vehicles.map((v: any) => v.id));
        const missing = current.vehicles.filter((v) => !incomingIds.has(v.id));
        if (missing.length > 0) {
          return NextResponse.json(
            { error: "FINAL no permite eliminar vehículos. Hazlo en la preliminar." },
            { status: 403 }
          );
        }
        await prisma.$transaction(
          body.vehicles.map((v: any) =>
            prisma.quoteVehicle.update({
              where: { id: v.id },
              data: {
                cantidad: v.cantidad,
                precioUnitarioNet: v.precioUnitarioNet,
                descuentoPct: v.descuentoPct ?? 0,
                precioLista: v.precioLista ?? 0,
                bonoStellantis: v.bonoStellantis ?? 0,
                bonoRed: v.bonoRed ?? 0,
                bonoFi: v.bonoFi ?? 0,
                calcConfig: v.calcConfig ?? undefined,
                observaciones: v.observaciones ?? null,
                condicion: v.condicion || "Nuevo",
                codigoCit: v.codigoCit ?? null,
                tipoVehiculo: v.tipoVehiculo ?? null,
              },
            })
          )
        );
      } else {
        // PRELIMINAR: replace all
        await prisma.$transaction([
          prisma.quoteVehicle.deleteMany({ where: { quoteId: id } }),
          prisma.quoteVehicle.createMany({
            data: body.vehicles.map((v: any, idx: number) => ({
              quoteId: id,
              vehicleSiiId: v.vehicleSiiId ?? v.id ?? null,
              tipo: v.tipo ?? null,
              marca: v.marca ?? "",
              modelo: v.modelo ?? "",
              version: v.version ?? null,
              anio: v.anio ?? null,
              transmision: v.transmision ?? null,
              traccion: v.traccion ?? null,
              condicion: v.condicion || "Nuevo",
              codigoCit: v.codigoCit ?? null,
              tipoVehiculo: v.tipoVehiculo ?? null,
              cantidad: v.cantidad ?? 1,
              precioUnitarioNet: v.precioUnitarioNet ?? 0,
              descuentoPct: v.descuentoPct ?? 0,
              precioLista: v.precioLista ?? 0,
              bonoStellantis: v.bonoStellantis ?? 0,
              bonoRed: v.bonoRed ?? 0,
              bonoFi: v.bonoFi ?? 0,
              calcConfig: v.calcConfig ?? undefined,
              observaciones: v.observaciones ?? null,
              orden: idx,
            })),
          }),
        ]);
      }
    }


    if (Array.isArray(body.vehicles) && body.vehicles.length > 0) {
      if ((current.project as any).salesStage === "Contacto Inicial") {
        await prisma.quoteProject.update({
          where: { id: current.projectId },
          data: { salesStage: "Análisis" }
        }).catch(() => {});
      }
    }

    // Recalcular totales si tocamos vehículos o vienen explícitos
    let amountUpd: number | undefined;
    let countUpd: number | undefined;
    if (Array.isArray(body.vehicles) || body.recalc) {
      const vs = await prisma.quoteVehicle.findMany({ where: { quoteId: id } });
      countUpd = vs.reduce((a, v) => a + (v.tipo === "Adicional" ? 0 : (v.cantidad || 0)), 0);
      amountUpd = vs.reduce(
        (a, v) => a + (v.cantidad || 0) * (v.precioUnitarioNet || 0),
        0
      );
    }

    const quoteData: any = {};
    if (body.status !== undefined) {
      quoteData.status = body.status;
      if (body.status === "enviada" && !current.sentAt) quoteData.sentAt = new Date();
      if (["compra_real", "rechazada"].includes(body.status)) quoteData.decidedAt = new Date();
    }
    if (body.notes !== undefined) quoteData.notes = body.notes;
    if (body.closeReason !== undefined) quoteData.closeReason = body.closeReason || null;
    if (body.conditionsJson !== undefined) quoteData.conditionsJson = body.conditionsJson;
    if (body.validUntil !== undefined) quoteData.validUntil = body.validUntil ? new Date(body.validUntil) : null;
    if (amountUpd !== undefined) quoteData.amount = amountUpd;
    if (countUpd !== undefined) quoteData.vehicleCount = countUpd;

    const updated = await prisma.quote.update({ where: { id }, data: quoteData });

    // ─── Registrar interacción cuando la cotización se ENVÍA al cliente ───
    // Si el frontend ya envió `channel` (WhatsApp, Presencial), él mismo registra la interacción;
    // solo auto-registramos aquí cuando el canal es Correo o no se especificó (ej. envío desde email API).
    const channel: string | undefined = body.channel;
    if (body.status === "enviada" && current.status !== "enviada" && current.project.clientId && !channel) {
      try {
        const cli = current.project.client;
        let actorId: string | null = userId || cli?.ownerId || cli?.creatorId || null;
        if (actorId) {
          const exists = await prisma.user.findUnique({ where: { id: actorId }, select: { id: true } });
          if (!exists) actorId = null;
        }
        if (!actorId) {
          const fallback = await prisma.user.findFirst({ where: { status: "Activo" }, select: { id: true } });
          actorId = fallback?.id ?? null;
        }
        if (actorId) {
          const desc = `Cotización ${current.folio} enviada al cliente (${updated.vehicleCount ?? current.vehicleCount} veh.).`;
          const existing = await prisma.activity.findFirst({
            where: {
              clientId: current.project.clientId,
              description: desc
            }
          });
          if (!existing) {
            await prisma.activity.create({
              data: {
                type: "Correo",
                description: desc,
                date: new Date(),
                clientId: current.project.clientId,
                userId: actorId,
              },
            });
          }
        }
      } catch (e) { console.error("Error registrando interacción de envío de cotización:", e); }
    }

    // ─── Side effects sobre el proyecto cuando se decide la FINAL ───
    if (isFinal && body.status === "compra_real" && current.status !== "compra_real") {
      await prisma.quoteProject.update({
        where: { id: current.projectId },
        data: { stage: "compra_real", salesStage: "Cierre", closedAt: new Date(), stageCompraRealAt: new Date() },
      });
      // Bloquear ambas cotizaciones (preliminar y final) tras aprobación
      await prisma.quote.updateMany({
        where: { projectId: current.projectId, lockedAt: null },
        data: { lockedAt: new Date() },
      });
      // Auto-crear OC
      if (!current.project.purchaseOrder) {
        const ocCount = await prisma.purchaseOrder.count();
        const folioOC = `OC-${String(ocCount + 1).padStart(3, "0")}`;
        const oc = await prisma.purchaseOrder.create({
          data: {
            folio: folioOC,
            quoteProjectId: current.projectId,
            clientId: current.project.clientId,
            status: "pendiente",
          },
        });
        const cli = current.project.client;
        const link = `/clientes/${current.project.clientId}`;
        const desc = `Se generó la Orden de Compra ${folioOC} a partir de la cotización ${current.folio}.`;
        try {
          const targetUserId = cli?.ownerId || cli?.creatorId;
          if (targetUserId) {
            await createNotification({
              userId: targetUserId,
              type: "orden_compra",
              title: `Orden de Compra: ${cli?.name || "Cliente"}`,
              description: desc,
              link,
              entityType: "purchaseOrder",
              entityId: oc.id,
            });
          }
          // Nota: no se notifica a jefatura por OC generada (solo por solicitudes de usuarios)
        } catch (e) { console.error("Notif OC error:", e); }
      }
    }

    // Fracasada (cliente rechaza): aplica tanto en preliminar como en final.
    if (body.status === "rechazada" && current.status !== "rechazada") {
      await prisma.quoteProject.update({
        where: { id: current.projectId },
        data: { stage: "rechazada", closedAt: new Date(), stageFracasadaAt: new Date() },
      });

      // Crear interacción de fracaso
      if (current.project.clientId) {
        try {
          const cli = current.project.client;
          let actorId: string | null = userId || cli?.ownerId || cli?.creatorId || null;
          if (actorId) {
            const exists = await prisma.user.findUnique({ where: { id: actorId }, select: { id: true } });
            if (!exists) actorId = null;
          }
          if (!actorId) {
            const fallback = await prisma.user.findFirst({ where: { status: "Activo" }, select: { id: true } });
            actorId = fallback?.id ?? null;
          }
          if (actorId) {
            const reason = body.closeReason || "Sin especificar";
            const vehCount = updated.vehicleCount ?? current.vehicleCount ?? 0;
            const amt = updated.amount ?? current.amount ?? 0;
            const amtFormatted = new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP" }).format(amt);
            
            const desc = `El proyecto "${current.project.name}" (Cotización ${current.folio}) ha sido marcado como FRACASADO.\n\nMotivo de rechazo: ${reason}\n\nResumen de cotización:\n- Vehículos: ${vehCount}\n- Monto Total Neto: ${amtFormatted}`;
            
            await prisma.activity.create({
              data: {
                type: "Nota",
                description: desc,
                date: new Date(),
                clientId: current.project.clientId,
                userId: actorId,
              },
            });
          }
        } catch (e) {
          console.error("Error registrando interacción de fracaso:", e);
        }
      }
    }

    return NextResponse.json(updated);
  } catch (error) {
    console.error("Error updating quote:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const userRole = request.headers.get("x-user-role");
    const userId = request.headers.get("x-user-id") ?? "";

    // Verificar permiso de borrado según módulo de permisos
    if (userRole !== "Administrador" && userId) {
      const { allowed, ownOnly } = await checkPermission(userId, "cotizaciones", "delete");
      if (!allowed) return NextResponse.json(FORBIDDEN_RESPONSE, { status: 403 });

      if (ownOnly) {
        const q = await prisma.quote.findUnique({ where: { id }, include: { project: { include: { client: true } } } });
        const clientOwner = q?.project.client?.ownerId || q?.project.client?.creatorId;
        if (clientOwner && clientOwner !== userId) {
          return NextResponse.json({ error: "No tienes permiso para eliminar esta cotización." }, { status: 403 });
        }
      }
    }

    const q = await prisma.quote.findUnique({
      where: { id },
      include: { project: { include: { client: true } } },
    });
    if (!q) return NextResponse.json({ error: "Not found" }, { status: 404 });
    if (q.kind === "PRELIMINAR") {
    return NextResponse.json(
      { error: "No se puede eliminar la cotización preliminar (elimina el proyecto en su lugar)" },
      { status: 403 }
    );
  }
    await prisma.quote.delete({ where: { id } });
    // Reabrir el proyecto a etapa preliminar y desbloquear la preliminar
    await prisma.quoteProject.update({
      where: { id: q.projectId },
      data: { stage: "preliminar", closedAt: null },
    });
    await prisma.quote.updateMany({
      where: { projectId: q.projectId, kind: "PRELIMINAR" },
      data: { lockedAt: null },
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting quote:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
