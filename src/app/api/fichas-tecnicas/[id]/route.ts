import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request, { params }: { params: { id: string } }) {
  try {
    const sheet = await prisma.technicalSheet.findUnique({
      where: { id: params.id }
    });
    if (!sheet) {
      return NextResponse.json({ error: "No encontrado" }, { status: 404 });
    }
    return NextResponse.json(sheet);
  } catch (e: any) {
    console.error("GET /api/fichas-tecnicas/[id] error:", e);
    return NextResponse.json({ error: "Error al obtener ficha técnica" }, { status: 500 });
  }
}

export async function DELETE(req: Request, { params }: { params: { id: string } }) {
  try {
    await prisma.technicalSheet.delete({
      where: { id: params.id }
    });
    return NextResponse.json({ success: true });
  } catch (e: any) {
    console.error("DELETE /api/fichas-tecnicas/[id] error:", e);
    return NextResponse.json({ error: "Error al eliminar ficha técnica" }, { status: 500 });
  }
}
