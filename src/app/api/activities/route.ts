import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createNotification } from "@/lib/notifications";
import { Resend } from "resend";
import { activityQuerySchema, createActivitySchema, validationError } from "@/lib/schemas";
import { CONTACT_ACTIVITY_TYPES } from "@/lib/activity-types";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const qParsed = activityQuerySchema.safeParse({
      userId:   searchParams.get("userId")   ?? undefined,
      clientId: searchParams.get("clientId") ?? undefined,
    });
    if (!qParsed.success) return validationError(qParsed.error);
    const { userId, clientId } = qParsed.data;

    const where: any = {};
    if (userId) where.userId = userId;
    if (clientId) {
      // Una actividad puede pertenecer al cliente directamente (Activity.clientId)
      // o indirectamente a través de la oportunidad (Opportunity.clientId).
      where.OR = [
        { clientId },
        { opportunity: { clientId } },
      ];
    }

    const activities = await prisma.activity.findMany({
      where,
      include: {
        user: { select: { id: true, name: true, email: true } },
        client: { select: { id: true, name: true, rut: true } },
        opportunity: {
          include: {
            client: { select: { id: true, name: true, rut: true } },
          },
        },
      },
      orderBy: { date: "desc" },
    });
    return NextResponse.json(activities);
  } catch (error: any) {
    console.error("Error al obtener actividades:", error);
    return NextResponse.json(
      { error: "Error interno del servidor" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = createActivitySchema.safeParse(body);
    if (!parsed.success) return validationError(parsed.error);
    const { opportunityId, clientId, userId, type, description, date, contactPerson, meetingTopics, assigneeName, notifyAbsentSeller } = parsed.data;

    if (!opportunityId && !clientId) {
      return NextResponse.json(
        { error: "Se requiere opportunityId o clientId" },
        { status: 400 }
      );
    }

    if (type === "Visita en terreno" || type === "Reunión Terreno") {
      if (!contactPerson || !meetingTopics) {
        return NextResponse.json(
          { error: "Los campos persona de contacto y temas de reunión son obligatorios para visitas en terreno" },
          { status: 400 }
        );
      }
    }

    // Resolver el usuario: 1) userId explícito, 2) por nombre, 3) primer activo
    let user = null;
    if (userId) {
      user = await prisma.user.findUnique({ where: { id: userId } });
    }
    if (!user && assigneeName) {
      user = await prisma.user.findFirst({
        where: { name: { contains: assigneeName } },
      });
    }
    if (!user) {
      user = await prisma.user.findFirst({ where: { status: "Activo" } });
    }
    if (!user) {
      return NextResponse.json(
        { error: "No se encontró un usuario para registrar la actividad" },
        { status: 400 }
      );
    }

    // Parsear la fecha: soporta ISO completo, "YYYY-MM-DD" o "YYYY-MM-DDTHH:mm"
    let parsedDate: Date;
    if (!date) {
      parsedDate = new Date();
    } else if (/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      parsedDate = new Date(date + "T12:00:00");
    } else {
      parsedDate = new Date(date);
      if (isNaN(parsedDate.getTime())) parsedDate = new Date();
    }

    const activity = await prisma.activity.create({
      data: {
        type,
        description,
        date: parsedDate,
        contactPerson: contactPerson || null,
        meetingTopics: meetingTopics || null,
        opportunityId: opportunityId || null,
        clientId: clientId || null,
        userId: user.id,
      },
      include: {
        user: { select: { id: true, name: true, email: true } },
        client: { select: { id: true, name: true, rut: true } },
        opportunity: {
          include: { client: { select: { id: true, name: true, rut: true } } },
        },
      },
    });

    // -- TRIGGER 1: Auto-move Opportunity (PROSPECTO -> REUNION_REALIZADA) --
    // Solo si el tipo de actividad es un contacto EFECTIVO (ver CONTACT_ACTIVITY_TYPES).
    // Intentos sin respuesta (ej. "Llamada sin respuesta") quedan en el historial
    // pero NO mueven al cliente a "Contactado".
    try {
      if (CONTACT_ACTIVITY_TYPES.includes(type)) {
        const opps = await prisma.opportunity.findMany({
          where: {
            OR: [
              { id: opportunityId || undefined },
              { clientId: clientId || undefined }
            ],
            stage: "PROSPECTO"
          }
        });
        for (const opp of opps) {
          await prisma.opportunity.update({
            where: { id: opp.id },
            data: { stage: "REUNION_REALIZADA", probability: 30, stageEnteredAt: new Date() }
          });
        }
      }
    } catch (e) {
      console.error("Error auto-moving opportunity on activity:", e);
    }

    // Notificaciones: avisar al vendedor asignado del cliente (si es distinto del actor o si se solicita explícitamente)
    try {
      const resolvedClientId = activity.clientId || activity.opportunity?.clientId;
      if (resolvedClientId) {
        const client = await prisma.client.findUnique({
          where: { id: resolvedClientId },
          select: { id: true, name: true, creatorId: true, ownerId: true },
        });
        const clientName = client?.name || "Cliente";
        const link = `/clientes/${resolvedClientId}?scrollTo=${activity.id}`;
        
        const targetUserId = client?.ownerId || client?.creatorId;
        // Vendedor asignado
        if (targetUserId) {
          const isAbsentNotification = type === "Cita en Sucursal" && notifyAbsentSeller;
          const notifTitle = isAbsentNotification
            ? `⚠️ ¡Cliente en Sucursal!`
            : `Nueva gestión en ${clientName}`;
          const notifDesc = isAbsentNotification
            ? `El cliente ${clientName} ha llegado a la sucursal buscando una reunión, pero no te encontrabas disponible.`
            : `${activity.type}: ${activity.description.slice(0, 100)}`;

          await createNotification({
            userId: targetUserId,
            actorId: isAbsentNotification ? null : user.id, // Permitir auto-notificación si es notif de cliente ausente (el actor es recepcionista, el destinatario es el vendedor)
            type: "interaction",
            title: notifTitle,
            description: notifDesc,
            link,
            entityType: "activity",
            entityId: activity.id,
          });

          // Enviar copia al correo si se solicitó
          if (isAbsentNotification) {
            const sellerUser = await prisma.user.findUnique({
              where: { id: targetUserId },
              select: { name: true, email: true },
            });
            if (sellerUser && sellerUser.email) {
              const resend = new Resend(process.env.RESEND_API_KEY);
              const base = process.env.NEXT_PUBLIC_BASE_URL || "https://pompeyo.vercel.app";
              const clientLink = `${base}${link}`;
              const FROM_EMAIL = process.env.RESEND_FROM_EMAIL || "Pompeyo Empresas y Flotas <onboarding@resend.dev>";
              let fromEmailAddress = "onboarding@resend.dev";
              if (FROM_EMAIL.includes("<") && FROM_EMAIL.includes(">")) {
                const match = FROM_EMAIL.match(/<([^>]+)>/);
                if (match) {
                  fromEmailAddress = match[1];
                }
              } else {
                fromEmailAddress = FROM_EMAIL.trim();
              }
              const fromSender = user.name
                ? `${user.name} (CRM Pompeyo) <${fromEmailAddress}>`
                : FROM_EMAIL;
              
              const emailHtml = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Cliente en Sucursal</title>
</head>
<body style="font-family:sans-serif;background-color:#f1f5f9;margin:0;padding:20px;color:#0f172a;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;margin:0 auto;background-color:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 4px 6px rgba(0,0,0,0.05);border:1px solid #e2e8f0;">
    <tr>
      <td style="background-color:#004de6;padding:24px;text-align:center;">
        <h2 style="color:#ffffff;margin:0;font-size:20px;font-weight:700;">⚠️ ¡CLIENTE EN SUCURSAL!</h2>
      </td>
    </tr>
    <tr>
      <td style="padding:32px 24px;">
        <p style="margin:0 0 16px;font-size:16px;line-height:1.5;">Hola <strong>${sellerUser.name}</strong>,</p>
        <p style="margin:0 0 24px;font-size:14px;line-height:1.6;color:#334155;">
          Te informamos que tu cliente asignado, <strong>${clientName}</strong>, acaba de llegar a la sucursal para una reunión, pero no te encuentras disponible. Se ha registrado una visita en el CRM.
        </p>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f8fafc;border-radius:8px;border:1px solid #e2e8f0;margin-bottom:24px;">
          <tr>
            <td style="padding:16px;">
              <p style="margin:0 0 8px;font-size:13px;color:#64748b;"><span style="font-weight:700;color:#334155;">Cliente:</span> ${clientName}</p>
              <p style="margin:0 0 8px;font-size:13px;color:#64748b;"><span style="font-weight:700;color:#334155;">Registrado por:</span> ${user.name}</p>
              <p style="margin:0;font-size:13px;color:#64748b;"><span style="font-weight:700;color:#334155;">Comentario:</span> ${description}</p>
            </td>
          </tr>
        </table>
        <div style="text-align:center;margin-bottom:12px;">
          <a href="${clientLink}" style="display:inline-block;padding:12px 24px;background-color:#ff5c00;color:#ffffff;text-decoration:none;border-radius:6px;font-weight:700;font-size:14px;">
            Ver Ficha en el CRM
          </a>
        </div>
      </td>
    </tr>
    <tr>
      <td style="background-color:#1e293b;padding:20px;text-align:center;font-size:11px;color:#94a3b8;line-height:1.5;">
        Pompeyo Carrasco SpA · CRM de Empresas y Flotas<br/>
        Este es un correo de alerta del sistema, por favor no respondas directamente.
      </td>
    </tr>
  </table>
</body>
</html>`;

              await resend.emails.send({
                from: fromSender,
                to: sellerUser.email,
                subject: `⚠️ ¡Cliente en Sucursal! ${clientName} ha llegado`,
                html: emailHtml,
                replyTo: user.email || undefined,
              });
            }
          }
        }
      }
    } catch (e) { console.error("Notif interaction error:", e); }

    return NextResponse.json(activity, { status: 201 });
  } catch (error: any) {
    console.error("Error al crear actividad:", error);
    return NextResponse.json(
      { error: "Error interno del servidor" },
      { status: 500 }
    );
  }
}
