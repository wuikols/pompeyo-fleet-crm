import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { validateRUT, formatRUT, cleanRUT, formatPhone } from "@/lib/formatters";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const user = await prisma.user.findUnique({
      where: { id },
    });

    if (!user) {
      return NextResponse.json(
        { error: "Usuario no encontrado" },
        { status: 404 }
      );
    }

    return NextResponse.json(user);
  } catch (error: any) {
    console.error("Error al obtener usuario:", error);
    return NextResponse.json(
      { error: "Error interno del servidor" },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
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
      notificationPrefs,
      photoUrl,
      branchAddress,
      managerId,
      replacementId,
    } = body;

    const user = await prisma.user.findUnique({
      where: { id },
    });

    if (!user) {
      return NextResponse.json(
        { error: "Usuario no encontrado" },
        { status: 404 }
      );
    }

    // Validar y comprobar unicidad de RUT si cambia
    let formattedRut = undefined;
    if (rut !== undefined) {
      if (rut === null || rut.trim() === "") {
        formattedRut = null;
      } else {
        const cleaned = cleanRUT(rut);
        if (!validateRUT(cleaned)) {
          return NextResponse.json(
            { error: "El RUT ingresado no es válido (Módulo 11 incorrecto)" },
            { status: 400 }
          );
        }
        formattedRut = formatRUT(cleaned);

        if (formattedRut !== user.rut) {
          const existingRut = await prisma.user.findFirst({
            where: {
              rut: formattedRut,
              id: { not: id },
            },
          });
          if (existingRut) {
            return NextResponse.json(
              { error: "El RUT ingresado ya está registrado para otro usuario" },
              { status: 400 }
            );
          }
        }
      }
    }

    if (email && email !== user.email) {
      const existingUser = await prisma.user.findUnique({
        where: { email },
      });
      if (existingUser) {
        return NextResponse.json(
          { error: "El correo electrónico ya está registrado por otro usuario" },
          { status: 400 }
        );
      }
    }

    // Formatear celular si se provee
    const formattedPhone = phone !== undefined ? (phone ? formatPhone(phone) : null) : undefined;

    const updatedUser = await prisma.user.update({
      where: { id },
      data: {
        rut: formattedRut,
        name: name !== undefined ? name : undefined,
        email: email !== undefined ? email : undefined,
        password: password !== undefined ? password : undefined,
        phone: formattedPhone,
        costCenter: costCenter !== undefined ? costCenter : undefined,
        branch: branch !== undefined ? branch : undefined,
        position: position !== undefined ? position : undefined,
        role: role !== undefined ? role : undefined,
        status: status !== undefined ? status : undefined,
        canReassignPortfolios: canReassignPortfolios !== undefined ? !!canReassignPortfolios : undefined,
        canApproveDeletions: canApproveDeletions !== undefined ? !!canApproveDeletions : undefined,
        canExportData: canExportData !== undefined ? !!canExportData : undefined,
        canManageUsers: canManageUsers !== undefined ? !!canManageUsers : undefined,
        notificationPrefs: notificationPrefs !== undefined ? notificationPrefs : undefined,
        photoUrl:      photoUrl      !== undefined ? photoUrl      : undefined,
        branchAddress: branchAddress !== undefined ? branchAddress : undefined,
        managerId: managerId !== undefined ? (managerId || null) : undefined,
        replacementId: replacementId !== undefined ? (replacementId || null) : undefined,
      },
    });

    return NextResponse.json(updatedUser);
  } catch (error: any) {
    console.error("Error al actualizar usuario:", error);
    return NextResponse.json(
      { error: "Error interno del servidor" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const user = await prisma.user.findUnique({
      where: { id },
    });

    if (!user) {
      return NextResponse.json(
        { error: "Usuario no encontrado" },
        { status: 404 }
      );
    }

    await prisma.user.delete({
      where: { id },
    });

    return NextResponse.json({ success: true, message: "Usuario eliminado correctamente" });
  } catch (error: any) {
    console.error("Error al eliminar usuario:", error);
    return NextResponse.json(
      { error: "Error interno del servidor" },
      { status: 500 }
    );
  }
}
