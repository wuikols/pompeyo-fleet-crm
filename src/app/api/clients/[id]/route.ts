import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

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

    let dynamicCreator = null;
    let dynamicCreatorId = null;
    if (client.portfolio && client.portfolio !== "Sin asignar") {
      const pRecord = await prisma.portfolio.findUnique({
        where: { name: client.portfolio },
        select: { ownerId: true },
      });
      if (pRecord && pRecord.ownerId) {
        dynamicCreatorId = pRecord.ownerId;
        dynamicCreator = await prisma.user.findUnique({
          where: { id: pRecord.ownerId },
          select: { id: true, name: true, email: true, phone: true },
        });
      }
    }

    if (!dynamicCreatorId) {
      dynamicCreatorId = client.creatorId;
      dynamicCreator = client.creator;
    }

    return NextResponse.json({
      ...client,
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
      portfolio,
      lastContact,
      fleetRenewalMonths,
      primaryContact,
      additionalContacts = [],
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
    if (actorUserId) {
      const actor = await prisma.user.findUnique({ where: { id: actorUserId }, select: { id: true, name: true, role: true } });
      if (actor && actor.role === "Vendedor") {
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

          // Resolver el vendedor asignado por defecto (dueño de la cartera resuelta) si cambió la cartera
          let finalCreatorId = undefined;
          if (portfolio !== undefined) {
            if (portfolio && portfolio !== "Sin asignar") {
              const pRecord = await prisma.portfolio.findUnique({
                where: { name: portfolio },
                select: { ownerId: true }
              });
              finalCreatorId = pRecord?.ownerId || null;
            } else {
              finalCreatorId = null;
            }
          }

          // Actualizar los datos básicos (Grupo B) inmediatamente, EXCLUYENDO el RUT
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
              portfolio: portfolio !== undefined ? portfolio : undefined,
              ...(finalCreatorId !== undefined && { creatorId: finalCreatorId }),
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
      let finalCreatorId = undefined;
      if (portfolio !== undefined) {
        if (portfolio && portfolio !== "Sin asignar") {
          const pRecord = await tx.portfolio.findUnique({
            where: { name: portfolio },
            select: { ownerId: true }
          });
          finalCreatorId = pRecord?.ownerId || null;
        } else {
          finalCreatorId = null;
        }
      }

      // 1. Actualizar datos del cliente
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
          portfolio: portfolio !== undefined ? portfolio : undefined,
          ...(finalCreatorId !== undefined && { creatorId: finalCreatorId }),
          lastContact: lastContact !== undefined ? lastContact : undefined,
          fleetRenewalMonths: fleetRenewalMonths !== undefined
            ? (fleetRenewalMonths === null || fleetRenewalMonths === "" ? null : Number(fleetRenewalMonths))
            : undefined,
        },
      });

      // 2. Si vienen contactos en el payload, realizamos una actualización inteligente para preservar los IDs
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
        
        // Identificar los IDs entrantes que son UUIDs válidos (contienen guiones)
        const incomingIds = incomingContacts
          .map(c => c.id)
          .filter((cid): cid is string => !!cid && typeof cid === "string" && cid.includes("-"));

        // A. Eliminar contactos que están en la base de datos pero no vienen en la petición
        const idsToDelete = existingIds.filter(eid => !incomingIds.includes(eid));
        if (idsToDelete.length > 0) {
          await tx.contact.deleteMany({
            where: { id: { in: idsToDelete } },
          });
        }

        // B. Crear nuevos contactos o actualizar existentes
        for (const c of incomingContacts) {
          if (c.id && typeof c.id === "string" && c.id.includes("-")) {
            // Actualizar existente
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
            // Crear nuevo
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

      return tx.client.findUnique({
        where: { id },
        include: {
          contacts: true,
          creator: { select: { id: true, name: true, email: true, phone: true } },
        },
      });
    });

    let dynamicCreator = null;
    let dynamicCreatorId = null;
    if (updatedClient && updatedClient.portfolio && updatedClient.portfolio !== "Sin asignar") {
      const pRecord = await prisma.portfolio.findUnique({
        where: { name: updatedClient.portfolio },
        select: { ownerId: true }
      });
      if (pRecord && pRecord.ownerId) {
        dynamicCreatorId = pRecord.ownerId;
        dynamicCreator = await prisma.user.findUnique({
          where: { id: pRecord.ownerId },
          select: { id: true, name: true, email: true, phone: true }
        });
      }
    }
    if (!dynamicCreatorId && updatedClient) {
      dynamicCreatorId = updatedClient.creatorId;
      dynamicCreator = updatedClient.creator;
    }

    return NextResponse.json({
      ...updatedClient,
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
