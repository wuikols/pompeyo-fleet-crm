import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getStatus } from "@/lib/whatsapp";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const GATEWAY = process.env.WHATSAPP_GATEWAY_URL?.replace(/\/$/, "");
const SECRET  = process.env.GATEWAY_SECRET;

function gatewayHeaders() {
  const h: HeadersInit = { "Content-Type": "application/json" };
  if (SECRET) h["x-gateway-secret"] = SECRET;
  return h;
}

export async function GET() {
  try {
    // Si hay gateway externo (Railway) → proxy
    if (GATEWAY) {
      const r = await fetch(`${GATEWAY}/status`, { headers: gatewayHeaders(), cache: "no-store" });
      const data = await r.json();
      return NextResponse.json(data, { status: r.status });
    }

    // Sin gateway → singleton local (solo en next dev / host persistente)
    const mem = getStatus();
    const row = await prisma.whatsAppConnection.findFirst();
    return NextResponse.json({
      status:      mem.status !== "disconnected" ? mem.status : (row?.status ?? "disconnected"),
      qr:          mem.qr,
      phoneNumber: mem.phoneNumber ?? row?.phoneNumber ?? null,
      linkedByName: row?.linkedByName ?? null,
    });
  } catch (e) {
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}
