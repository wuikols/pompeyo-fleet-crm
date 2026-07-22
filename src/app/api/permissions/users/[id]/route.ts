import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// GET: user's role info + overrides
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const user = await prisma.user.findUnique({
      where: { id },
      select: { id: true, name: true, role: true, customRoleId: true,
        permOverrides: { include: { module: true } } },
    });
    if (!user) return NextResponse.json({ error: "Usuario no encontrado" }, { status: 404 });
    return NextResponse.json(user);
  } catch (e: any) {
    console.error("GET user permissions error:", e);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}

// PATCH: update user overrides + optionally customRoleId
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const userRole = req.headers.get("x-user-role");
    if (userRole !== "Administrador") {
      return NextResponse.json({ error: "No dispones de suficientes permisos para esto" }, { status: 403 });
    }
    const { id } = await params;
    const body = await req.json();

    const user = await prisma.user.findUnique({ where: { id } });
    if (!user) return NextResponse.json({ error: "Usuario no encontrado" }, { status: 404 });

    // Update customRoleId if provided
    if (body.customRoleId !== undefined) {
      await prisma.user.update({
        where: { id },
        data: { customRoleId: body.customRoleId || null },
      });
    }

    // Bulk upsert permission overrides
    if (Array.isArray(body.overrides)) {
      for (const ov of body.overrides) {
        const { moduleId, canView, canCreate, canEdit, canDelete, canExport, canApprove, ownOnly, teamOnly, clear } = ov;
        if (clear) {
          // Remove override for this module (revert to role default)
          await prisma.userPermission.deleteMany({ where: { userId: id, moduleId } });
        } else {
          await prisma.userPermission.upsert({
            where: { userId_moduleId: { userId: id, moduleId } },
            update: { canView, canCreate, canEdit, canDelete, canExport, canApprove, ownOnly, teamOnly },
            create: { userId: id, moduleId, canView, canCreate, canEdit, canDelete, canExport, canApprove, ownOnly, teamOnly },
          });
        }
      }
    }

    return NextResponse.json({ ok: true });
  } catch (e: any) {
    console.error("PATCH user permissions error:", e);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}
