import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const minuta = await prisma.minuta.findUnique({
      where: { id },
      include: {
        quoteProject: {
          select: {
            name: true,
            stage: true,
            quotes: { select: { id: true, folio: true, kind: true, status: true } },
          },
        }
      }
    });

    if (!minuta) return NextResponse.json({ error: "Not found" }, { status: 404 });

    return NextResponse.json(minuta);
  } catch (error) {
    console.error("Error fetching minuta:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const body = await request.json();
    const { status, userId, ...restData } = body; // Add userId to body optionally if passed from frontend

    const currentMinuta = await prisma.minuta.findUnique({ where: { id } });
    if (!currentMinuta) return NextResponse.json({ error: "Not found" }, { status: 404 });

    // Determine fallback user
    let logUserId = userId;
    if (!logUserId) {
       const opp = await prisma.opportunity.findFirst({ where: { clientId: currentMinuta.clientId } });
       if (opp && opp.assigneeId) logUserId = opp.assigneeId;
       else {
         const fallbackUser = await prisma.user.findFirst();
         if (fallbackUser) logUserId = fallbackUser.id;
       }
    }

    const updateData: any = { ...restData };
    
    // Convert arrays to JSON strings if they are present
    if (restData.participantesPompeyo) updateData.participantesPompeyo = JSON.stringify(restData.participantesPompeyo);
    if (restData.participantesCliente) updateData.participantesCliente = JSON.stringify(restData.participantesCliente);
    if (restData.participantesExternos) updateData.participantesExternos = JSON.stringify(restData.participantesExternos);
    if (restData.vehiculosDiscutidos) updateData.vehiculosDiscutidos = JSON.stringify(restData.vehiculosDiscutidos);
    if (restData.acuerdos) updateData.acuerdos = JSON.stringify(restData.acuerdos);

    // Handle status change to 'enviada'
    if (status) {
      updateData.status = status;
      if (status === "enviada" && currentMinuta.status !== "enviada") {
        updateData.sentAt = new Date();
        
        // Find opportunity for this client (assuming the first active one, or we just log it)
        const opportunity = await prisma.opportunity.findFirst({
          where: { clientId: currentMinuta.clientId, stage: { not: "CERRADA_PERDIDA" } },
          orderBy: { createdAt: 'desc' }
        });

        if (opportunity) {
          let userIdToUse = opportunity.assigneeId;
          if (!userIdToUse) {
            const fallbackUser = await prisma.user.findFirst();
            if (fallbackUser) userIdToUse = fallbackUser.id;
          }

          if (userIdToUse) {
            // Auto-create Activity
            await prisma.activity.create({
              data: {
                opportunityId: opportunity.id,
                userId: userIdToUse,
                type: "NOTA",
                description: `Minuta de cotización enviada (${currentMinuta.folio}). Motivo: ${currentMinuta.motivo || 'N/A'}`,
                date: new Date()
              }
            });
          }

          // Optional: Update stage to NEGOCIACION if it's currently earlier
          if (opportunity.stage === "NUEVA" || opportunity.stage === "CALIFICACION") {
             await prisma.opportunity.update({
               where: { id: opportunity.id },
               data: { stage: "NEGOCIACION" }
             });
          }
        }
      }
    }

    const updatedMinuta = await prisma.minuta.update({
      where: { id },
      data: updateData,
    });

    if (logUserId && !status) {
       // Log modification (only if not a status 'enviada' change which is logged above)
       await prisma.activity.create({
         data: {
           clientId: currentMinuta.clientId,
           userId: logUserId,
           type: "NOTA",
           description: `Minuta editada (${currentMinuta.folio || 'Sin Folio'})`,
           date: new Date()
         }
       });
    }

    return NextResponse.json(updatedMinuta);
  } catch (error) {
    console.error("Error updating minuta:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const currentMinuta = await prisma.minuta.findUnique({ where: { id } });
    if (currentMinuta) {
      let logUserId = null;
      const opp = await prisma.opportunity.findFirst({ where: { clientId: currentMinuta.clientId } });
      if (opp && opp.assigneeId) logUserId = opp.assigneeId;
      else {
        const fallbackUser = await prisma.user.findFirst();
        if (fallbackUser) logUserId = fallbackUser.id;
      }

      if (logUserId) {
        await prisma.activity.create({
          data: {
            clientId: currentMinuta.clientId,
            userId: logUserId,
            type: "NOTA",
            description: `Minuta eliminada (${currentMinuta.folio || 'Sin Folio'})`,
            date: new Date()
          }
        });
      }
    }

    await prisma.minuta.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting minuta:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
