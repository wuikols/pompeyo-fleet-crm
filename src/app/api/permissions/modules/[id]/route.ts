import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const userRole = req.headers.get("x-user-role");
    if (userRole !== "Administrador") {
      return NextResponse.json({ error: "No dispones de suficientes permisos para esto" }, { status: 403 });
    }
    const { id } = await params;
    const body = await req.json();

    const mod = await prisma.appModule.findUnique({ where: { id } });
    if (!mod) return NextResponse.json({ error: "Módulo no encontrado" }, { status: 404 });

    const updated = await prisma.appModule.update({
      where: { id },
      data: {
        ...(body.isActive !== undefined ? { isActive: body.isActive } : {}),
      },
    });
    return NextResponse.json(updated);
  } catch (e: any) {
    console.error("PATCH module error:", e);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}
