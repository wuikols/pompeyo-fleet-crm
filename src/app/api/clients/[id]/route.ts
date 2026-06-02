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
        
        let contactsEmailOrPhoneChanged = false;
        const rutChanged = rut !== undefined && rut !== null && String(rut).trim() !== String(client.rut || "").trim();

        // Comparar contacto primario
        const existingPrimary = existingContacts.find(c => c.isPrimary);
        if (primaryContact) {
          const oldEmail = existingPrimary?.email || "";
          const oldPhone = existingPrimary?.phone || "";
          const newEmail = primaryContact.email || "";
          const newPhone = primaryContact.phone || "";
          if (oldEmail !== newEmail || oldPhone !== newPhone) {
            contactsEmailOrPhoneChanged = true;
          }
        } else if (existingPrimary) {
          contactsEmailOrPhoneChanged = true;
        }

        // Comparar contactos adicionales
        const existingAdditionals = existingContacts.filter(c => !c.isPrimary);
        const newAdditionals = Array.isArray(additionalContacts) ? additionalContacts.filter((c: any) => c && c.name) : [];
        if (existingAdditionals.length !== newAdditionals.length) {
          contactsEmailOrPhoneChanged = true;
        } else {
          for (let idx = 0; idx < newAdditionals.length; idx++) {
            const oldContact = existingAdditionals[idx];
            const newContact = newAdditionals[idx];
            if (
              (oldContact?.email || "") !== (newContact?.email || "") ||
              (oldContact?.phone || "") !== (newContact?.phone || "")
            ) {
              contactsEmailOrPhoneChanged = true;
              break;
            }
          }
        }

        // Si cambiaron email/teléfono o el RUT, generamos una solicitud de cambio
        if (contactsEmailOrPhoneChanged || rutChanged) {
          const changes: Record<string, any> = {};
          
          if (rutChanged) {
            changes.rut = { before: client.rut, after: rut };
          }
          
          if (contactsEmailOrPhoneChanged) {
            changes.contacts = {
              before: existingContacts.map((c) => ({ name: c.name, email: c.email, phone: c.phone, role: c.role, isPrimary: c.isPrimary })),
              after: [
                ...(primaryContact && primaryContact.name ? [{ ...primaryContact, isPrimary: true }] : []),
                ...(Array.isArray(additionalContacts) ? additionalContacts.filter((c: any) => c && c.name) : []),
              ],
            };
          }

          const req = await prisma.clientChangeRequest.create({
            data: {
              clientId: id,
              requestedById: actorUserId,
              changes: JSON.stringify(changes),
              reason: body.changeReason || "Cambio en datos de identificación (RUT) o contacto (Email/Teléfono)",
              status: "pending",
            },
          });

          // Notificación a jefatura
          try {
            const { notifyManagement } = await import("@/lib/notifications");
            const fieldsLabel = [rutChanged ? "RUT" : "", contactsEmailOrPhoneChanged ? "Contacto" : ""].filter(Boolean).join(" y ");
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

          return NextResponse.json({ pending: true, requestId: req.id, message: "Datos básicos actualizados. El cambio de RUT o datos de contacto requiere aprobación de jefatura." }, { status: 202 });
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

      // 2. Si vienen contactos en el payload, eliminamos los anteriores y creamos los nuevos
      if (primaryContact !== undefined || additionalContacts !== undefined) {
        await tx.contact.deleteMany({
          where: { clientId: id },
        });

        const contactsToCreate = [];
        if (primaryContact && primaryContact.name) {
          contactsToCreate.push({
            name: primaryContact.name,
            email: primaryContact.email || "",
            phone: primaryContact.phone || null,
            role: primaryContact.role || null,
            isPrimary: true,
            clientId: id,
          });
        }

        if (Array.isArray(additionalContacts)) {
          for (const contact of additionalContacts) {
            if (contact && contact.name) {
              contactsToCreate.push({
                name: contact.name,
                email: contact.email || "",
                phone: contact.phone || null,
                role: contact.role || null,
                isPrimary: false,
                clientId: id,
              });
            }
          }
        }

        if (contactsToCreate.length > 0) {
          await tx.contact.createMany({
            data: contactsToCreate,
          });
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
