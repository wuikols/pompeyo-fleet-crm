import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

const APPROVER_ROLES = new Set(["Administrador", "Jefatura", "Gerencia"]);

async function canApprove(userId: string | null, role: string | null): Promise<boolean> {
  if (role && APPROVER_ROLES.has(role)) return true;
  if (!userId) return false;
  const u = await prisma.user.findUnique({ where: { id: userId }, select: { canApproveDeletions: true, role: true } });
  if (!u) return false;
  if (u.canApproveDeletions) return true;
  return APPROVER_ROLES.has(u.role);
}

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const userRole = request.headers.get("x-user-role");
    const userId = request.headers.get("x-user-id");
    const approver = await canApprove(userId, userRole);
    if (!approver) {
      return NextResponse.json({ error: "Solo aprobadores pueden descargar respaldos" }, { status: 403 });
    }

    const req = await prisma.deletionRequest.findUnique({ where: { id } });
    if (!req) return NextResponse.json({ error: "Solicitud no encontrada" }, { status: 404 });
    if (!req.backupSnapshot) {
      return NextResponse.json({ error: "Esta solicitud no tiene respaldo (aún no aprobada)" }, { status: 400 });
    }

    return new NextResponse(req.backupSnapshot, {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "Content-Disposition": `attachment; filename="backup-${id}.json"`,
      },
    });
  } catch (error: any) {
    console.error("Error al descargar respaldo:", error);
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}
