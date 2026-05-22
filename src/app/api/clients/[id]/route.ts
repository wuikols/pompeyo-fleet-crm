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

    // Historial de compras = vehículos de notas de venta completadas
    const completedNotes = await prisma.salesNote.findMany({
      where: { clientId: id, status: "completada" },
      include: { quoteProject: true },
      orderBy: { completedAt: "desc" },
    });

    const purchases: any[] = [];
    for (const note of completedNotes) {
      let parsed: any = {};
      try {
        const raw: any = (note.quoteProject as any)?.projectData;
        parsed = typeof raw === "string" ? JSON.parse(raw) : (raw || {});
      } catch {}
      const vehicles = Array.isArray(parsed.vehicles) ? parsed.vehicles : [];
      vehicles.forEach((v: any, idx: number) => {
        const precioLista = Number(v.precioLista) || 0;
        const descuento  = Number(v.descuentoTotal$) || 0;
        const precioFinal = Number(v.valorUniNeto ?? v.precioFinalBruto) || 0;
        const cantidad   = Number(v.cantidad) || 1;
        purchases.push({
          id: `${note.id}-${v.id || idx}`,
          cantidad,
          marca: v.marca || "—",
          modelo: v.modelo || "",
          version: v.version || "",
          anio: v.anio || "",
          color: v.color || "",
          precioLista,
          descuento,
          precioFinal,
          cotOrigen: note.quoteProject?.folio || "",
          date: note.completedAt
            ? new Date(note.completedAt).toLocaleDateString("es-CL", { day: "2-digit", month: "2-digit", year: "numeric" }).replace(/\//g, "-")
            : "",
          status: "Entregado",
          notaVentaFolio: note.folio,
        });
      });
    }

    return NextResponse.json({ ...client, purchases });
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
      // 1. Actualizar datos del cliente
      const updated = await tx.client.update({
        where: { id },
        data: {
          rut: rut !== undefined ? rut : undefined,
          name: name !== undefined ? name : undefined,
          industry: industry !== undefined ? industry : undefined,
          size: size !== undefined ? size : undefined,
          fleetSize: fleetSize !== undefined ? fleetSize : undefined,
          vehicles: vehicleCount !== undefined ? Number(vehicleCount) : undefined,
          region: region !== undefined ? region : undefined,
          provincia: provincia !== undefined ? provincia : undefined,
          comuna: comuna !== undefined ? comuna : undefined,
          address: address !== undefined ? address : undefined,
          secondaryAddress: secondaryAddress !== undefined ? secondaryAddress : undefined,
          status: status !== undefined ? status : undefined,
          portfolio: portfolio !== undefined ? portfolio : undefined,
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

    return NextResponse.json(updatedClient);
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
