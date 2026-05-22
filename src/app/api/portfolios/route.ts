import { NextRequest, NextResponse } from "next/server";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const ownerId = searchParams.get("ownerId");

    const portfolios = await prisma.portfolio.findMany({
      where: ownerId ? { ownerId } : undefined,
      orderBy: { name: "asc" },
    });

    const result = await Promise.all(
      portfolios.map(async (p) => {
        const clients = await prisma.client.findMany({
          where: { portfolio: p.name },
          include: {
            opportunities: { where: { stage: "ORDEN_COMPRA" } },
          },
        });

        const clientCount = clients.length;
        const totalVehicles = clients.reduce((sum, c) => sum + c.vehicles, 0);
        const achievedRevenue = clients.reduce(
          (sum, c) =>
            sum + c.opportunities.reduce((s, o) => s + o.amount, 0),
          0
        );

        const owner = p.ownerId
          ? await prisma.user.findUnique({
              where: { id: p.ownerId },
              select: { id: true, name: true, role: true, email: true, position: true },
            })
          : null;

        return { ...p, clientCount, totalVehicles, achievedRevenue, owner };
      })
    );

    return NextResponse.json(result);
  } catch (error) {
    console.error("Error al obtener carteras:", error);
    return NextResponse.json({ error: "Error al obtener carteras" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { name, region, ownerId, targetRevenue } = body;

    if (!name?.trim()) {
      return NextResponse.json({ error: "El nombre es requerido" }, { status: 400 });
    }
    if (!region?.trim()) {
      return NextResponse.json({ error: "La región es requerida" }, { status: 400 });
    }

    const existing = await prisma.portfolio.findUnique({ where: { name: name.trim() } });
    if (existing) {
      return NextResponse.json({ error: "Ya existe una cartera con ese nombre" }, { status: 409 });
    }

    const portfolio = await prisma.portfolio.create({
      data: {
        name: name.trim(),
        region: region.trim(),
        ownerId: ownerId || null,
        targetRevenue: parseFloat(targetRevenue) || 0,
      },
    });

    return NextResponse.json(portfolio, { status: 201 });
  } catch (error) {
    console.error("Error al crear cartera:", error);
    return NextResponse.json({ error: "Error al crear cartera" }, { status: 500 });
  }
}
