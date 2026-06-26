import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { validateBase64File, sanitizeFilename } from "@/lib/upload-validation";
import { auditLog, getRequestMeta } from "@/lib/audit";

// GET /api/clients/[id]/files
export async function GET(
  _req: NextRequest,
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
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await req.json();
    const { name, originalName, mimeType, sizeBytes, fileData, uploadedById, uploadedByName } = body;

    if (!name?.trim()) {
      return NextResponse.json({ error: "El nombre del documento es obligatorio." }, { status: 400 });
    }
    if (!fileData || typeof fileData !== "string") {
      return NextResponse.json({ error: "No se recibió el archivo." }, { status: 400 });
    }

    // Validar tipo, tamaño y extensión
    const validationError = validateBase64File({ fileData, mimeType, sizeBytes, originalName });
    if (validationError) {
      return NextResponse.json({ error: validationError.error }, { status: validationError.status });
    }

    const safeOriginalName = originalName ? sanitizeFilename(originalName) : null;

    const file = await prisma.clientFile.create({
      data: {
        clientId: id,
        name: name.trim(),
        originalName: safeOriginalName,
        mimeType: mimeType || null,
        sizeBytes: sizeBytes || null,
        fileData,
        uploadedById: uploadedById || null,
        uploadedByName: uploadedByName || null,
      },
    });

    const { ip, userAgent } = getRequestMeta(req);
    auditLog({ userId: uploadedById, action: "FILE_UPLOAD", entityType: "ClientFile",
      entityId: file.id, description: `Archivo subido: ${safeOriginalName || name} (${mimeType || "?"}, ${sizeBytes ? Math.round(sizeBytes / 1024) + "KB" : "?"}) → cliente ${id}`,
      ip, userAgent });

    // Retornar sin fileData
    const { fileData: _fd, ...rest } = file;
    return NextResponse.json(rest, { status: 201 });
  } catch (e) {
    console.error("Error POST client file:", e);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}
