import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getStatus } from "@/lib/whatsapp";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /api/whatsapp/status → estado compartido (status, QR si aplica, número, quién vinculó)
export async function GET() {
  try {
    const mem = getStatus();
    const row = await prisma.whatsAppConnection.findFirst();
    return NextResponse.json({
      status: mem.status !== "disconnected" ? mem.status : (row?.status ?? "disconnected"),
      qr: mem.qr,
      phoneNumber: mem.phoneNumber ?? row?.phoneNumber ?? null,
      linkedByName: row?.linkedByName ?? null,
    });
  } catch (e) {
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}
