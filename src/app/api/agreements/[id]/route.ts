import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const { name, code, description, status, userIds } = body;

    const agreement = await prisma.agreement.findUnique({
      where: { id }
    });

    if (!agreement) {
      return NextResponse.json({ error: "Convenio no encontrado" }, { status: 404 });
    }

    if (name && name !== agreement.name) {
      const existing = await prisma.agreement.findUnique({
        where: { name }
      });
      if (existing) {
        return NextResponse.json({ error: "Ya existe otro convenio con este nombre" }, { status: 400 });
      }
    }

    const updated = await prisma.$transaction(async (tx) => {
      // 1. Actualizar convenio
      const agg = await tx.agreement.update({
        where: { id },
        data: {
          name: name !== undefined ? name : undefined,
          code: code !== undefined ? code : undefined,
          description: description !== undefined ? description : undefined,
          status: status !== undefined ? status : undefined
        }
      });

      // 2. Sincronizar visibilidades si vienen especificadas
      if (userIds !== undefined && Array.isArray(userIds)) {
        await tx.agreementVisibility.deleteMany({
          where: {
            agreementId: id,
            NOT: { userId: { in: userIds } }
          }
        });

        for (const uid of userIds) {
          await tx.agreementVisibility.upsert({
            where: {
              agreementId_userId: {
                agreementId: id,
                userId: uid
              }
            },
            update: {},
            create: {
              agreementId: id,
              userId: uid
            }
          });
        }
      }

      return agg;
    });

    return NextResponse.json(updated);
  } catch (error: any) {
    console.error("Error al actualizar convenio:", error);
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const agreement = await prisma.agreement.findUnique({
      where: { id }
    });

    if (!agreement) {
      return NextResponse.json({ error: "Convenio no encontrado" }, { status: 404 });
    }

    await prisma.agreement.delete({
      where: { id }
    });

    return NextResponse.json({ success: true, message: "Convenio eliminado correctamente" });
  } catch (error: any) {
    console.error("Error al eliminar convenio:", error);
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}
