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

    const updateData: any = { ...data };
    if (data.fechaPrimerPago) {
      updateData.fechaPrimerPago = new Date(data.fechaPrimerPago);
    } else if (data.fechaPrimerPago === "") {
      updateData.fechaPrimerPago = null;
    }

    if (id.startsWith("virtual_")) {
      const vId = id.replace("virtual_", "");
      const vehicle = await prisma.quoteVehicle.findUnique({ where: { id: vId } });
      if (!vehicle) return NextResponse.json({ error: "Vehículo no encontrado" }, { status: 404 });
      
      const calcConfig: any = vehicle.calcConfig || {};
      calcConfig.fni = { ...calcConfig.fni, ...updateData };
      
      await prisma.quoteVehicle.update({
        where: { id: vId },
        data: { calcConfig }
      });
      return NextResponse.json({ id, ...calcConfig.fni });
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
    
    if (id.startsWith("virtual_")) {
      const vId = id.replace("virtual_", "");
      const vehicle = await prisma.quoteVehicle.findUnique({ where: { id: vId } });
      if (vehicle && vehicle.calcConfig) {
        const calcConfig: any = vehicle.calcConfig;
        delete calcConfig.fni;
        await prisma.quoteVehicle.update({
          where: { id: vId },
          data: { calcConfig }
        });
      }
      return NextResponse.json({ success: true });
    }

    await prisma.creditSimulation.delete({
      where: { id },
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting F&I simulation:", error);
    return NextResponse.json({ error: "Failed to delete F&I simulation" }, { status: 500 });
  }
}
