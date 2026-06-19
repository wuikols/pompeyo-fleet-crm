import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { checkPermission, FORBIDDEN_RESPONSE } from "@/lib/permissions";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const opportunity = await prisma.opportunity.findUnique({
      where: { id },
      include: {
        client: true,
        assignee: true,
      },
    });

    if (!opportunity) {
      return NextResponse.json(
        { error: "Oportunidad no encontrada" },
        { status: 404 }
      );
    }

    return NextResponse.json(opportunity);
  } catch (error: any) {
    console.error("Error al obtener oportunidad:", error);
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
    const { company, amount, probability, date, contact, assignee, stage } = body;

    const opportunity = await prisma.opportunity.findUnique({
      where: { id },
    });

    if (!opportunity) {
      return NextResponse.json(
        { error: "Oportunidad no encontrada" },
        { status: 404 }
      );
    }

    // 1. Si viene una nueva empresa, buscarla y actualizar clientId
    let clientId = undefined;
    if (company !== undefined) {
      const client = await prisma.client.findFirst({
        where: {
          name: {
            contains: company,
          },
        },
      });
      clientId = client ? client.id : null;
    }

    // 2. Si viene un nuevo asignado, buscarlo y actualizar assigneeId
    let assigneeId = undefined;
    if (assignee !== undefined) {
      if (assignee === "Sin asignar") {
        assigneeId = null;
      } else {
        const user = await prisma.user.findFirst({
          where: {
            name: {
              contains: assignee,
            },
          },
        });
        assigneeId = user ? user.id : null;
      }
    }

    const updatedOpportunity = await prisma.opportunity.update({
      where: { id },
      data: {
        amount: amount !== undefined ? Number(amount) : undefined,
        probability: probability !== undefined ? Number(probability) : undefined,
        date: date !== undefined ? date : undefined,
        contact: contact !== undefined ? contact : undefined,
        stage: stage !== undefined ? stage : undefined,
        clientId: clientId !== undefined ? clientId : undefined,
        assigneeId: assigneeId !== undefined ? assigneeId : undefined,
      },
      include: {
        client: true,
        assignee: true,
      },
    });

    return NextResponse.json(updatedOpportunity);
  } catch (error: any) {
    console.error("Error al actualizar oportunidad:", error);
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
    const userRole = request.headers.get("x-user-role");
    const userId = request.headers.get("x-user-id") ?? "";

    if (userRole !== "Administrador" && userId) {
      const { allowed } = await checkPermission(userId, "negocios", "delete");
      if (!allowed) return NextResponse.json(FORBIDDEN_RESPONSE, { status: 403 });
    }

    const opportunity = await prisma.opportunity.findUnique({
      where: { id },
    });

    if (!opportunity) {
      return NextResponse.json(
        { error: "Oportunidad no encontrada" },
        { status: 404 }
      );
    }

    await prisma.opportunity.delete({
      where: { id },
    });

    return NextResponse.json({ success: true, message: "Oportunidad eliminada correctamente" });
  } catch (error: any) {
    console.error("Error al eliminar oportunidad:", error);
    return NextResponse.json(
      { error: "Error interno del servidor" },
      { status: 500 }
    );
  }
}
