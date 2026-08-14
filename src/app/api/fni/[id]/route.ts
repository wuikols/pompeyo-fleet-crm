import { NextResponse } from "next/server";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

/**
 * Valida y convierte una fecha "YYYY-MM-DD" (input type=date) a Date.
 * Rechaza años fuera de rango (ej: "20263-10-01" por un dígito de más al
 * escribir) que Prisma no logra convertir y hacían caer el endpoint con 500.
 */
function parseFechaPrimerPago(raw: unknown): { ok: true; value: Date | null } | { ok: false; error: string } {
  if (!raw) return { ok: true, value: null };
  const str = String(raw);
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(str);
  if (!match) return { ok: false, error: "Fecha Primer Pago inválida" };
  const year = Number(match[1]);
  if (year < 1950 || year > 2100) {
    return { ok: false, error: `El año de la Fecha Primer Pago (${year}) no es válido` };
  }
  const date = new Date(str);
  if (isNaN(date.getTime())) return { ok: false, error: "Fecha Primer Pago inválida" };
  return { ok: true, value: date };
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const data = await request.json();

    const updateData: any = { ...data };
    if (data.fechaPrimerPago) {
      const fecha = parseFechaPrimerPago(data.fechaPrimerPago);
      if (!fecha.ok) return NextResponse.json({ error: fecha.error }, { status: 400 });
      updateData.fechaPrimerPago = fecha.value;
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
