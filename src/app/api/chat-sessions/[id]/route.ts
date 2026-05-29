import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { pusherServer, chatChannel, clientChannel } from "@/lib/pusher";
import { shouldIaRespond } from "@/lib/businessHours";
import { triggerIaReply } from "@/lib/chatIngest";

// GET /api/chat-sessions/[id]  →  mensajes de la sesión
export async function GET(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const session = await prisma.chatSession.findUnique({
      where: { id },
      include: {
        client:  { select: { id: true, name: true, rut: true } },
        contact: { select: { id: true, name: true, phone: true, role: true } },
        messages: { orderBy: { createdAt: "asc" } },
      },
    });
    if (!session) return NextResponse.json({ error: "No encontrado" }, { status: 404 });
    return NextResponse.json(session);
  } catch (e) {
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}

// PATCH /api/chat-sessions/[id]  →  cambiar controlMode
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const body = await req.json();
    const session = await prisma.chatSession.update({
      where: { id },
      data: { controlMode: body.controlMode },
    });
    return NextResponse.json(session);
  } catch (e) {
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}

// POST /api/chat-sessions/[id]  →  enviar mensaje (agente o cliente)
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const { content, role, senderName } = await req.json();
    if (!content?.trim()) return NextResponse.json({ error: "Mensaje vacío" }, { status: 400 });

    const session = await prisma.chatSession.findUnique({
      where: { id },
      include: { client: true },
    });
    if (!session) return NextResponse.json({ error: "Sesión no encontrada" }, { status: 404 });

    // Guardar mensaje
    const message = await prisma.chatMessage.create({
      data: {
        sessionId: id,
        role:      role || "agent",
        senderName: senderName || null,
        content:   content.trim(),
        status:    "sent",
      },
    });

    // Actualizar updatedAt de la sesión
    await prisma.chatSession.update({ where: { id }, data: { updatedAt: new Date() } });

    // Broadcast por Pusher (si está configurado)
    if (pusherServer) {
      await pusherServer.trigger(chatChannel(id), "new-message", message);
      await pusherServer.trigger(clientChannel(session.clientId), "session-updated", {
        sessionId: id, lastMessage: message,
      });
    }

    // Si el mensaje es del cliente y el control es "auto" o "ia" → intentar respuesta IA
    if (role === "client" && session.controlMode !== "human") {
      const iaActive = session.controlMode === "ia" || shouldIaRespond();
      if (iaActive) {
        // Respuesta IA en background (no bloqueante)
        triggerIaReply(id, session).catch(console.error);
      }
    }

    return NextResponse.json(message, { status: 201 });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}
