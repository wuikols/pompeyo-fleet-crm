import { NextResponse } from "next/server";
import { stopWhatsApp } from "@/lib/whatsapp";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const GATEWAY = process.env.WHATSAPP_GATEWAY_URL?.replace(/\/$/, "");
const SECRET  = process.env.GATEWAY_SECRET;

function gatewayHeaders() {
  const h: HeadersInit = { "Content-Type": "application/json" };
  if (SECRET) h["x-gateway-secret"] = SECRET;
  return h;
}

export async function POST() {
  try {
    if (GATEWAY) {
      const r = await fetch(`${GATEWAY}/disconnect`, {
        method: "POST",
        headers: gatewayHeaders(),
      });
      const data = await r.json();
      return NextResponse.json(data, { status: r.status });
    }

    const status = await stopWhatsApp();
    return NextResponse.json(status);
  } catch (e) {
    console.error("WhatsApp disconnect error:", e);
    return NextResponse.json({ error: "No se pudo desvincular" }, { status: 500 });
  }
}
