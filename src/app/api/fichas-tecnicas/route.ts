import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const sheets = await prisma.technicalSheet.findMany({
      orderBy: [
        { brand: 'asc' },
        { model: 'asc' }
      ]
    });
    // Do not return fileData to keep the payload small when just listing
    const sheetsList = sheets.map(s => ({
      id: s.id,
      brand: s.brand,
      model: s.model,
      originalName: s.originalName,
      mimeType: s.mimeType,
      sizeBytes: s.sizeBytes,
      uploadedById: s.uploadedById,
      uploadedByName: s.uploadedByName,
      createdAt: s.createdAt,
      updatedAt: s.updatedAt,
    }));
    return NextResponse.json(sheetsList);
  } catch (e: any) {
    console.error("GET /api/fichas-tecnicas error:", e);
    return NextResponse.json({ error: "Error al obtener fichas técnicas" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const userId = req.headers.get("x-user-id") || null;
    let userName = null;
    
    if (userId) {
      const u = await prisma.user.findUnique({ where: { id: userId } });
      if (u) userName = u.name;
    }

    const body = await req.json();
    const { brand, model, originalName, mimeType, sizeBytes, fileData } = body;

    if (!brand || !model || !fileData) {
      return NextResponse.json({ error: "Faltan campos requeridos" }, { status: 400 });
    }

    // Upsert so there's only one technical sheet per brand+model
    const newSheet = await prisma.technicalSheet.upsert({
      where: {
        brand_model: {
          brand,
          model,
        }
      },
      update: {
        originalName,
        mimeType,
        sizeBytes,
        fileData,
        uploadedById: userId,
        uploadedByName: userName,
      },
      create: {
        brand,
        model,
        originalName,
        mimeType,
        sizeBytes,
        fileData,
        uploadedById: userId,
        uploadedByName: userName,
      }
    });

    return NextResponse.json(newSheet);
  } catch (e: any) {
    console.error("POST /api/fichas-tecnicas error:", e);
    return NextResponse.json({ error: "Error al subir ficha técnica" }, { status: 500 });
  }
}
