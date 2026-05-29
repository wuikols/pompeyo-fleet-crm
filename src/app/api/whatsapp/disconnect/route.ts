import { NextResponse } from "next/server";
import { stopWhatsApp } from "@/lib/whatsapp";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// POST /api/whatsapp/disconnect → desvincula la sesión compartida
export async function POST() {
  try {
    const status = await stopWhatsApp();
    return NextResponse.json(status);
  } catch (e) {
    console.error("WhatsApp disconnect error:", e);
    return NextResponse.json({ error: "No se pudo desvincular" }, { status: 500 });
  }
}
