import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const type = searchParams.get("type");

    const whereClause = type ? { type } : {};

    const options = await prisma.dropdownOption.findMany({
      where: whereClause,
      orderBy: { value: "asc" },
    });

    return NextResponse.json(options);
  } catch (error: any) {
    console.error("Error al obtener opciones:", error);
    return NextResponse.json(
      { error: "Error interno del servidor" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { type, value } = body;

    if (!type || !value) {
      return NextResponse.json(
        { error: "Faltan campos obligatorios: type, value" },
        { status: 400 }
      );
    }

    const trimmedValue = value.trim();

    // Validar tipo permitido
    const allowedTypes = ["role", "costCenter", "branch", "position"];
    if (!allowedTypes.includes(type)) {
      return NextResponse.json(
        { error: "Tipo de opción no válido" },
        { status: 400 }
      );
    }

    // Verificar duplicado
    const existing = await prisma.dropdownOption.findFirst({
      where: {
        type,
        value: {
          equals: trimmedValue,
        },
      },
    });

    if (existing) {
      return NextResponse.json(
        { error: `La opción '${trimmedValue}' ya existe en esta categoría.` },
        { status: 400 }
      );
    }

    const newOption = await prisma.dropdownOption.create({
      data: {
        type,
        value: trimmedValue,
      },
    });

    return NextResponse.json(newOption, { status: 201 });
  } catch (error: any) {
    console.error("Error al crear opción:", error);
    return NextResponse.json(
      { error: "Error interno del servidor" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json(
        { error: "Falta el ID de la opción a eliminar" },
        { status: 400 }
      );
    }

    // Verificar si existe la opción antes de borrar
    const existing = await prisma.dropdownOption.findUnique({
      where: { id },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "La opción no existe o ya fue eliminada" },
        { status: 404 }
      );
    }

    await prisma.dropdownOption.delete({
      where: { id },
    });

    return NextResponse.json({ success: true, message: "Opción eliminada correctamente" });
  } catch (error: any) {
    console.error("Error al eliminar opción:", error);
    return NextResponse.json(
      { error: "Error interno del servidor" },
      { status: 500 }
    );
  }
}
