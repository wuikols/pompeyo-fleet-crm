import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { validateRUT, formatRUT, cleanRUT, formatPhone } from "@/lib/formatters";

export async function GET() {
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

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      rut,
      name,
      email,
      password,
      phone,
      costCenter,
      branch,
      position,
      role,
      status,
      canReassignPortfolios,
      canApproveDeletions,
      canExportData,
      canManageUsers,
    } = body;

    if (!name || !email || !password || !role) {
      return NextResponse.json(
        { error: "Faltan campos obligatorios: name, email, password, role" },
        { status: 400 }
      );
    }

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

      // Verificar si el RUT ya existe
      const existingRut = await prisma.user.findUnique({
        where: { rut: formattedRut },
      });

      if (existingRut) {
        return NextResponse.json(
          { error: "El RUT ya está registrado para otro usuario" },
          { status: 400 }
        );
      }
    }

    // Verificar si el correo ya existe
    const existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      return NextResponse.json(
        { error: "El correo electrónico ya está registrado" },
        { status: 400 }
      );
    }

    // Formatear celular si se provee
    const formattedPhone = phone ? formatPhone(phone) : null;

    const newUser = await prisma.user.create({
      data: {
        rut: formattedRut,
        name,
        email,
        password, // En producción se hashearía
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
      },
    });

    return NextResponse.json(newUser, { status: 201 });
  } catch (error: any) {
    console.error("Error al crear usuario:", error);
    return NextResponse.json(
      { error: "Error interno del servidor" },
      { status: 500 }
    );
  }
}
