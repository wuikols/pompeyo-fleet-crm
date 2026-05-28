import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// GET /api/chat-sessions?clientId=xxx  →  lista sesiones del cliente
// GET /api/chat-sessions               →  lista todas (admin)
export async function GET(req: NextRequest) {
  try {
    const clientId = req.nextUrl.searchParams.get("clientId");
    const sessions = await prisma.chatSession.findMany({
      where: clientId ? { clientId } : undefined,
      include: {
        client:  { select: { id: true, name: true, rut: true } },
        contact: { select: { id: true, name: true, phone: true, role: true } },
        messages: {
          orderBy: { createdAt: "desc" },
          take: 1,
          select: { content: true, role: true, createdAt: true },
        },
      },
      orderBy: { updatedAt: "desc" },
    });
    return NextResponse.json(sessions);
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}

// POST /api/chat-sessions  →  crear/obtener sesión para (clientId, contactId)
export async function POST(req: NextRequest) {
  try {
    const { clientId, contactId } = await req.json();
    if (!clientId) return NextResponse.json({ error: "clientId requerido" }, { status: 400 });

    const session = await prisma.chatSession.upsert({
      where: { clientId_contactId: { clientId, contactId: contactId ?? null } },
      create: { clientId, contactId: contactId ?? null, controlMode: "auto" },
      update: {},
      include: {
        client:  { select: { id: true, name: true, rut: true } },
        contact: { select: { id: true, name: true, phone: true, role: true } },
        messages: { orderBy: { createdAt: "asc" }, take: 50 },
      },
    });
    return NextResponse.json(session, { status: 201 });
  } catch (e: any) {
    console.error(e);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}
