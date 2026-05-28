import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// GET /api/clients/[id]/files/[fileId] — descarga el archivo (base64 completo)
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string; fileId: string }> }
) {
  try {
    const { fileId } = await params;
    const file = await prisma.clientFile.findUnique({ where: { id: fileId } });
    if (!file) return NextResponse.json({ error: "No encontrado" }, { status: 404 });
    return NextResponse.json(file);
  } catch (e) {
    console.error("Error GET client file:", e);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}

// DELETE /api/clients/[id]/files/[fileId]
export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string; fileId: string }> }
) {
  try {
    const { fileId } = await params;
    await prisma.clientFile.delete({ where: { id: fileId } });
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("Error DELETE client file:", e);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}
