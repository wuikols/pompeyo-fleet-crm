import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// PATCH /api/clients/bulk-status  { ids: string[], status: "Activo"|"Inactivo" }
export async function PATCH(request: Request) {
  try {
    const { ids, status } = await request.json();
    if (!Array.isArray(ids) || ids.length === 0) {
      return NextResponse.json({ error: "ids requeridos" }, { status: 400 });
    }
    if (status !== "Activo" && status !== "Inactivo") {
      return NextResponse.json({ error: "status inválido" }, { status: 400 });
    }
    await prisma.client.updateMany({ where: { id: { in: ids } }, data: { status } });
    return NextResponse.json({ ok: true, updated: ids.length });
  } catch (e) {
    console.error("bulk-status error:", e);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}
