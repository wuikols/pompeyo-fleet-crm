import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { checkPermission, FORBIDDEN_RESPONSE } from "@/lib/permissions";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const project = await prisma.quoteProject.findUnique({
      where: { id },
      include: {
        client: { select: { id: true, name: true, rut: true, portfolio: true, creatorId: true, ownerId: true, address: true, comuna: true, region: true, creator: { select: { id: true, name: true, email: true, phone: true } } } },
        quotes: {
          // Solo la cotización ACTIVA de cada kind (ver misma nota en /api/quote-projects).
          where: { active: true },
          include: { vehicles: { orderBy: { orden: "asc" } } },
          orderBy: { kind: "asc" },
        },
        minutas: true,
        purchaseOrder: true,
        salesNote: true,
      },
    });
    if (!project) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return NextResponse.json(project);
  } catch (error) {
    console.error("Error fetching quote project:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

/**
 * PATCH /api/quote-projects/[id]
 * Solo campos del contenedor: name, stage, closedAt.
 * El estado de cada cotización se cambia vía /api/quotes/[id].
 */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const userRole = request.headers.get("x-user-role");
    const userId = request.headers.get("x-user-id");

    const project = await prisma.quoteProject.findUnique({
      where: { id },
      include: { client: true }
    });
    if (!project) return NextResponse.json({ error: "Not found" }, { status: 404 });

    if (userRole === "Vendedor" && userId) {
      const clientOwner = project.client?.ownerId || project.client?.creatorId;
      if (clientOwner && clientOwner !== userId) {
        return NextResponse.json({ error: "No tienes permiso para modificar este proyecto." }, { status: 403 });
      }
    }

    const body = await request.json();
    const data: any = {};
    if (body.name !== undefined) data.name = body.name;
    if (body.stage !== undefined) data.stage = body.stage;
    if (body.closedAt !== undefined) data.closedAt = body.closedAt ? new Date(body.closedAt) : null;
    // Corrección manual de la fecha real de hito (ej. venta/factura registrada con
    // retraso en el CRM): solo Jefatura/Admin, para no dejarla abierta a cualquiera.
    if (body.stageCompraRealAt !== undefined || body.stageFacturadoAt !== undefined) {
      if (userRole !== "Administrador" && userRole !== "Jefatura") {
        return NextResponse.json({ error: "Solo Jefatura/Administrador puede corregir esta fecha." }, { status: 403 });
      }
      if (body.stageCompraRealAt !== undefined) data.stageCompraRealAt = body.stageCompraRealAt ? new Date(body.stageCompraRealAt) : null;
      if (body.stageFacturadoAt !== undefined) data.stageFacturadoAt = body.stageFacturadoAt ? new Date(body.stageFacturadoAt) : null;
    }
    if (body.estimatedPurchaseMonth !== undefined) data.estimatedPurchaseMonth = body.estimatedPurchaseMonth;
    if (body.estimatedPurchaseYear !== undefined) data.estimatedPurchaseYear = body.estimatedPurchaseYear;

    if (body.stage === undefined && (body.estimatedPurchaseMonth !== undefined || body.estimatedPurchaseYear !== undefined)) {
      if (project.stage === "vigente" || project.stage === "venta_futura") {
        const estMonth = body.estimatedPurchaseMonth !== undefined ? body.estimatedPurchaseMonth : project.estimatedPurchaseMonth;
        const estYear = body.estimatedPurchaseYear !== undefined ? body.estimatedPurchaseYear : project.estimatedPurchaseYear;
        const today = new Date();
        const currentYear = today.getFullYear();
        const currentMonth = today.getMonth() + 1;

        if (estYear && estMonth) {
          if (estYear > currentYear || (estYear === currentYear && estMonth > currentMonth)) {
            data.stage = "venta_futura";
          } else {
            data.stage = "vigente";
          }
        } else {
          data.stage = "vigente";
        }
      }
    }

    const updated = await prisma.quoteProject.update({ where: { id }, data });
    return NextResponse.json(updated);
  } catch (error) {
    console.error("Error updating quote project:", error);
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
        const project = await prisma.quoteProject.findUnique({ where: { id }, include: { client: true } });
        const clientOwner = project?.client?.ownerId || project?.client?.creatorId;
        if (clientOwner && clientOwner !== userId) {
          return NextResponse.json({ error: "No tienes permiso para eliminar este proyecto." }, { status: 403 });
        }
      }
    }

    const project = await prisma.quoteProject.findUnique({
      where: { id },
      include: { client: true }
    });
    if (!project) return NextResponse.json({ error: "Not found" }, { status: 404 });

    await prisma.quoteProject.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting quote project:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
