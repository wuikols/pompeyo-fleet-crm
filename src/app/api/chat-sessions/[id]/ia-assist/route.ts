import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { triggerIaReply } from "@/lib/chatIngest";

/**
 * POST /api/chat-sessions/[id]/ia-assist
 * Dispara una respuesta IA inmediata independientemente del horario laboral o el modo de control.
 * Uso: el agente humano lo activa manualmente cuando quiere que la IA responda sobre
 * vehículos, precios u otra información disponible en los prompts configurados.
 */
export async function POST(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const session = await prisma.chatSession.findUnique({
      where: { id },
      include: { client: { select: { name: true } } },
    });
    if (!session) return NextResponse.json({ error: "Sesión no encontrada" }, { status: 404 });

    // Forzamos la respuesta IA sin revisar horario ni modo de control
    triggerIaReply(id, session).catch(console.error);

    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("ia-assist error:", e);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}
