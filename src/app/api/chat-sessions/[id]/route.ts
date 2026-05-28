import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { pusherServer, chatChannel, clientChannel } from "@/lib/pusher";
import { shouldIaRespond } from "@/lib/businessHours";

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

async function triggerIaReply(sessionId: string, session: any) {
  try {
    const apiKey = process.env.OPENROUTER_API_KEY;
    if (!apiKey) return;

    // Cargar config IA
    const config = await prisma.aiChatConfig.findFirst();
    if (!config?.autoReply) return;

    // Últimos 20 mensajes para contexto
    const history = await prisma.chatMessage.findMany({
      where: { sessionId },
      orderBy: { createdAt: "desc" },
      take: 20,
    });
    history.reverse();

    const systemPrompt = config.systemPrompt || "Eres el asistente virtual de Pompeyo Carrasco Flotas. Responde de forma concisa y profesional.";
    const techSheets   = config.techSheets ? `\n\nFichas técnicas disponibles:\n${config.techSheets}` : "";
    const context      = config.extraContext ? `\n\n${config.extraContext}` : "";

    const messages = [
      { role: "system", content: systemPrompt + techSheets + context + `\n\nEmpresa: ${session.client?.name ?? ""}` },
      ...history.map((m: any) => ({
        role:    m.role === "client" ? "user" : "assistant",
        content: m.content,
      })),
    ];

    const res  = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: { "Authorization": `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model: "deepseek/deepseek-r1-0528:free", messages, max_tokens: 512 }),
    });
    const data = await res.json();
    const reply = data.choices?.[0]?.message?.content?.trim();
    if (!reply) return;

    const iaMessage = await prisma.chatMessage.create({
      data: { sessionId, role: "ia", senderName: "Asistente IA", content: reply, status: "sent" },
    });

    if (pusherServer) {
      await pusherServer.trigger(chatChannel(sessionId), "new-message", iaMessage);
      await pusherServer.trigger(clientChannel(session.clientId), "session-updated", {
        sessionId, lastMessage: iaMessage,
      });
    }
  } catch (e) {
    console.error("IA reply error:", e);
  }
}
