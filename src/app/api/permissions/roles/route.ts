import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const roles = await prisma.role.findMany({
      orderBy: { createdAt: "asc" },
      include: {
        permissions: {
          include: { module: true },
          orderBy: { module: { order: "asc" } },
        },
      },
    });
    return NextResponse.json(roles);
  } catch (e: any) {
    console.error("GET /api/permissions/roles error:", e);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const userRole = request.headers.get("x-user-role");
    if (userRole !== "Administrador") {
      return NextResponse.json({ error: "No dispones de suficientes permisos para esto" }, { status: 403 });
    }
    const { name, label, color } = await request.json();
    if (!name?.trim() || !label?.trim()) {
      return NextResponse.json({ error: "name y label son requeridos" }, { status: 400 });
    }
    const existing = await prisma.role.findUnique({ where: { name: name.trim() } });
    if (existing) {
      return NextResponse.json({ error: "Ya existe un rol con ese nombre" }, { status: 409 });
    }
    const role = await prisma.role.create({
      data: { name: name.trim(), label: label.trim(), color: color || null, isSystem: false },
    });
    return NextResponse.json(role, { status: 201 });
  } catch (e: any) {
    console.error("POST /api/permissions/roles error:", e);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}
