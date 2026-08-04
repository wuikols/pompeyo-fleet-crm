import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/server-auth";

export async function POST(request: NextRequest) {
  try {
    const authResult = await requirePermission(request, "clientes", "edit");
    if ("error" in authResult) return authResult.error;

    const body = await request.json();
    const { cadenceId, touchId, result, completedAt } = body;

    if (!cadenceId || !touchId) {
      return NextResponse.json({ error: "Faltan parámetros cadenceId o touchId" }, { status: 400 });
    }

    const cadence = await prisma.clientCadence.findUnique({
      where: { id: cadenceId },
      include: { touches: { orderBy: { touchNumber: "asc" } } }
    });

    if (!cadence) {
      return NextResponse.json({ error: "Cadencia no encontrada" }, { status: 404 });
    }

    const currentTouch = cadence.touches.find(t => t.id === touchId);
    if (!currentTouch) {
      return NextResponse.json({ error: "Toque no encontrado" }, { status: 404 });
    }

    // 1. Marcar el toque actual como completado
    await prisma.cadenceTouch.update({
      where: { id: touchId },
      data: {
        completedAt: completedAt ? new Date(completedAt) : new Date(),
        result: result || "Completado",
      }
    });

    // 2. Si es el último toque de la cadencia, marcarla completa o detenida
    const isLastTouch = currentTouch.touchNumber === cadence.touches.length;
    if (isLastTouch) {
      const finalStatus = (cadence.type === "PRE_QUOTE" && result !== "Contactado") ? "stopped" : "completed";
      await prisma.clientCadence.update({
        where: { id: cadenceId },
        data: { status: finalStatus }
      });
    }

    return NextResponse.json({ success: true, message: "Toque completado exitosamente" });
  } catch (error) {
    console.error("Error al avanzar la cadencia:", error);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}
