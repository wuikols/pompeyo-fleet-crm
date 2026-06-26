import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { validatePurchaseOrderFile, sanitizeFilename } from "@/lib/upload-validation";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const order = await prisma.purchaseOrder.findUnique({
      where: { id },
      select: { fileName: true, fileData: true, fileMimeType: true }
    });

    if (!order || !order.fileData) {
      return new NextResponse("File not found", { status: 404 });
    }

    return new NextResponse(order.fileData, {
      headers: {
        "Content-Disposition": `attachment; filename="${order.fileName}"`,
        "Content-Type": order.fileMimeType || "application/octet-stream",
      },
    });
  } catch (error) {
    console.error("Error downloading file:", error);
    return new NextResponse("Internal Server Error", { status: 500 });
  }
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const formData = await request.formData();
    const file = formData.get("file") as File;

    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    // Validar tipo y tamaño
    const validationError = validatePurchaseOrderFile(file);
    if (validationError) {
      return NextResponse.json({ error: validationError.error }, { status: validationError.status });
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);
    const safeFileName = sanitizeFilename(file.name);

    const order = await prisma.purchaseOrder.update({
      where: { id },
      data: {
        fileName: safeFileName,
        fileData: buffer,
        fileMimeType: file.type,
        status: "recibida",
        receivedAt: new Date()
      }
    });

    return NextResponse.json(order);
  } catch (error) {
    console.error("Error uploading file:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
