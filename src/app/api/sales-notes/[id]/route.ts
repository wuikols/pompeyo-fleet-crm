import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const body = await request.json();
    const { status, observations, folio } = body;

    const currentNote = await prisma.salesNote.findUnique({ where: { id } });
    if (!currentNote) return NextResponse.json({ error: "Not found" }, { status: 404 });

    const updateData: any = {};
    if (status) {
        updateData.status = status;
        if (status === "completada" && currentNote.status !== "completada") {
            updateData.completedAt = new Date();
        }
    }
    if (observations !== undefined) updateData.observations = observations;
    if (folio) updateData.folio = folio;

    const updatedNote = await prisma.salesNote.update({
      where: { id },
      data: updateData,
    });

    return NextResponse.json(updatedNote);
  } catch (error) {
    console.error("Error updating sales note:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
