import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { PrismaClient } from "@prisma/client";
import { notifyManagement } from "@/lib/notifications";

const db = new PrismaClient();

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const ownerId = searchParams.get("ownerId");

    let portfolioNames: string[] | null = null;
    if (ownerId) {
      const portfolios = await db.portfolio.findMany({
        where: { ownerId },
        select: { name: true },
      });
      portfolioNames = portfolios.map((p: { name: string }) => p.name);
    }

    const clients = await prisma.client.findMany({
      where: portfolioNames !== null
        ? {
            OR: [
              { portfolio: { in: portfolioNames } },
              { creatorId: ownerId }
            ]
          }
        : undefined,
      include: {
        contacts: true,
        creator: { select: { id: true, name: true, email: true, phone: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json(clients);
  } catch (error: any) {
    console.error("Error al obtener clientes:", error);
    return NextResponse.json(
      { error: "Error interno del servidor" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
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
      assigneeName,
      userId,
      primaryContact,
      additionalContacts = [],
    } = body;

    if (!name) {
      return NextResponse.json(
        { error: "El nombre de la empresa es obligatorio" },
        { status: 400 }
      );
    }

    // Verificar si el RUT ya existe
    const existingClient = await prisma.client.findUnique({
      where: { rut },
    });

    if (existingClient) {
      return NextResponse.json(
        { error: `El RUT ya está registrado — ${existingClient.name} (Cartera: ${existingClient.portfolio || "Sin asignar"}). Si necesitas trabajar con esta empresa, contacta a tu jefatura para reasignación.` },
        { status: 400 }
      );
    }

    // Resolver el creador del cliente (vendedor asignado por defecto):
    //  1. userId explícito en el body (usuario logueado al crear)
    //  2. usuario cuyo nombre coincida con assigneeName (cuando se crea desde pipeline)
    let resolvedCreatorId: string | null = null;
    if (userId) {
      const u = await prisma.user.findUnique({ where: { id: userId } });
      if (u) resolvedCreatorId = u.id;
    }
    if (!resolvedCreatorId && assigneeName) {
      const u = await prisma.user.findFirst({ where: { name: { contains: assigneeName } } });
      if (u) resolvedCreatorId = u.id;
    }

    // Auto-asignar cartera: prioridad
    //  1. portfolio explícito en el body
    //  2. cartera del ejecutivo asignado (assigneeName) — usado por pipeline
    //  3. cartera del usuario que crea el cliente (userId) — usado por clientes module
    let resolvedPortfolio = portfolio;
    if (!resolvedPortfolio) {
      let targetUserId: string | null = null;
      if (assigneeName) {
        const u = await prisma.user.findFirst({ where: { name: { contains: assigneeName } } });
        if (u) targetUserId = u.id;
      }
      if (!targetUserId && userId) {
        targetUserId = userId;
      }
      if (targetUserId) {
        const portfolios = await prisma.portfolio.findMany({
          where: { ownerId: targetUserId },
          orderBy: { createdAt: "asc" },
        });
        const match = portfolios.find((p) => region && p.region === region) ?? portfolios[0];
        if (match) resolvedPortfolio = match.name;
      }
    }

    // Construir los contactos para creación anidada
    const contactsToCreate = [];
    if (primaryContact && primaryContact.name) {
      contactsToCreate.push({
        name: primaryContact.name.trim().toUpperCase(),
        email: primaryContact.email || "",
        phone: primaryContact.phone || null,
        role: primaryContact.role || null,
        isPrimary: true,
      });
    }

    if (Array.isArray(additionalContacts)) {
      for (const contact of additionalContacts) {
        if (contact && contact.name) {
          contactsToCreate.push({
            name: contact.name.trim().toUpperCase(),
            email: contact.email || "",
            phone: contact.phone || null,
            role: contact.role || null,
            isPrimary: false,
          });
        }
      }
    }

    const newClient = await prisma.client.create({
      data: {
        rut: rut || null,
        name: name.trim().toUpperCase(),
        industry: industry || "Sin especificar",
        size: size || "Mediana",
        fleetSize: fleetSize || "Tramo 1",
        vehicles: vehicleCount !== undefined ? Number(vehicleCount) : 0,
        region: region || "",
        provincia: provincia || "",
        comuna: comuna || "",
        address: address || null,
        secondaryAddress: secondaryAddress || null,
        status: status || "Activo",
        portfolio: resolvedPortfolio || "Sin asignar",
        lastContact: lastContact || "Hoy",
        fleetRenewalMonths: fleetRenewalMonths !== undefined && fleetRenewalMonths !== null && fleetRenewalMonths !== "" ? Number(fleetRenewalMonths) : null,
        creatorId: resolvedCreatorId,
        contacts: {
          create: contactsToCreate,
        },
      },
      include: {
        contacts: true,
        creator: { select: { id: true, name: true, email: true, phone: true } },
      },
    });

    // Notificar a jefaturas/administradores
    try {
      await notifyManagement({
        actorId: newClient.creatorId || undefined,
        type: "client",
        title: `Nuevo cliente: ${newClient.name}`,
        description: `${newClient.creator?.name || "Un vendedor"} creó al cliente ${newClient.name}${newClient.rut ? ` (${newClient.rut})` : ""}.`,
        link: `/clientes/${newClient.id}`,
        entityType: "client",
        entityId: newClient.id,
      });
    } catch (e) { console.error("Notif client create error:", e); }

    return NextResponse.json(newClient, { status: 201 });
  } catch (error: any) {
    console.error("Error al crear cliente:", error);
    return NextResponse.json(
      { error: "Error interno del servidor" },
      { status: 500 }
    );
  }
}
