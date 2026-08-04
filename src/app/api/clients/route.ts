import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { clientQuerySchema, createClientSchema, validationError } from "@/lib/schemas";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);

    const { requirePermission } = await import("@/lib/server-auth");
    const authResult = await requirePermission(request, "clientes", "view");
    if ("error" in authResult) return authResult.error;
    const authUser = authResult.user;
    const { ownOnly, teamOnly } = authResult.permissions;

    const queryParsed = clientQuerySchema.safeParse({
      ownerId:  searchParams.get("ownerId")  ?? undefined,
      sellerId: searchParams.get("sellerId") ?? undefined,
      rut:      searchParams.get("rut")      ?? undefined,
    });
    if (!queryParsed.success) return validationError(queryParsed.error);
    const { ownerId, sellerId, rut: rutQuery } = queryParsed.data;

    // Búsqueda por RUT exacto — retorna solo ese cliente (o vacío)
    if (rutQuery) {
      const client = await prisma.client.findFirst({
        where: { rut: rutQuery },
        select: { id: true, rut: true, name: true, status: true },
      });
      return NextResponse.json(client ? [client] : []);
    }

    const filterById = ownerId || sellerId;
    let whereClause: any = undefined;

    const { getAccessibleUserIds } = await import("@/lib/permissions");
    const accessibleIds = await getAccessibleUserIds(authUser.id, ownOnly, teamOnly);

    if (filterById) {
      // Filtrar solo por asignación directa: evita traer clientes de otros vendedores
      // que estén en convenios con visibilidad compartida.
      whereClause = { ownerId: filterById };
      
      // Si el usuario tiene acceso restringido, asegurarse de que el filterById esté dentro de sus accesibles
      if (accessibleIds !== null && !accessibleIds.includes(filterById)) {
        return NextResponse.json([]); // No tiene acceso a este usuario
      }
    } else if (accessibleIds !== null) {
      // Si no se pide un filtro específico, pero el usuario tiene restricciones,
      // solo mostrar los clientes que le pertenecen a él o a su equipo/reemplazos.
      whereClause = {
        OR: [
          { ownerId: { in: accessibleIds } },
          { creatorId: { in: accessibleIds } },
        ]
      };
    }

    const clients = await prisma.client.findMany({
      where: whereClause,
      include: {
        contacts: { where: { isPrimary: true }, take: 1 },
        creator: { select: { id: true, name: true, email: true, phone: true } },
        owner: { select: { id: true, name: true, email: true, phone: true } },
        agreements: { include: { agreement: true } },
        activities: {
          orderBy: { date: "desc" },
          take: 1,
          select: { date: true, createdAt: true, type: true, description: true },
        },
        // Proyectos con compra real para calcular histórico de adquisiciones
        quoteProjects: {
          where: { stage: { in: ["compra_real"] } },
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

    // Enriquecer cada cliente con datos calculados
    const enriched = clients.map((c: any) => {
      const lastAct = c.activities?.[0];

      // Resolver el ejecutivo asignado directo
      const currentOwnerId = c.ownerId || null;
      const currentOwner = c.owner || null;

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
        portfolio: c.agreements?.[0]?.agreement?.name || "Sin asignar",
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

export async function POST(request: NextRequest) {
  try {
    const { requirePermission } = await import("@/lib/server-auth");
    const authResult = await requirePermission(request, "clientes", "create");
    if ("error" in authResult) return authResult.error;

    const body = await request.json();
    const parsed = createClientSchema.safeParse(body);
    if (!parsed.success) return validationError(parsed.error);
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
      assigneeName,
      userId,
      primaryContact,
      additionalContacts,
      legalRepresentatives,
    } = parsed.data;

    // Verificar si el RUT ya existe
    const existingClient = await prisma.client.findUnique({
      where: { rut },
    });

    if (existingClient) {
      return NextResponse.json(
        { error: `El RUT ya está registrado — ${existingClient.name}. Si necesitas trabajar con esta empresa, contacta a tu jefatura para reasignación.` },
        { status: 400 }
      );
    }

    // Resolver el creador/dueño del cliente:
    //  1. ownerId explícito en el body
    //  2. userId (usuario logueado al crear)
    //  3. usuario cuyo nombre coincida con assigneeName (cuando se crea desde pipeline)
    let resolvedOwnerId: string | null = ownerId || null;
    if (!resolvedOwnerId && userId) {
      resolvedOwnerId = userId;
    }
    if (!resolvedOwnerId && assigneeName) {
      const u = await prisma.user.findFirst({ where: { name: { contains: assigneeName } } });
      if (u) resolvedOwnerId = u.id;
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
        lastContact: lastContact || "Hoy",
        fleetRenewalMonths: fleetRenewalMonths != null ? Number(fleetRenewalMonths) : null,
        creatorId: userId || resolvedOwnerId,
        ownerId: resolvedOwnerId,
        contacts: {
          create: contactsToCreate,
        },
        agreements: {
          create: agreementIds.map((aid: string) => ({
            agreementId: aid
          }))
        },
        legalRepresentatives: {
          create: (legalRepresentatives || []).map((lr: any) => ({
            name: lr.name.trim().toUpperCase(),
            rut: lr.rut
          }))
        }
      },
      include: {
        contacts: true,
        creator: { select: { id: true, name: true, email: true, phone: true } },
        owner: { select: { id: true, name: true, email: true, phone: true } },
        agreements: { include: { agreement: true } },
        legalRepresentatives: true,
      },
    });

    // --- NUEVO: Crear cadencia inicial "PRE_QUOTE" automáticamente ---
    const { generateCadenceTouches } = await import("@/lib/cadence-service");
    const cadence = await prisma.clientCadence.create({
      data: {
        clientId: newClient.id,
        ownerId: resolvedOwnerId || "system",
        type: "PRE_QUOTE",
        status: "active",
      }
    });
    await generateCadenceTouches(cadence.id, "PRE_QUOTE");
    // --- FIN NUEVO ---

    // Enriquecer la respuesta para compatibilidad de la UI
    const responseData = {
      ...newClient,
      portfolio: newClient.agreements?.[0]?.agreement?.name || "Sin asignar",
      creatorId: newClient.ownerId,
      creator: newClient.owner || null,
    };

    return NextResponse.json(responseData, { status: 201 });
  } catch (error: any) {
    console.error("Error al crear cliente:", error);
    return NextResponse.json(
      { error: "Error interno del servidor" },
      { status: 500 }
    );
  }
}
