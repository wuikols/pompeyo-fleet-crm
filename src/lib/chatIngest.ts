/**
 * chatIngest — lógica compartida de ingreso de mensajes y respuesta de la IA.
 * Usado por el API /api/chat-sessions/[id] (mensajes del agente/cliente desde el CRM)
 * y por el gateway de WhatsApp (mensajes entrantes reales del cliente).
 */

import { prisma } from "@/lib/prisma";
import { pusherServer, chatChannel, clientChannel } from "@/lib/pusher";
import { shouldIaRespond } from "@/lib/businessHours";

type SessionLike = {
  id: string;
  clientId: string;
  controlMode: string;
  client?: { name?: string | null } | null;
};

/** Genera y publica una respuesta de la IA si hay API key y la config lo permite. */
export async function triggerIaReply(sessionId: string, session: SessionLike) {
  try {
    const apiKey = process.env.OPENROUTER_API_KEY;
    if (!apiKey) return;

    const config = await prisma.aiChatConfig.findFirst();
    if (!config?.autoReply) return;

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
      ...history.map((m) => ({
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

/**
 * Ingresa un mensaje entrante del cliente (rol "client"), lo persiste, lo difunde por Pusher
 * y dispara la respuesta de la IA si corresponde (control != human y horario/festivo lo permiten).
 */
export async function ingestClientMessage(params: {
  sessionId: string;
  content: string;
  senderName?: string | null;
}) {
  const { sessionId, content, senderName } = params;
  const session = await prisma.chatSession.findUnique({
    where: { id: sessionId },
    include: { client: { select: { name: true } } },
  });
  if (!session) return;

  const message = await prisma.chatMessage.create({
    data: { sessionId, role: "client", senderName: senderName ?? null, content: content.trim(), status: "sent" },
  });
  await prisma.chatSession.update({ where: { id: sessionId }, data: { updatedAt: new Date() } });

  if (pusherServer) {
    await pusherServer.trigger(chatChannel(sessionId), "new-message", message);
    await pusherServer.trigger(clientChannel(session.clientId), "session-updated", {
      sessionId, lastMessage: message,
    });
  }

  if (session.controlMode !== "human") {
    const iaActive = session.controlMode === "ia" || shouldIaRespond();
    if (iaActive) triggerIaReply(sessionId, session).catch(console.error);
  }

  return message;
}
