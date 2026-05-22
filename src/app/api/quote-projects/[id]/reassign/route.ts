import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

/**
 * POST /api/quote-projects/[id]/reassign
 * Reasigna una cotización a un cliente de una cartera diferente
 * Body: { newClientId: string }
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    const userRole = request.headers.get("x-user-role") || "";
    
    // Solo Administrador y Jefatura pueden reasignar
    if (!["Administrador", "Jefatura"].includes(userRole)) {
      return NextResponse.json(
        { error: "No tienes permisos para reasignar cotizaciones" },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { newClientId } = body;

    if (!newClientId) {
      return NextResponse.json(
        { error: "El cliente destino es obligatorio" },
        { status: 400 }
      );
    }

    // Obtener la cotización actual
    const quote = await prisma.quoteProject.findUnique({
      where: { id },
      include: { client: true },
    });

    if (!quote) {
      return NextResponse.json(
        { error: "Cotización no encontrada" },
        { status: 404 }
      );
    }

    // Obtener el nuevo cliente
    const newClient = await prisma.client.findUnique({
      where: { id: newClientId },
    });

    if (!newClient) {
      return NextResponse.json(
        { error: "Cliente destino no encontrado" },
        { status: 404 }
      );
    }

    // Actualizar la cotización con el nuevo cliente
    const updatedQuote = await prisma.quoteProject.update({
      where: { id },
      data: {
        clientId: newClientId,
      },
      include: {
        client: { select: { id: true, name: true, rut: true, portfolio: true } },
      },
    });

    return NextResponse.json(updatedQuote);
  } catch (error: any) {
    console.error("Error reasignando cotización:", error);
    return NextResponse.json(
      { error: "Error interno del servidor" },
      { status: 500 }
    );
  }
}
