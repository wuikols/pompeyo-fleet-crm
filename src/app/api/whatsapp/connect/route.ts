import { NextRequest, NextResponse } from "next/server";
import { startWhatsApp } from "@/lib/whatsapp";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const GATEWAY = process.env.WHATSAPP_GATEWAY_URL?.replace(/\/$/, "");
const SECRET  = process.env.GATEWAY_SECRET;

function gatewayHeaders() {
  const h: HeadersInit = { "Content-Type": "application/json" };
  if (SECRET) h["x-gateway-secret"] = SECRET;
  return h;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));

    if (GATEWAY) {
      const r = await fetch(`${GATEWAY}/connect`, {
        method: "POST",
        headers: gatewayHeaders(),
        body: JSON.stringify(body),
      });
      const data = await r.json();
      return NextResponse.json(data, { status: r.status });
    }

    const status = await startWhatsApp({ id: body.userId, name: body.userName });
    return NextResponse.json(status);
  } catch (e) {
    console.error("WhatsApp connect error:", e);
    return NextResponse.json({ error: "No se pudo iniciar la conexión" }, { status: 500 });
  }
}
