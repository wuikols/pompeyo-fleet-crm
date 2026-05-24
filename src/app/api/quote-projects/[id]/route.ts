import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createNotification, notifyManagement } from "@/lib/notifications";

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

      const oc = await prisma.purchaseOrder.create({
        data: {
          folio: folioOC,
          quoteProjectId: id,
          clientId: currentProject.clientId,
          status: "pendiente"
        }
      });

      // Notif OC creada
      try {
        const cli = await prisma.client.findUnique({ where: { id: currentProject.clientId }, select: { name: true, creatorId: true } });
        const link = `/clientes/${currentProject.clientId}`;
        const desc = `Se generó la Orden de Compra ${folioOC} a partir de la cotización ${updatedProject.folio || ""}.`;
        if (cli?.creatorId) {
          await createNotification({
            userId: cli.creatorId,
            type: "orden_compra",
            title: `Orden de Compra: ${cli?.name || "Cliente"}`,
            description: desc,
            link,
            entityType: "purchaseOrder",
            entityId: oc.id,
          });
        }
        await notifyManagement({
          type: "orden_compra",
          title: `Orden de Compra generada — ${cli?.name || "Cliente"}`,
          description: desc,
          link,
          entityType: "purchaseOrder",
          entityId: oc.id,
        });
      } catch (e) { console.error("Notif OC error:", e); }
    }

    // Notif cambio de estado de cotización
    if (status && status !== currentProject.status) {
      try {
        const cli = await prisma.client.findUnique({ where: { id: currentProject.clientId }, select: { name: true, creatorId: true } });
        const link = `/clientes/${currentProject.clientId}`;
        const folio = updatedProject.folio || currentProject.folio;
        const label = statusLabel || status;
        const desc = `Cotización ${folio} — estado: ${label}`;
        if (cli?.creatorId) {
          await createNotification({
            userId: cli.creatorId,
            type: "cotizacion",
            title: `Cotización ${label} — ${cli?.name || "Cliente"}`,
            description: desc,
            link,
            entityType: "quoteProject",
            entityId: id,
          });
        }
        await notifyManagement({
          type: "cotizacion",
          title: `Cotización ${label}`,
          description: `${cli?.name || "Cliente"} — ${desc}`,
          link,
          entityType: "quoteProject",
          entityId: id,
        });
      } catch (e) { console.error("Notif cotización error:", e); }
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
