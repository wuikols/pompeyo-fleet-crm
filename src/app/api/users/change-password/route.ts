import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/server-auth";
import bcrypt from "bcryptjs";
import { changePasswordSchema, validationError } from "@/lib/schemas";
import { auditLog, getRequestMeta } from "@/lib/audit";

export async function POST(request: NextRequest) {
  const auth = requireAuth(request);
  if ("error" in auth) return auth.error;

  try {
    const body = await request.json();
    const parsed = changePasswordSchema.safeParse(body);
    if (!parsed.success) return validationError(parsed.error);
    const { userId, currentPassword, newPassword } = parsed.data;

    // Solo el propio usuario puede cambiar su contraseña
    if (auth.user.id !== userId) {
      return NextResponse.json({ error: "No autorizado" }, { status: 403 });
    }

    const user = await prisma.user.findUnique({ where: { id: userId } });

    if (!user) {
      return NextResponse.json({ error: "Usuario no encontrado" }, { status: 404 });
    }

    const isHashed = user.password.startsWith("$2");
    const currentValid = isHashed
      ? await bcrypt.compare(currentPassword, user.password)
      : user.password === currentPassword;

    const { ip, userAgent } = getRequestMeta(request);

    if (!currentValid) {
      auditLog({ userId: auth.user.id, userEmail: auth.user.email, userRole: auth.user.role,
        action: "PASSWORD_CHANGE", entityType: "User", entityId: userId,
        description: "Intento fallido de cambio de contraseña (contraseña actual incorrecta)",
        ip, userAgent, success: false });
      return NextResponse.json(
        { error: "La contraseña actual es incorrecta" },
        { status: 400 }
      );
    }

    const hashed = await bcrypt.hash(newPassword, 10);
    await prisma.user.update({ where: { id: userId }, data: { password: hashed } });

    auditLog({ userId: auth.user.id, userEmail: auth.user.email, userRole: auth.user.role,
      action: "PASSWORD_CHANGE", entityType: "User", entityId: userId,
      description: "Contraseña cambiada exitosamente", ip, userAgent });

    return NextResponse.json({ success: true, message: "Contraseña actualizada correctamente" });
  } catch (error: any) {
    console.error("Error al cambiar contraseña:", error);
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}
