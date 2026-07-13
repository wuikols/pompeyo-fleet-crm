import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const clientId = searchParams.get("clientId");
    if (!clientId) {
      return NextResponse.json({ error: "clientId requerido" }, { status: 400 });
    }
    const oldLogs = await prisma.changeLog.findMany({
      where: { clientId },
    });
    
    const auditLogs = await prisma.auditLog.findMany({
      where: { entityType: "Client", entityId: clientId },
    });

    // Map old ChangeLog
    const mappedOld = oldLogs.map(l => ({
      id: l.id,
      action: l.action,
      userName: l.userName,
      createdAt: l.createdAt,
      metadata: null
    }));

    // Map new AuditLog
    const mappedAudit = auditLogs.map(a => ({
      id: a.id,
      action: a.description || a.action,
      userName: a.userEmail || "Usuario",
      createdAt: a.createdAt,
      metadata: a.metadata ? JSON.parse(a.metadata) : null
    }));

    let logs = [...mappedOld, ...mappedAudit].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

    // Auto-sembrar el historial inicial si está vacío (clientes legacy creados
    // antes de existir el modelo ChangeLog). Idempotente: solo corre si no hay logs.
    if (logs.length === 0) {
      const client = await prisma.client.findUnique({
        where: { id: clientId },
        include: { contacts: { orderBy: { isPrimary: "desc" } } },
      });
      if (client) {
        const base = client.createdAt;
        const entries: Array<{ action: string; offset: number }> = [];
        entries.push({ action: "Se creó la ficha del cliente", offset: 0 });
        if (client.rut)
          entries.push({ action: `Se registró RUT: ${client.rut}`, offset: 1000 });
        if (client.industry && client.industry !== "Sin especificar")
          entries.push({ action: `Se registró rubro: ${client.industry}`, offset: 2000 });
        if (client.region) {
          const loc = [client.region, client.provincia, client.comuna].filter(Boolean).join(" / ");
          entries.push({ action: `Se registró ubicación: ${loc}`, offset: 3000 });
        }
        if (client.address)
          entries.push({ action: `Se registró dirección: ${client.address}`, offset: 4000 });
        if (client.fleetRenewalMonths)
          entries.push({ action: `Se registró renovación de flota: cada ${client.fleetRenewalMonths} meses`, offset: 5000 });
        (client.contacts ?? []).forEach((c, idx) => {
          entries.push({ action: `Se agregó contacto: ${c.name}${c.role ? ` (${c.role})` : ""}`, offset: 6000 + idx * 1000 });
        });

        if (entries.length > 0) {
          await prisma.changeLog.createMany({
            data: entries.map((e) => ({
              clientId,
              action: e.action,
              userName: "Sistema",
              createdAt: new Date(base.getTime() + e.offset),
            })),
          });
          const newOldLogs = await prisma.changeLog.findMany({
            where: { clientId },
          });
          const newMappedOld = newOldLogs.map(l => ({
            id: l.id,
            action: l.action,
            userName: l.userName,
            createdAt: l.createdAt,
            metadata: null
          }));
          logs = [...newMappedOld, ...mappedAudit].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
        }
      }
    }

    return NextResponse.json(logs);
  } catch (error: any) {
    console.error("Error GET changelog:", error);
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { clientId, action, userName } = body;
    if (!clientId || !action) {
      return NextResponse.json({ error: "clientId y action son requeridos" }, { status: 400 });
    }
    const log = await prisma.changeLog.create({
      data: {
        clientId,
        action: String(action),
        userName: String(userName || "Usuario"),
      },
    });
    return NextResponse.json(log, { status: 201 });
  } catch (error: any) {
    console.error("Error POST changelog:", error);
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}
