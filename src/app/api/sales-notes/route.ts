import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const clientId = searchParams.get("clientId");

    if (!clientId) {
      return NextResponse.json({ error: "clientId is required" }, { status: 400 });
    }

    const notes = await prisma.salesNote.findMany({
      where: { clientId },
      include: {
        quoteProject: { select: { name: true, folio: true } },
        purchaseOrder: { select: { folio: true } }
      },
      orderBy: { createdAt: 'desc' }
    });

    return NextResponse.json(notes);
  } catch (error) {
    console.error("Error fetching sales notes:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { clientId, quoteProjectId, purchaseOrderId, amount, observations } = body;

    // Generar Folio NV-XXX
    const count = await prisma.salesNote.count();
    const folio = `NV-${String(count + 1).padStart(3, '0')}`;

    const note = await prisma.salesNote.create({
      data: {
        folio,
        clientId,
        quoteProjectId,
        purchaseOrderId,
        amount: amount || 0,
        observations,
        status: "generada"
      }
    });

    return NextResponse.json(note);
  } catch (error) {
    console.error("Error creating sales note:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
