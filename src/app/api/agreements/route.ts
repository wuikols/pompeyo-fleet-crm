import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(request: NextRequest) {
  try {
    const agreements = await prisma.agreement.findMany({
      include: {
        _count: {
          select: { clients: true }
        },
        visibilities: {
          include: {
            user: { select: { id: true, name: true, email: true, role: true } }
          }
        }
      },
      orderBy: { name: "asc" }
    });

    const formatted = agreements.map(a => ({
      id: a.id,
      name: a.name,
      code: a.code,
      description: a.description,
      status: a.status,
      clientCount: a._count.clients,
      visibilities: a.visibilities.map(v => v.user),
      createdAt: a.createdAt,
      updatedAt: a.updatedAt
    }));

    return NextResponse.json(formatted);
  } catch (error: any) {
    console.error("Error al obtener convenios:", error);
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { name, code, description, status, userIds = [] } = body;

    if (!name) {
      return NextResponse.json({ error: "El nombre del convenio es obligatorio" }, { status: 400 });
    }

    const existing = await prisma.agreement.findUnique({
      where: { name }
    });
    if (existing) {
      return NextResponse.json({ error: "Ya existe un convenio con este nombre" }, { status: 400 });
    }

    const newAgreement = await prisma.$transaction(async (tx) => {
      const agg = await tx.agreement.create({
        data: {
          name,
          code: code || null,
          description: description || null,
          status: status || "Activo"
        }
      });

      // Crear visibilidades para los ejecutivos autorizados
      if (Array.isArray(userIds) && userIds.length > 0) {
        await tx.agreementVisibility.createMany({
          data: userIds.map((uid: string) => ({
            agreementId: agg.id,
            userId: uid
          }))
        });
      }

      return agg;
    });

    return NextResponse.json(newAgreement, { status: 201 });
  } catch (error: any) {
    console.error("Error al crear convenio:", error);
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}
