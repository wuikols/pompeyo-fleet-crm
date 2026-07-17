import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const modules = await prisma.appModule.findMany({
      orderBy: { order: "asc" },
    });
    return NextResponse.json(modules);
  } catch (e: any) {
    console.error("GET modules error:", e);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const userRole = request.headers.get("x-user-role");
    if (userRole !== "Administrador") {
      return NextResponse.json({ error: "No dispones de suficientes permisos para esto" }, { status: 403 });
    }
    const { key, label, description, icon } = await request.json();
    if (!key?.trim() || !label?.trim()) {
      return NextResponse.json({ error: "key y label son requeridos" }, { status: 400 });
    }
    const existing = await prisma.appModule.findUnique({ where: { key: key.trim() } });
    if (existing) {
      return NextResponse.json({ error: "Ya existe un módulo con esa clave" }, { status: 409 });
    }
    const count = await prisma.appModule.count();
    const mod = await prisma.appModule.create({
      data: {
        key: key.trim().toLowerCase().replace(/\s+/g, "_"),
        label: label.trim(),
        description: description?.trim() || null,
        icon: icon?.trim() || null,
        isSystem: false,
        isActive: true,
        order: count + 1,
      },
    });
    return NextResponse.json(mod, { status: 201 });
  } catch (e: any) {
    console.error("POST module error:", e);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}
