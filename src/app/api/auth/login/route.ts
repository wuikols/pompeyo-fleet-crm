import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(request: Request) {
  try {
    const { email, password } = await request.json();

    if (!email || !password) {
      return NextResponse.json(
        { error: "Correo y contraseña son requeridos" },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase() },
    });

    if (!user) {
      return NextResponse.json(
        { error: "Correo o contraseña incorrectos" },
        { status: 401 }
      );
    }

    // Validación de contraseña en texto plano para entorno local
    if (user.password !== password) {
      return NextResponse.json(
        { error: "Correo o contraseña incorrectos" },
        { status: 401 }
      );
    }

    if (user.status !== "Activo") {
      return NextResponse.json(
        { error: "Esta cuenta se encuentra suspendida o inactiva" },
        { status: 403 }
      );
    }

    return NextResponse.json({
      user: {
        id: user.id,
        rut: user.rut || "",
        name: user.name,
        email: user.email,
        role: user.role,
        position: user.position || "",
        branch: user.branch || "",
        costCenter: user.costCenter || "",
        phone: user.phone || "",
        canReassignPortfolios: user.canReassignPortfolios,
        canApproveDeletions: user.canApproveDeletions,
        canExportData: user.canExportData,
        canManageUsers: user.canManageUsers,
      },
    });
  } catch (error: any) {
    console.error("Error en login API:", error);
    return NextResponse.json(
      { error: "Error interno del servidor" },
      { status: 500 }
    );
  }
}
