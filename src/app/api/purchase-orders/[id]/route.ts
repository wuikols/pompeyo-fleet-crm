import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const body = await request.json();
    const { status, clientReference, noDocumentation, observations } = body;

    const currentOrder = await prisma.purchaseOrder.findUnique({ where: { id } });
    if (!currentOrder) return NextResponse.json({ error: "Not found" }, { status: 404 });

    const updateData: any = {};
    if (status) updateData.status = status;
    if (clientReference !== undefined) updateData.clientReference = clientReference;
    if (noDocumentation !== undefined) {
      updateData.noDocumentation = noDocumentation;
      if (noDocumentation && !status) updateData.status = "sin_documentacion";
    }
    if (observations !== undefined) updateData.observations = observations;

    if ((status === "recibida" || updateData.status === "sin_documentacion") && currentOrder.status === "pendiente") {
        updateData.receivedAt = new Date();
    }

    const updatedOrder = await prisma.purchaseOrder.update({
      where: { id },
      data: updateData,
    });

    return NextResponse.json(updatedOrder);
  } catch (error) {
    console.error("Error updating purchase order:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
