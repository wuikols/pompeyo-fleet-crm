import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { triggerIaReply } from "@/lib/chatIngest";

const GATEWAY = process.env.WHATSAPP_GATEWAY_URL?.replace(/\/$/, "");
const SECRET  = process.env.GATEWAY_SECRET;

/**
 * POST /api/chat-sessions/[id]/ia-assist
 * Dispara una respuesta IA inmediata independientemente del horario o el modo de control.
 * Si WHATSAPP_GATEWAY_URL está configurado, delega al gateway (Railway) donde corre la IA.
 * De lo contrario la genera localmente (next dev / host persistente).
 */
export async function POST(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;

    // Delegar al gateway si está configurado
    if (GATEWAY) {
      const headers: HeadersInit = { "Content-Type": "application/json" };
      if (SECRET) headers["x-gateway-secret"] = SECRET;
      const r = await fetch(`${GATEWAY}/ia-assist/${id}`, { method: "POST", headers });
      const data = await r.json();
      return NextResponse.json(data, { status: r.status });
    }

    const session = await prisma.chatSession.findUnique({
      where: { id },
      include: { client: { select: { name: true } } },
    });
    if (!session) return NextResponse.json({ error: "Sesión no encontrada" }, { status: 404 });

    triggerIaReply(id, session).catch(console.error);
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("ia-assist error:", e);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}
