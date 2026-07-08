import { NextResponse } from "next/server";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const data = await request.json();

    // Prepare update data, omit undefined or unchanged if not provided (Prisma ignores undefined)
    const updateData: any = { ...data };
    if (data.fechaPrimerPago) {
      updateData.fechaPrimerPago = new Date(data.fechaPrimerPago);
    } else if (data.fechaPrimerPago === "") {
      updateData.fechaPrimerPago = null;
    }

    const sim = await prisma.creditSimulation.update({
      where: { id },
      data: updateData,
    });

    return NextResponse.json(sim);
  } catch (error) {
    console.error("Error updating F&I simulation:", error);
    return NextResponse.json({ error: "Failed to update F&I simulation" }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    await prisma.creditSimulation.delete({
      where: { id },
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting F&I simulation:", error);
    return NextResponse.json({ error: "Failed to delete F&I simulation" }, { status: 500 });
  }
}
