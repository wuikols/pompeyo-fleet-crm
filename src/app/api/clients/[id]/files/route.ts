import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// GET /api/clients/[id]/files
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const files = await prisma.clientFile.findMany({
      where: { clientId: id },
      orderBy: { uploadedAt: "desc" },
      select: {
        id: true,
        name: true,
        originalName: true,
        mimeType: true,
        sizeBytes: true,
        uploadedByName: true,
        uploadedAt: true,
        // fileData se omite para no sobrecargar el listado
      },
    });
    return NextResponse.json(files);
  } catch (e) {
    console.error("Error GET client files:", e);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}

// POST /api/clients/[id]/files
// Body: { name, originalName, mimeType, sizeBytes, fileData (base64), uploadedById, uploadedByName }
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await req.json();
    const { name, originalName, mimeType, sizeBytes, fileData, uploadedById, uploadedByName } = body;

    if (!name?.trim()) {
      return NextResponse.json({ error: "El nombre del documento es obligatorio." }, { status: 400 });
    }
    if (!fileData) {
      return NextResponse.json({ error: "No se recibió el archivo." }, { status: 400 });
    }

    // Límite: 10 MB = 10 * 1024 * 1024 bytes
    const MAX_SIZE = 10 * 1024 * 1024;
    if (sizeBytes && sizeBytes > MAX_SIZE) {
      return NextResponse.json({ error: "El archivo supera el límite de 10 MB." }, { status: 400 });
    }

    const file = await prisma.clientFile.create({
      data: {
        clientId: id,
        name: name.trim(),
        originalName: originalName || null,
        mimeType: mimeType || null,
        sizeBytes: sizeBytes || null,
        fileData,
        uploadedById: uploadedById || null,
        uploadedByName: uploadedByName || null,
      },
    });

    // Retornar sin fileData
    const { fileData: _fd, ...rest } = file;
    return NextResponse.json(rest, { status: 201 });
  } catch (e) {
    console.error("Error POST client file:", e);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}
