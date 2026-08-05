import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { generateCadenceTouches } from "@/lib/cadence-service";
import { CONTACT_ACTIVITY_TYPES } from "@/lib/activity-types";

export async function GET(request: NextRequest) {
  try {
    const { requirePermission } = await import("@/lib/server-auth");
    const authResult = await requirePermission(request, "negocios", "view");
    if ("error" in authResult) return authResult.error;

    // ── Reparación: stageEnteredAt de negocios existentes (campo nuevo) ──────
    // Estos negocios nunca tuvieron esta fecha porque el campo es nuevo. Se repara
    // UNA vez con la mejor fuente que sí quedó intacta (no se toca updatedAt genérico
    // en ninguna transición): para etapas avanzadas, la última actualización real del
    // QuoteProject del cliente; si no hay, la fecha de creación del propio negocio.
    const oppsSinStageDate = await prisma.opportunity.findMany({
      where: { stageEnteredAt: null },
      select: {
        id: true, stage: true, createdAt: true,
        client: { select: { quoteProjects: { select: { updatedAt: true }, orderBy: { updatedAt: "desc" }, take: 1 } } },
      },
    });
    if (oppsSinStageDate.length > 0) {
      await Promise.all(
        oppsSinStageDate.map((o) => {
          const advanced = ["COTIZACION_ENVIADA", "ORDEN_COMPRA", "FACTURADO"].includes(o.stage);
          const proxyDate = (advanced && o.client?.quoteProjects[0]?.updatedAt) || o.createdAt;
          return prisma.opportunity.update({ where: { id: o.id }, data: { stageEnteredAt: proxyDate } });
        })
      );
    }

    // ── Disparador 0: Backfill de ejecutivo asignado ─────────────────────────
    // Oportunidades sin assigneeId cuyo cliente sí tiene dueño de cartera (ownerId)
    // → se les copia el ejecutivo, para que el filtro por ejecutivo funcione.
    const oppsSinEjecutivo = await prisma.opportunity.findMany({
      where: { assigneeId: null, client: { ownerId: { not: null } } },
      select: { id: true, client: { select: { ownerId: true } } },
    });
    if (oppsSinEjecutivo.length > 0) {
      await Promise.all(
        oppsSinEjecutivo.map((o) =>
          prisma.opportunity.update({
            where: { id: o.id },
            data: { assigneeId: o.client!.ownerId },
          })
        )
      );
    }

    // ── Disparador 1: Generación de Oportunidad ──────────────────────────────
    // Clientes activos sin ninguna oportunidad activa (no-FRACASADO)
    // → Se les crea automáticamente una en etapa PROSPECTO
    const activeClients = await prisma.client.findMany({
      where: { status: "Activo" },
      include: {
        opportunities: {
          where: { stage: { not: "FRACASADO" } },
        },
      },
    });

    const clientsWithoutActiveOpp = activeClients.filter(
      (c) => c.opportunities.length === 0
    );

    if (clientsWithoutActiveOpp.length > 0) {
      const todayStr = new Date().toLocaleDateString("es-CL", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
      await Promise.all(
        clientsWithoutActiveOpp.map(async (client) => {
          const opp = await prisma.opportunity.create({
            data: {
              amount: 0,
              probability: 10,
              date: todayStr,
              stage: "PROSPECTO",
              stageEnteredAt: new Date(),
              clientId: client.id,
              assigneeId: client.ownerId || null,
            },
          });
          
          // Crear Cadencia PRE_QUOTE
          const cadence = await prisma.clientCadence.create({
            data: {
              clientId: client.id,
              ownerId: "system", // o assigneeId si estuviese asignado
              type: "PRE_QUOTE",
              status: "active"
            }
          });
          await generateCadenceTouches(cadence.id, "PRE_QUOTE");
          
          return opp;
        })
      );
    }

    // ── Disparador 2: Contacto y Calificación ────────────────────────────────
    // Oportunidades en PROSPECTO que ya tienen una actividad de tipo
    // Reunión / Llamada / Cita en Sucursal → avanzan a REUNION_REALIZADA
    const prospectoConActividad = await prisma.opportunity.findMany({
      where: {
        stage: "PROSPECTO",
        activities: {
          some: { type: { in: CONTACT_ACTIVITY_TYPES } },
        },
      },
      select: { id: true },
    });

    if (prospectoConActividad.length > 0) {
      await prisma.opportunity.updateMany({
        where: { id: { in: prospectoConActividad.map((o) => o.id) } },
        data: { stage: "REUNION_REALIZADA", probability: 30, stageEnteredAt: new Date() },
      });
    }

    // ── Disparador 3, 4: Avance por cotizaciones (QuoteProject) ────────────
    // Cada cliente con QuoteProject activo determina la etapa de su oportunidad:
    //  - Cotización en compra real → ORDEN_COMPRA / Ventas (100%)
    //  - Cotización vigente → COTIZACION_ENVIADA (60%)
    // Se respeta FRACASADO (no se reactiva automáticamente).
    const clientsWithQuotes = await prisma.client.findMany({
      where: { quoteProjects: { some: {} } },
      include: {
        quoteProjects: {
          select: {
            stage: true,
            quotes: { select: { status: true, amount: true, kind: true } },
          },
        },
        opportunities: { where: { stage: { not: "FRACASADO" } }, select: { id: true, stage: true, amount: true } },
      },
    });

    for (const c of clientsWithQuotes) {
      if (c.opportunities.length === 0) continue;
      const projectStages = c.quoteProjects.map((q) => q.stage);
      // Monto total = suma del monto vivo (final si existe, si no preliminar) de cada proyecto
      const totalAmount = c.quoteProjects.reduce((sum, q) => {
        const final = q.quotes.find((x) => x.kind === "FINAL");
        const preliminar = q.quotes.find((x) => x.kind === "PRELIMINAR");
        return sum + (final?.amount ?? preliminar?.amount ?? 0);
      }, 0);
      let nextStage: string | null = null;
      let nextProb = 0;
      if (projectStages.includes("facturado")) {
        nextStage = "FACTURADO";
        nextProb = 100;
      } else if (projectStages.includes("compra_real")) {
        nextStage = "ORDEN_COMPRA";
        nextProb = 100;
      } else if (projectStages.includes("vigente")) {
        nextStage = "COTIZACION_ENVIADA";
        nextProb = 60;
      }
      if (!nextStage) continue;

      // Solo avanzar hacia adelante: si ya está en una etapa más avanzada, no retroceder
      const STAGE_ORDER = ["PROSPECTO", "REUNION_REALIZADA", "COTIZACION_ENVIADA", "ORDEN_COMPRA", "FACTURADO"];
      const currentStage = c.opportunities[0].stage;
      const currentIdx = STAGE_ORDER.indexOf(currentStage);
      const nextIdx = STAGE_ORDER.indexOf(nextStage);
      if (nextIdx > currentIdx) {
        await prisma.opportunity.update({
          where: { id: c.opportunities[0].id },
          data: {
            stage: nextStage,
            probability: nextProb,
            amount: totalAmount > 0 ? totalAmount : c.opportunities[0].amount,
            stageEnteredAt: new Date(),
          },
        });

        // Si avanzamos a COTIZACION_ENVIADA, generamos la cadencia POST_QUOTE
        if (nextStage === "COTIZACION_ENVIADA") {
          // Detener cadencia PRE_QUOTE si existía
          await prisma.clientCadence.updateMany({
            where: { clientId: c.id, type: "PRE_QUOTE", status: "active" },
            data: { status: "stopped" }
          });

          // Verificar si ya tiene POST_QUOTE activa
          const existingPost = await prisma.clientCadence.findFirst({
            where: { clientId: c.id, type: "POST_QUOTE", status: "active" }
          });

          if (!existingPost) {
            const newCadence = await prisma.clientCadence.create({
              data: {
                clientId: c.id,
                ownerId: c.ownerId || "system",
                type: "POST_QUOTE",
                status: "active"
              }
            });
            await generateCadenceTouches(newCadence.id, "POST_QUOTE");
          }
        }
      }
    }

    // ── Retornar todas las oportunidades con sus relaciones ──────────────────
    const opportunities = await prisma.opportunity.findMany({
      include: {
        client: {
          include: {
            // Se traen TODOS los proyectos y TODAS sus cotizaciones (no solo la última/activa)
            // porque "Cotizaciones Generadas" debe contar cada cotización real emitida
            // (incluidas recotizaciones), no solo un negocio por cliente.
            quoteProjects: {
              include: {
                quotes: { orderBy: { createdAt: "desc" } }
              },
              orderBy: { createdAt: "desc" }
            },
            // Contacto real más reciente registrado CONTRA EL CLIENTE (no solo contra la
            // oportunidad-sombra): la ficha de cliente registra la mayoría de interacciones
            // con clientId, no con opportunityId, así que sin esto "Clientes Contactados"
            // pierde casi todo el historial real de contacto.
            activities: {
              where: { type: { in: CONTACT_ACTIVITY_TYPES } },
              orderBy: { date: "desc" },
              take: 1,
            },
          }
        },
        assignee: true,
        activities: {
          include: { user: true },
          orderBy: { date: "desc" },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json(opportunities);
  } catch (error: any) {
    console.error("Error al obtener oportunidades:", error);
    return NextResponse.json(
      { error: "Error interno del servidor" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const { requirePermission } = await import("@/lib/server-auth");
    const authResult = await requirePermission(request, "negocios", "create");
    if ("error" in authResult) return authResult.error;

    const body = await request.json();
    const { clientId, company, description, amount, probability, date, contact, assignee, stage = "PROSPECTO" } = body;

    if (!clientId && !company) {
      return NextResponse.json(
        { error: "Se requiere empresa o clientId" },
        { status: 400 }
      );
    }

    // Si viene clientId directo lo usamos; si no, buscamos por nombre
    let client = null;
    if (clientId) {
      client = await prisma.client.findUnique({ where: { id: clientId } });
    } else if (company) {
      client = await prisma.client.findFirst({
        where: { name: { contains: company } },
      });
      if (!client) {
        client = await prisma.client.findFirst({
          where: { name: { contains: company.split(" ")[0] } },
        });
      }
    }

    // Buscar ejecutivo asignado por nombre
    let assigneeUser = null;
    if (assignee && assignee !== "Sin asignar") {
      assigneeUser = await prisma.user.findFirst({
        where: { name: { contains: assignee } },
      });
    }

    const newOpportunity = await prisma.opportunity.create({
      data: {
        amount: amount !== undefined ? Number(amount) : 0,
        probability: probability !== undefined ? Number(probability) : 10,
        date: date || new Date().toLocaleDateString("es-CL"),
        contact: contact || null,
        companyName: !client && company ? company : null,
        stage,
        clientId: client ? client.id : null,
        assigneeId: assigneeUser ? assigneeUser.id : null,
      },
      include: {
        client: true,
        assignee: true,
      },
    });

    if (client && stage === "PROSPECTO") {
      const cadence = await prisma.clientCadence.create({
        data: {
          clientId: client.id,
          ownerId: assigneeUser ? assigneeUser.id : "system",
          type: "PRE_QUOTE",
          status: "active"
        }
      });
      await generateCadenceTouches(cadence.id, "PRE_QUOTE");
    }

    // El cliente Prisma puede estar sin regenerar; guardamos description por SQL directo
    if (description) {
      await prisma.$executeRaw`UPDATE "Opportunity" SET description = ${description} WHERE id = ${newOpportunity.id}`;
    }

    return NextResponse.json({ ...newOpportunity, description: description || null }, { status: 201 });
  } catch (error: any) {
    console.error("Error al crear oportunidad:", error);
    return NextResponse.json(
      { error: "Error interno del servidor" },
      { status: 500 }
    );
  }
}
