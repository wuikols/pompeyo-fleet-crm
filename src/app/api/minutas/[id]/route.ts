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

          // Optional: Update stage to COTIZACION_ENVIADA if it's currently earlier
          if (opportunity.stage === "PROSPECTO" || opportunity.stage === "REUNION_REALIZADA") {
             await prisma.opportunity.update({
               where: { id: opportunity.id },
               data: { stage: "COTIZACION_ENVIADA" }
             });
          }
        }
      }
    }

    // Check if we need to auto-create a schedule item on update
    if (restData.scheduleItemId === "new" || (restData.hasOwnProperty("scheduleItemId") && !restData.scheduleItemId)) {
      try {
        let resolvedAssigneeId = null;
        const opp = await prisma.opportunity.findFirst({
          where: { clientId: currentMinuta.clientId, stage: { not: "CERRADA_PERDIDA" } },
          orderBy: { createdAt: 'desc' }
        });
        if (opp && opp.assigneeId) {
          resolvedAssigneeId = opp.assigneeId;
        } else {
          const fallbackUser = await prisma.user.findFirst();
          if (fallbackUser) resolvedAssigneeId = fallbackUser.id;
        }

        const targetModalidad = restData.modalidad !== undefined ? restData.modalidad : currentMinuta.modalidad;
        const targetFecha = restData.fecha !== undefined ? restData.fecha : currentMinuta.fecha;
        const targetHora = restData.horaInicio !== undefined ? restData.horaInicio : currentMinuta.horaInicio;
        const targetMotivo = restData.motivo !== undefined ? restData.motivo : currentMinuta.motivo;

        let meetingType = "Reunión Sucursal";
        if (targetModalidad === "Videollamada" || targetModalidad === "Virtual") {
          meetingType = "Reunión OnLine";
        } else if (targetModalidad === "Terreno") {
          meetingType = "Reunión Terreno";
        }

        const newMeeting = await prisma.scheduleItem.create({
          data: {
            clientId: currentMinuta.clientId,
            type: meetingType,
            date: targetFecha,
            time: targetHora || "09:00",
            description: targetMotivo || "Reunión de cotización",
            status: "pendiente",
            assigneeId: resolvedAssigneeId,
          }
        });
        updateData.scheduleItemId = newMeeting.id;
      } catch (e) {
        console.error("Error auto-creating meeting for minuta patch:", e);
        delete updateData.scheduleItemId;
      }
    }

    const updatedMinuta = await prisma.minuta.update({
      where: { id },
      data: updateData,
    });

    // Sincronizar reunión asociada
    if (updatedMinuta.scheduleItemId) {
      try {
        const scheduleUpdate: any = {};
        if (restData.fecha !== undefined) scheduleUpdate.date = restData.fecha;
        if (restData.horaInicio !== undefined) scheduleUpdate.time = restData.horaInicio || "09:00";
        if (restData.motivo !== undefined) scheduleUpdate.description = restData.motivo;
        if (restData.modalidad !== undefined) {
          const mod = restData.modalidad || "Presencial";
          let meetingType = "Reunión Sucursal";
          if (mod === "Videollamada" || mod === "Virtual") {
            meetingType = "Reunión OnLine";
          } else if (mod === "Terreno") {
            meetingType = "Reunión Terreno";
          }
          scheduleUpdate.type = meetingType;
        }

        if (Object.keys(scheduleUpdate).length > 0) {
          await prisma.scheduleItem.update({
            where: { id: updatedMinuta.scheduleItemId },
            data: scheduleUpdate,
          });
        }
      } catch (e) {
        console.error("Error syncing schedule item with minuta update:", e);
      }
    }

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
