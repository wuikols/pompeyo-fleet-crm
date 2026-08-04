import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/server-auth";
import { CADENCE_PRE_QUOTE, CADENCE_POST_QUOTE, addBusinessDays } from "@/lib/cadence-rules";

export async function POST(request: NextRequest) {
  try {
    const authResult = await requirePermission(request, "clientes", "edit");
    if ("error" in authResult) return authResult.error;

    const body = await request.json();
    const { clientId, ownerId, type } = body; // type = "PRE_QUOTE" o "POST_QUOTE"

    if (!clientId || !ownerId) {
      return NextResponse.json({ error: "Faltan parámetros clientId u ownerId" }, { status: 400 });
    }

    const cadenceType = type === "PRE_QUOTE" ? "PRE_QUOTE" : "POST_QUOTE";
    const rules = cadenceType === "PRE_QUOTE" ? CADENCE_PRE_QUOTE : CADENCE_POST_QUOTE;

    const today = new Date();
    today.setHours(12, 0, 0, 0);

    const cadence = await prisma.clientCadence.create({
      data: {
        clientId,
        ownerId,
        type: cadenceType,
        touches: {
          create: rules.map(rule => ({
            touchNumber: rule.touchNumber,
            scheduledDate: addBusinessDays(today, rule.daysFromStart)
          }))
        }
      },
      include: { touches: true }
    });

    return NextResponse.json(cadence);
  } catch (error) {
    console.error("Error creating cadence:", error);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}
