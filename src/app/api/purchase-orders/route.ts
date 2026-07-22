import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/server-auth";

export async function GET(request: Request) {
  const authResult = await requirePermission(request as any, "cotizaciones", "view");
  if ("error" in authResult) return authResult.error;

  try {
    const { searchParams } = new URL(request.url);
    const clientId = searchParams.get("clientId");

    if (!clientId) {
      return NextResponse.json({ error: "clientId is required" }, { status: 400 });
    }

    const orders = await prisma.purchaseOrder.findMany({
      where: { clientId },
      include: {
        quoteProject: {
          select: {
            name: true,
            stage: true,
            quotes: {
              select: { id: true, folio: true, kind: true, status: true },
              orderBy: { kind: "asc" },
            },
          },
        },
        salesNote: { select: { id: true, status: true, folio: true } }
      },
      orderBy: { createdAt: 'desc' }
    });

    return NextResponse.json(orders);
  } catch (error) {
    console.error("Error fetching purchase orders:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
