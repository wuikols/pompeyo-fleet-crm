import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { PrismaClient } from "@prisma/client";
// notifyManagement removido: jefatura solo recibe notifs de solicitudes de usuarios

const db = new PrismaClient();

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const ownerId   = searchParams.get("ownerId");   // vendedor ve su propia cartera
    const sellerId  = searchParams.get("sellerId");  // admin filtra por vendedor específico

    let portfolioNames: string[] | null = null;
    const filterById = ownerId || sellerId;
    if (filterById) {
      const portfolios = await db.portfolio.findMany({
        where: { ownerId: filterById },
        select: { name: true },
      });
      portfolioNames = portfolios.map((p: { name: string }) => p.name);
    }

    const clients = await prisma.client.findMany({
      where: portfolioNames !== null
        ? { portfolio: { in: portfolioNames } }
        : undefined,
      include: {
        contacts: { where: { isPrimary: true }, take: 1 },
        creator: { select: { id: true, name: true, email: true, phone: true } },
        activities: {
          orderBy: { date: "desc" },
          take: 1,
          select: { date: true, createdAt: true, type: true, description: true },
        },
        // Proyectos con compra real para calcular histórico de adquisiciones
        quoteProjects: {
          where: { stage: { in: ["compra_real", "aprobada"] } },
          include: {
            quotes: {
              where: { kind: "FINAL" },
              include: {
                vehicles: { select: { marca: true, modelo: true, version: true, anio: true, cantidad: true } },
              },
            },
          },
          orderBy: { updatedAt: "desc" },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    // Mapear dueños de carteras en memoria para resolución dinámica
    const allPortfolios = await db.portfolio.findMany({
      select: { name: true, ownerId: true },
    });
    const portfolioToOwnerMap = new Map(
      allPortfolios.map((p) => [p.name, p.ownerId])
    );

    const allUsers = await db.user.findMany({
      select: { id: true, name: true, email: true, phone: true },
    });
    const userMap = new Map(allUsers.map((u) => [u.id, u]));

    // Enriquecer cada cliente con datos calculados
    const enriched = clients.map((c: any) => {
      const lastAct = c.activities?.[0];

      // Resolver dinámicamente el ejecutivo asignado basándose en el dueño de la cartera
      const currentOwnerId = portfolioToOwnerMap.get(c.portfolio) || null;
      const currentOwner = currentOwnerId ? userMap.get(currentOwnerId) : null;

      // Calcular histórico de compras a partir de QuoteProjects aprobados
      let totalPurchasedVehicles = 0;
      let lastPurchasedModel: string | null = null;
      let lastPurchaseDate: string | null = null;
      let totalPurchaseAmount = 0;

      const sortedProjects = (c.quoteProjects || []).slice().sort(
        (a: any, b: any) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
      );

      for (const proj of sortedProjects) {
        const finalQuote = proj.quotes?.[0];
        if (!finalQuote) continue;
        totalPurchaseAmount += finalQuote.amount || 0;
        for (const v of (finalQuote.vehicles || [])) {
          totalPurchasedVehicles += v.cantidad || 1;
        }
        // El modelo más reciente (primer proyecto ordenado por fecha)
        if (!lastPurchasedModel && finalQuote.vehicles?.length > 0) {
          const v = finalQuote.vehicles[0];
          lastPurchasedModel = [v.marca, v.modelo, v.version, v.anio].filter(Boolean).join(" ");
          lastPurchaseDate = proj.updatedAt;
        }
      }

      return {
        ...c,
        creatorId: currentOwnerId,
        creator: currentOwner || null,
        contacts: c.contacts,
        activities: undefined,
        quoteProjects: undefined,
        lastActivityDate: lastAct?.date ?? null,
        lastActivityRegisteredAt: lastAct?.createdAt ?? null,
        lastActivityType: lastAct?.type ?? null,
        lastActivityDescription: lastAct?.description ?? null,
        totalPurchasedVehicles,
        lastPurchasedModel,
        lastPurchaseDate,
        totalPurchaseAmount,
        purchaseCount: sortedProjects.filter((p: any) => p.quotes?.length > 0).length,
      };
    });

    return NextResponse.json(enriched);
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
      website,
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

    // Resolver el vendedor asignado por defecto (dueño de la cartera resuelta)
    let finalCreatorId: string | null = null;
    if (resolvedPortfolio && resolvedPortfolio !== "Sin asignar") {
      const pRecord = await prisma.portfolio.findUnique({
        where: { name: resolvedPortfolio },
      });
      if (pRecord && pRecord.ownerId) {
        finalCreatorId = pRecord.ownerId;
      }
    }

    // Si la cartera no tiene dueño asignado, usar el resolvedCreatorId original como fallback
    if (!finalCreatorId) {
      finalCreatorId = resolvedCreatorId;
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
        website: website || null,
        status: status || "Activo",
        portfolio: resolvedPortfolio || "Sin asignar",
        lastContact: lastContact || "Hoy",
        fleetRenewalMonths: fleetRenewalMonths !== undefined && fleetRenewalMonths !== null && fleetRenewalMonths !== "" ? Number(fleetRenewalMonths) : null,
        creatorId: finalCreatorId,
        contacts: {
          create: contactsToCreate,
        },
      },
      include: {
        contacts: true,
        creator: { select: { id: true, name: true, email: true, phone: true } },
      },
    });

    // Nota: no se notifica a jefatura por creación de clientes

    return NextResponse.json(newClient, { status: 201 });
  } catch (error: any) {
    console.error("Error al crear cliente:", error);
    return NextResponse.json(
      { error: "Error interno del servidor" },
      { status: 500 }
    );
  }
}
