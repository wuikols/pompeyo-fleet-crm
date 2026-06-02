import { NextRequest, NextResponse } from "next/server";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const portfolio = await prisma.portfolio.findUnique({ where: { id } });
    if (!portfolio) {
      return NextResponse.json({ error: "Cartera no encontrada" }, { status: 404 });
    }
    // Adjuntar owner si existe
    let owner = null;
    if (portfolio.ownerId) {
      owner = await prisma.user.findUnique({
        where: { id: portfolio.ownerId },
        select: { id: true, name: true, email: true, role: true, position: true, phone: true },
      });
    }
    // Clientes de la cartera (por nombre, ya que el campo Client.portfolio es String)
    const clients = await prisma.client.findMany({
      where: { portfolio: portfolio.name },
      include: { contacts: true },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ ...portfolio, owner, clients });
  } catch (error) {
    console.error("Error al obtener cartera:", error);
    return NextResponse.json({ error: "Error al obtener cartera" }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const body = await request.json();

    const existing = await prisma.portfolio.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Cartera no encontrada" }, { status: 404 });
    }

    const { name, region, ownerId, targetRevenue } = body;

    // Si el nombre cambió, actualizar en cascada los clientes asociados
    if (name && name.trim() !== existing.name) {
      const duplicate = await prisma.portfolio.findUnique({ where: { name: name.trim() } });
      if (duplicate) {
        return NextResponse.json({ error: "Ya existe una cartera con ese nombre" }, { status: 409 });
      }
      await prisma.client.updateMany({
        where: { portfolio: existing.name },
        data: { portfolio: name.trim() },
      });
    }

    const updated = await prisma.portfolio.update({
      where: { id },
      data: {
        ...(name !== undefined && { name: name.trim() }),
        ...(region !== undefined && { region: region.trim() }),
        ...(ownerId !== undefined && { ownerId: ownerId || null }),
        ...(targetRevenue !== undefined && { targetRevenue: parseFloat(targetRevenue) || 0 }),
      },
    });

    // Traspaso de cartera: si el ownerId cambió, reasignar todas las oportunidades
    // de los clientes en esta cartera al nuevo ejecutivo.
    if (ownerId !== undefined && ownerId !== existing.ownerId) {
      const finalPortfolioName = (name && name.trim() !== existing.name) ? name.trim() : existing.name;
      
      // Actualizar creatorId de todos los clientes pertenecientes a esta cartera
      await prisma.client.updateMany({
        where: { portfolio: finalPortfolioName },
        data: { creatorId: ownerId || null },
      });

      const clientsInPortfolio = await prisma.client.findMany({
        where: { portfolio: finalPortfolioName },
        select: { id: true },
      });
      const clientIds = clientsInPortfolio.map((c) => c.id);
      if (clientIds.length > 0) {
        await prisma.opportunity.updateMany({
          where: { clientId: { in: clientIds } },
          data: { assigneeId: ownerId || null },
        });
      }
    }

    return NextResponse.json(updated);
  } catch (error) {
    console.error("Error al actualizar cartera:", error);
    return NextResponse.json({ error: "Error al actualizar cartera" }, { status: 500 });
  }
}

export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;

    const existing = await prisma.portfolio.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Cartera no encontrada" }, { status: 404 });
    }

    // Desasignar clientes: pasar a "Sin asignar"
    await prisma.client.updateMany({
      where: { portfolio: existing.name },
      data: { portfolio: "Sin asignar" },
    });

    await prisma.portfolio.delete({ where: { id } });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error al eliminar cartera:", error);
    return NextResponse.json({ error: "Error al eliminar cartera" }, { status: 500 });
  }
}
