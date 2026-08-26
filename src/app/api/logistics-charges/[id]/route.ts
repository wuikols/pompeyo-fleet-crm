import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/server-auth";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = requireRole(req, ["Administrador", "Jefatura"]);
  if ("error" in auth) return auth.error;
  const { id } = await params;
  try {
    const body = await req.json();
    const data: { nombre?: string; monto?: number } = {};
    if (typeof body.nombre === "string") data.nombre = body.nombre.trim() || "Nuevo Cargo";
    if (typeof body.monto === "number" && Number.isFinite(body.monto)) data.monto = body.monto;

    const updated = await prisma.logisticsCharge.update({ where: { id }, data });
    return NextResponse.json(updated);
  } catch (e) {
    console.error("Error al actualizar cargo de logística:", e);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = requireRole(req, ["Administrador", "Jefatura"]);
  if ("error" in auth) return auth.error;
  const { id } = await params;
  try {
    await prisma.logisticsCharge.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (e) {
    console.error("Error al eliminar cargo de logística:", e);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}
