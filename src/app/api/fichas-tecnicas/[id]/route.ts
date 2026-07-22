import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const resolvedParams = await params;
    const sheet = await prisma.technicalSheet.findUnique({
      where: { id: resolvedParams.id }
    });
    if (!sheet) {
      return NextResponse.json({ error: "No encontrado" }, { status: 404 });
    }
    let base64Data = null;
    if (sheet.fileData) {
      const text = Buffer.from(sheet.fileData).toString("utf8");
      if (text.startsWith("data:")) {
        base64Data = text.split(",")[1];
      } else {
        base64Data = Buffer.from(sheet.fileData).toString("base64");
      }
    }
    
    return NextResponse.json({
      ...sheet,
      fileData: base64Data
    });
  } catch (e: any) {
    console.error("GET /api/fichas-tecnicas/[id] error:", e);
    return NextResponse.json({ error: "Error al obtener ficha técnica" }, { status: 500 });
  }
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const resolvedParams = await params;
    await prisma.technicalSheet.delete({
      where: { id: resolvedParams.id }
    });
    return NextResponse.json({ success: true });
  } catch (e: any) {
    console.error("DELETE /api/fichas-tecnicas/[id] error:", e);
    return NextResponse.json({ error: "Error al eliminar ficha técnica" }, { status: 500 });
  }
}
