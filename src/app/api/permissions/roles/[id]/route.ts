import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const role = await prisma.role.findUnique({
      where: { id },
      include: {
        permissions: {
          include: { module: true },
          orderBy: { module: { order: "asc" } },
        },
      },
    });
    if (!role) return NextResponse.json({ error: "Rol no encontrado" }, { status: 404 });
    return NextResponse.json(role);
  } catch (e: any) {
    console.error("GET role error:", e);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}

// PATCH: update role metadata OR update all permissions (bulk)
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const userRole = req.headers.get("x-user-role");
    if (userRole !== "Administrador") {
      return NextResponse.json({ error: "No dispones de suficientes permisos para esto" }, { status: 403 });
    }
    const { id } = await params;
    const body = await req.json();
    const role = await prisma.role.findUnique({ where: { id } });
    if (!role) return NextResponse.json({ error: "Rol no encontrado" }, { status: 404 });

    // If body has "permissions" array → bulk update permissions
    if (Array.isArray(body.permissions)) {
      const results = await Promise.all(
        body.permissions.map(async (p: {
          moduleId: string;
          canView: boolean; canCreate: boolean; canEdit: boolean;
          canDelete: boolean; canExport: boolean; canApprove: boolean; ownOnly: boolean; teamOnly: boolean;
        }) => {
          const { moduleId, ...perms } = p;
          return prisma.rolePermission.upsert({
            where: { roleId_moduleId: { roleId: id, moduleId } },
            update: perms,
            create: { roleId: id, moduleId, ...perms },
          });
        })
      );
      return NextResponse.json({ updated: results.length });
    }

    // Otherwise update role metadata
    const { label, color } = body;
    const updated = await prisma.role.update({
      where: { id },
      data: {
        ...(label ? { label: label.trim() } : {}),
        ...(color !== undefined ? { color } : {}),
      },
    });
    return NextResponse.json(updated);
  } catch (e: any) {
    console.error("PATCH role error:", e);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const userRole = req.headers.get("x-user-role");
    if (userRole !== "Administrador") {
      return NextResponse.json({ error: "No dispones de suficientes permisos para esto" }, { status: 403 });
    }
    const { id } = await params;
    const role = await prisma.role.findUnique({ where: { id } });
    if (!role) return NextResponse.json({ error: "Rol no encontrado" }, { status: 404 });
    if (role.isSystem) {
      return NextResponse.json({ error: "No dispones de suficientes permisos para esto" }, { status: 403 });
    }
    await prisma.role.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (e: any) {
    console.error("DELETE role error:", e);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}
