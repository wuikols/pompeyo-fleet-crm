import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { checkPermission, FORBIDDEN_RESPONSE } from "@/lib/permissions";
import { logAudit } from "@/lib/auditLogger";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const client = await prisma.client.findUnique({
      where: { id },
      include: {
        contacts: true,
        creator: { select: { id: true, name: true, email: true, phone: true } },
        owner: { select: { id: true, name: true, email: true, phone: true } },
        agreements: { include: { agreement: true } },
        legalRepresentatives: true,
        cadences: { 
          include: { touches: { orderBy: { touchNumber: "asc" } } },
          orderBy: { createdAt: "desc" }
        },
      },
    });

    if (!client) {
      return NextResponse.json(
        { error: "Cliente no encontrado" },
        { status: 404 }
      );
    }

    // Historial de compras = vehículos de la cotización FINAL (o preliminar si no hay final)
    // para cada nota de venta completada
    const completedNotes = await prisma.salesNote.findMany({
      where: { clientId: id, status: "completada" },
      include: {
        quoteProject: {
          include: {
            quotes: {
              include: { vehicles: { orderBy: { orden: "asc" } } },
              orderBy: { kind: "asc" },
            },
          },
        },
      },
      orderBy: { completedAt: "desc" },
    });

    const purchases: any[] = [];
    for (const note of completedNotes) {
      const quotes = note.quoteProject?.quotes ?? [];
      const sourceQuote =
        quotes.find((q) => q.kind === "FINAL") ?? quotes.find((q) => q.kind === "PRELIMINAR");
      const vehicles = sourceQuote?.vehicles ?? [];
      vehicles.forEach((v) => {
        const precioFinal = (v.precioUnitarioNet || 0) * (1 - (v.descuentoPct || 0) / 100);
        purchases.push({
          id: `${note.id}-${v.id}`,
          cantidad: v.cantidad || 1,
          marca: v.marca || "—",
          modelo: v.modelo || "",
          version: v.version || "",
          anio: v.anio || "",
          color: "",
          precioLista: v.precioUnitarioNet || 0,
          descuento: (v.precioUnitarioNet || 0) * ((v.descuentoPct || 0) / 100),
          precioFinal,
          cotOrigen: sourceQuote?.folio || "",
          date: note.completedAt
            ? new Date(note.completedAt).toLocaleDateString("es-CL", { day: "2-digit", month: "2-digit", year: "numeric" }).replace(/\//g, "-")
            : "",
          status: "Entregado",
          notaVentaFolio: note.folio,
        });
      });
    }

    const dynamicCreatorId = client.ownerId || client.creatorId;
    const dynamicCreator = client.owner || client.creator;

    return NextResponse.json({
      ...client,
      portfolio: client.agreements?.[0]?.agreement?.name || "Sin asignar",
      creatorId: dynamicCreatorId,
      creator: dynamicCreator,
      purchases
    });
  } catch (error: any) {
    console.error("Error al obtener cliente:", error);
    return NextResponse.json(
      { error: "Error interno del servidor" },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const {
      rut,
      name,
      industry,
      size,
      fleetSize,
      vehicleCount,
      region,
      provincia,
      comuna,
      address,
      secondaryAddress,
      website,
      status,
      ownerId,
      agreementIds,
      lastContact,
      fleetRenewalMonths,
      primaryContact,
      additionalContacts = [],
      legalRepresentatives,
    } = body;

    const client = await prisma.client.findUnique({
      where: { id },
    });

    if (!client) {
      return NextResponse.json(
        { error: "Cliente no encontrado" },
        { status: 404 }
      );
    }

    // ── Flujo de aprobación: si el actor es Vendedor → crear ClientChangeRequest pending SOLO para email/phone ──
    const actorUserId = request.headers.get("x-user-id") || body.actorUserId || null;
    let actor: any = null;
    if (actorUserId) {
      actor = await prisma.user.findUnique({ where: { id: actorUserId }, select: { id: true, name: true, role: true, canReassignPortfolios: true } });
      if (actor && actor.role === "Vendedor") {
        // Un vendedor no puede reasignar ejecutivos, salvo que tenga la atribución "Reasignar Carteras"
        // (comparamos valores null y cadenas vacías de manera equivalente)
        const normalizedPayloadOwnerId = ownerId === "" ? null : (ownerId || null);
        const normalizedCurrentOwnerId = client.ownerId || null;
        if (!actor.canReassignPortfolios && ownerId !== undefined && normalizedPayloadOwnerId !== normalizedCurrentOwnerId) {
          return NextResponse.json({ error: "No tienes permisos para reasignar el ejecutivo de este cliente." }, { status: 403 });
        }

        const existingContacts = await prisma.contact.findMany({ where: { clientId: id } });
        
        let hasEdits = false;
        let hasDeletions = false;
        const rutChanged = rut !== undefined && rut !== null && String(rut).trim() !== String(client.rut || "").trim();

        // Construir la lista de contactos entrantes
        const incomingContacts: any[] = [];
        if (primaryContact && primaryContact.name) {
          incomingContacts.push({ ...primaryContact, isPrimary: true });
        }
        if (Array.isArray(additionalContacts)) {
          for (const c of additionalContacts) {
            if (c && c.name) {
              incomingContacts.push({ ...c, isPrimary: false });
            }
          }
        }

        // 1. Detectar eliminaciones: ¿hay algún contacto en la base de datos (con ID válido de DB) que no esté en la lista entrante?
        const incomingIds = incomingContacts.map(c => c.id).filter(Boolean);
        for (const existing of existingContacts) {
          if (!incomingIds.includes(existing.id)) {
            hasDeletions = true;
            break;
          }
        }

        // 2. Detectar ediciones: para cada contacto en la base de datos, si viene en la lista entrante, ¿cambió alguno de sus campos?
        for (const existing of existingContacts) {
          const incoming = incomingContacts.find(c => c.id === existing.id);
          if (incoming) {
            if (
              existing.name !== incoming.name ||
              (existing.email || "") !== (incoming.email || "") ||
              (existing.phone || "") !== (incoming.phone || "") ||
              (existing.role || "") !== (incoming.role || "") ||
              existing.isPrimary !== incoming.isPrimary
            ) {
              hasEdits = true;
              break;
            }
          }
        }

        // Si cambiaron datos sensibles (RUT) o hubo ediciones/eliminaciones de contactos existentes, generamos una solicitud de cambio
        if (rutChanged || hasEdits || hasDeletions) {
          const changes: Record<string, any> = {};
          
          if (rutChanged) {
            changes.rut = { before: client.rut, after: rut };
          }
          
          if (hasEdits || hasDeletions) {
            changes.contacts = {
              before: existingContacts.map((c) => ({ id: c.id, name: c.name, email: c.email, phone: c.phone, role: c.role, isPrimary: c.isPrimary })),
              after: incomingContacts.map((c) => ({ id: c.id, name: c.name, email: c.email, phone: c.phone, role: c.role, isPrimary: c.isPrimary })),
            };
          }

          const req = await prisma.clientChangeRequest.create({
            data: {
              clientId: id,
              requestedById: actorUserId,
              changes: JSON.stringify(changes),
              reason: body.changeReason || "Cambio en datos de identificación (RUT) o edición/eliminación de contactos registrados",
              status: "pending",
            },
          });

          // Notificación a jefatura
          try {
            const { notifyManagement } = await import("@/lib/notifications");
            const fieldsLabel = [rutChanged ? "RUT" : "", (hasEdits || hasDeletions) ? "Contacto" : ""].filter(Boolean).join(" y ");
            await notifyManagement({
              actorId: actorUserId,
              type: "cambio_datos",
              title: `Solicitud de cambio (${fieldsLabel}): ${client.name}`,
              description: `${actor.name} solicita modificar ${fieldsLabel} de ${client.name}.`,
              link: "/configuracion?tab=solicitudes",
              entityType: "clientChangeRequest",
              entityId: req.id,
            });
          } catch {}

          // Actualizar los datos básicos inmediatamente, EXCLUYENDO el RUT
          await prisma.client.update({
            where: { id },
            data: {
              name: name !== undefined ? name.trim().toUpperCase() : undefined,
              industry: industry !== undefined ? industry : undefined,
              size: size !== undefined ? size : undefined,
              fleetSize: fleetSize !== undefined ? fleetSize : undefined,
              vehicles: vehicleCount !== undefined ? Number(vehicleCount) : undefined,
              region: region !== undefined ? region : undefined,
              provincia: provincia !== undefined ? provincia : undefined,
              comuna: comuna !== undefined ? comuna : undefined,
              address: address !== undefined ? address : undefined,
              secondaryAddress: secondaryAddress !== undefined ? secondaryAddress : undefined,
              website: website !== undefined ? website : undefined,
              status: status !== undefined ? status : undefined,
              lastContact: lastContact !== undefined ? lastContact : undefined,
              fleetRenewalMonths: fleetRenewalMonths !== undefined
                ? (fleetRenewalMonths === null || fleetRenewalMonths === "" ? null : Number(fleetRenewalMonths))
                : undefined,
            },
          });

          return NextResponse.json({ pending: true, requestId: req.id, message: "Datos básicos actualizados. El cambio de RUT o la edición/eliminación de contactos registrados requiere aprobación de jefatura." }, { status: 202 });
        }
      }
    }

    if (rut && rut !== client.rut) {
      const existingClient = await prisma.client.findUnique({
        where: { rut },
      });
      if (existingClient) {
        return NextResponse.json(
          { error: "Una empresa con este RUT ya está registrada" },
          { status: 400 }
        );
      }
    }

    // Usar transacción para actualizar cliente y recrear contactos si vienen
    const updatedClient = await prisma.$transaction(async (tx) => {
      // 1. Registrar auditoría de reasignación de ejecutivo si cambió
      if (ownerId !== undefined && ownerId !== client.ownerId) {
        await tx.assignmentHistory.create({
          data: {
            clientId: id,
            previousOwnerId: client.ownerId,
            newOwnerId: ownerId || null,
            changedById: actorUserId || actor?.id || client.creatorId || "system",
            reason: body.changeReason || "Reasignación manual individual de ejecutivo responsable",
            type: "DEFINITIVE",
          },
        });
      }

      // 2. Sincronizar convenios
      if (agreementIds !== undefined && Array.isArray(agreementIds)) {
        await tx.clientAgreement.deleteMany({
          where: {
            clientId: id,
            NOT: { agreementId: { in: agreementIds } },
          },
        });

        for (const aid of agreementIds) {
          await tx.clientAgreement.upsert({
            where: {
              clientId_agreementId: {
                clientId: id,
                agreementId: aid,
              },
            },
            update: {},
            create: {
              clientId: id,
              agreementId: aid,
            },
          });
        }
      }

      // 3. Actualizar datos del cliente
      const updated = await tx.client.update({
        where: { id },
        data: {
          rut: rut !== undefined ? rut : undefined,
          name: name !== undefined ? name.trim().toUpperCase() : undefined,
          industry: industry !== undefined ? industry : undefined,
          size: size !== undefined ? size : undefined,
          fleetSize: fleetSize !== undefined ? fleetSize : undefined,
          vehicles: vehicleCount !== undefined ? Number(vehicleCount) : undefined,
          region: region !== undefined ? region : undefined,
          provincia: provincia !== undefined ? provincia : undefined,
          comuna: comuna !== undefined ? comuna : undefined,
          address: address !== undefined ? address : undefined,
          secondaryAddress: secondaryAddress !== undefined ? secondaryAddress : undefined,
          website: website !== undefined ? website : undefined,
          status: status !== undefined ? status : undefined,
          ...(ownerId !== undefined && { ownerId: ownerId || null }),
          lastContact: lastContact !== undefined ? lastContact : undefined,
          fleetRenewalMonths: fleetRenewalMonths !== undefined
            ? (fleetRenewalMonths === null || fleetRenewalMonths === "" ? null : Number(fleetRenewalMonths))
            : undefined,
        },
      });

      // 4. Si vienen contactos en el payload, realizamos una actualización inteligente
      if (primaryContact !== undefined || additionalContacts !== undefined) {
        const incomingContacts = [];
        if (primaryContact && primaryContact.name) {
          incomingContacts.push({ ...primaryContact, isPrimary: true });
        }
        if (Array.isArray(additionalContacts)) {
          for (const c of additionalContacts) {
            if (c && c.name) {
              incomingContacts.push({ ...c, isPrimary: false });
            }
          }
        }

        const existingContacts = await tx.contact.findMany({
          where: { clientId: id },
        });

        const existingIds = existingContacts.map(c => c.id);
        const incomingIds = incomingContacts
          .map(c => c.id)
          .filter((cid): cid is string => !!cid && typeof cid === "string" && cid.includes("-"));

        // A. Eliminar contactos obsoletos
        const idsToDelete = existingIds.filter(eid => !incomingIds.includes(eid));
        if (idsToDelete.length > 0) {
          await tx.contact.deleteMany({
            where: { id: { in: idsToDelete } },
          });
        }

        // B. Crear/actualizar contactos
        for (const c of incomingContacts) {
          if (c.id && typeof c.id === "string" && c.id.includes("-")) {
            await tx.contact.update({
              where: { id: c.id },
              data: {
                name: c.name,
                email: c.email || "",
                phone: c.phone || null,
                role: c.role || null,
                isPrimary: c.isPrimary,
              },
            });
          } else {
            await tx.contact.create({
              data: {
                clientId: id,
                name: c.name,
                email: c.email || "",
                phone: c.phone || null,
                role: c.role || null,
                isPrimary: c.isPrimary,
              },
            });
          }
        }
      }

      // 5. Reemplazar Representantes Legales
      if (legalRepresentatives !== undefined) {
        await tx.legalRepresentative.deleteMany({
          where: { clientId: id }
        });
        if (Array.isArray(legalRepresentatives) && legalRepresentatives.length > 0) {
          await tx.legalRepresentative.createMany({
            data: legalRepresentatives.map((lr: any) => ({
              clientId: id,
              name: lr.name.trim().toUpperCase(),
              rut: lr.rut
            }))
          });
        }
      }

      return tx.client.findUnique({
        where: { id },
        include: {
          contacts: true,
          creator: { select: { id: true, name: true, email: true, phone: true } },
          owner: { select: { id: true, name: true, email: true, phone: true } },
          agreements: { include: { agreement: true } },
          legalRepresentatives: true,
        },
      });
    });

    const dynamicCreatorId = updatedClient?.ownerId || updatedClient?.creatorId || null;
    const dynamicCreator = updatedClient?.owner || updatedClient?.creator || null;
    
    // Registrar auditoría global de los cambios del cliente
    const actorEmail = request.headers.get("x-user-email") || actor?.email || "Usuario";
    const actorRole = request.headers.get("x-user-role") || actor?.role || "Desconocido";
    await logAudit({
      userId: actorUserId || "system",
      userEmail: actorEmail,
      userRole: actorRole,
      action: "UPDATE",
      entityType: "Client",
      entityId: id,
      description: `El usuario modificó datos del cliente ${updatedClient?.name || "Desconocido"}`,
      oldData: client,
      newData: updatedClient
    });

    return NextResponse.json({
      ...updatedClient,
      portfolio: updatedClient?.agreements?.[0]?.agreement?.name || "Sin asignar",
      creatorId: dynamicCreatorId,
      creator: dynamicCreator
    });
  } catch (error: any) {
    console.error("Error al actualizar cliente:", error);
    return NextResponse.json(
      { error: "Error interno del servidor" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const userRole = request.headers.get("x-user-role");
    const userId = request.headers.get("x-user-id") ?? "";

    if (userRole !== "Administrador" && userId) {
      const { allowed } = await checkPermission(userId, "clientes", "delete");
      if (!allowed) return NextResponse.json(FORBIDDEN_RESPONSE, { status: 403 });
    }

    const client = await prisma.client.findUnique({
      where: { id },
    });

    if (!client) {
      return NextResponse.json(
        { error: "Cliente no encontrado" },
        { status: 404 }
      );
    }

    // El schema tiene Opportunity.clientId con onDelete: SetNull, por lo que
    // las oportunidades del cliente sobreviven al borrado y siguen apareciendo
    // en el pipeline. Las eliminamos explícitamente junto al cliente para
    // asegurar que todo lo relacionado se borre en cascada.
    await prisma.$transaction([
      prisma.opportunity.deleteMany({ where: { clientId: id } }),
      prisma.client.delete({ where: { id } }),
    ]);

    return NextResponse.json({ success: true, message: "Cliente eliminado correctamente" });
  } catch (error: any) {
    console.error("Error al eliminar cliente:", error);
    return NextResponse.json(
      { error: "Error interno del servidor" },
      { status: 500 }
    );
  }
}
