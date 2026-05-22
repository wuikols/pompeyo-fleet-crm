import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const project = await prisma.quoteProject.findUnique({
      where: { id },
      include: {
        minutas: true,
        purchaseOrder: true,
        salesNote: true,
      }
    });

    if (!project) return NextResponse.json({ error: "Not found" }, { status: 404 });

    return NextResponse.json(project);
  } catch (error) {
    console.error("Error fetching quote project:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const body = await request.json();
    const { status, statusLabel, projectData, amount, vehicleCount, name } = body;

    // Check current status to see if it's changing to aprobada
    const currentProject = await prisma.quoteProject.findUnique({ where: { id }, include: { purchaseOrder: true } });
    if (!currentProject) return NextResponse.json({ error: "Not found" }, { status: 404 });

    // Generate folio if status changes from borrador
    let folioUpdate = {};
    if (status && status !== "borrador" && currentProject.folio.startsWith("BORRADOR-")) {
      const count = await prisma.quoteProject.count({ where: { NOT: { folio: { startsWith: "BORRADOR-" } } } });
      const today = new Date();
      const dateStr = today.toISOString().split('T')[0].replace(/-/g, '');
      folioUpdate = { folio: `COT-${dateStr}${String(count + 1).padStart(3, '0')}` };
    }

    const updatedProject = await prisma.quoteProject.update({
      where: { id },
      data: {
        ...(status && { status }),
        ...(statusLabel && { statusLabel }),
        ...(projectData && { projectData: JSON.stringify(projectData) }),
        ...(amount !== undefined && { amount }),
        ...(vehicleCount !== undefined && { vehicleCount }),
        ...(name && { name }),
        ...folioUpdate,
      },
    });

    // Auto-create Purchase Order if status changes to aprobada
    if (status === "aprobada" && currentProject.status !== "aprobada" && !currentProject.purchaseOrder) {
      const ocCount = await prisma.purchaseOrder.count();
      const folioOC = `OC-${String(ocCount + 1).padStart(3, '0')}`;
      
      await prisma.purchaseOrder.create({
        data: {
          folio: folioOC,
          quoteProjectId: id,
          clientId: currentProject.clientId,
          status: "pendiente"
        }
      });
    }

    return NextResponse.json(updatedProject);
  } catch (error) {
    console.error("Error updating quote project:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    await prisma.quoteProject.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting quote project:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
