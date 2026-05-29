import { NextRequest, NextResponse } from "next/server";
import { startWhatsApp } from "@/lib/whatsapp";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// POST /api/whatsapp/connect → inicia el cliente y comienza a emitir el QR
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const status = await startWhatsApp({ id: body.userId, name: body.userName });
    return NextResponse.json(status);
  } catch (e) {
    console.error("WhatsApp connect error:", e);
    return NextResponse.json({ error: "No se pudo iniciar la conexión" }, { status: 500 });
  }
}
