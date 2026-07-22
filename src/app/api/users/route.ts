import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { validateRUT, formatRUT, cleanRUT, formatPhone } from "@/lib/formatters";
import { requireRole } from "@/lib/server-auth";
import bcrypt from "bcryptjs";
import { createUserSchema, validationError } from "@/lib/schemas";
import { auditLog, getRequestMeta } from "@/lib/audit";

export async function GET(request: NextRequest) {
  const auth = requireRole(request, ["Administrador", "Jefatura"]);
  if ("error" in auth) return auth.error;

  try {
    const users = await prisma.user.findMany({
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json(users);
  } catch (error: any) {
    console.error("Error al obtener usuarios:", error);
    return NextResponse.json(
      { error: "Error interno del servidor" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const auth = requireRole(request, ["Administrador"]);
  if ("error" in auth) return auth.error;
  try {
    const body = await request.json();
    const parsed = createUserSchema.safeParse(body);
    if (!parsed.success) return validationError(parsed.error);
    const { rut, name, email, password, phone, costCenter, branch, position,
            role, status, canReassignPortfolios, canApproveDeletions,
            canExportData, canManageUsers, managerId, replacementId } = parsed.data;

    // Validar y formatear RUT si se provee
    let formattedRut = null;
    if (rut) {
      const cleaned = cleanRUT(rut);
      if (!validateRUT(cleaned)) {
        return NextResponse.json(
          { error: "El RUT ingresado no es válido (Módulo 11 incorrecto)" },
          { status: 400 }
        );
      }
      formattedRut = formatRUT(cleaned);

      const existingRut = await prisma.user.findUnique({ where: { rut: formattedRut } });
      if (existingRut) {
        return NextResponse.json(
          { error: "El RUT ya está registrado para otro usuario" },
          { status: 400 }
        );
      }
    }

    // Verificar si el correo ya existe
    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      return NextResponse.json(
        { error: "El correo electrónico ya está registrado" },
        { status: 400 }
      );
    }

    // Formatear celular si se provee
    const formattedPhone = phone ? formatPhone(phone) : null;

    const hashedPassword = await bcrypt.hash(password, 10);

    const newUser = await prisma.user.create({
      data: {
        rut: formattedRut,
        name,
        email,
        password: hashedPassword,
        phone: formattedPhone,
        costCenter: costCenter || null,
        branch: branch || null,
        position: position || null,
        role,
        status: status || "Activo",
        canReassignPortfolios: !!canReassignPortfolios,
        canApproveDeletions: !!canApproveDeletions,
        canExportData: !!canExportData,
        canManageUsers: !!canManageUsers,
        managerId: managerId || null,
        replacementId: replacementId || null,
      },
    });

    const { ip, userAgent } = getRequestMeta(request);
    auditLog({ userId: auth.user.id, userEmail: auth.user.email, userRole: auth.user.role,
      action: "CREATE", entityType: "User", entityId: newUser.id,
      description: `Usuario creado: ${name} (${email}) — Rol: ${role}`, ip, userAgent });

    return NextResponse.json(newUser, { status: 201 });
  } catch (error: any) {
    console.error("Error al crear usuario:", error);
    return NextResponse.json(
      { error: "Error interno del servidor" },
      { status: 500 }
    );
  }
}
