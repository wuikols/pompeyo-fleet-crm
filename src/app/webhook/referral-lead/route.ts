import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cleanRUT, formatRUT, validateRUT } from "@/lib/formatters";

export async function POST(request: NextRequest) {
  const timestamp = new Date();
  let requestBody: any = null;
  let idempotencyKey = request.headers.get("idempotency-key");
  let authHeader = request.headers.get("authorization");
  
  // 1. Logger inicial
  let webhookLogId = "";
  
  try {
    const rawBody = await request.text();
    try {
      requestBody = JSON.parse(rawBody);
    } catch {
      return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
    }

    // Registrar en logs de webhooks
    const log = await prisma.webhookLog.create({
      data: {
        direction: "INCOMING",
        event: "lead_created",
        payload: JSON.stringify(requestBody),
        headers: JSON.stringify({
          "idempotency-key": idempotencyKey,
          authorization: authHeader ? "Bearer ***" : null,
        }),
        deliveryStatus: "PENDING",
      },
    });
    webhookLogId = log.id;
  } catch (err: any) {
    console.error("Error al registrar log de webhook entrante:", err);
  }

  try {
    // 2. Validar API Key
    const expectedApiKey = process.env.FLOTAS_CRM_API_KEY || "sk_live_pompeyo_crm_key_2026_xyz";
    const token = authHeader?.startsWith("Bearer ") ? authHeader.substring(7) : authHeader;

    if (!token || token !== expectedApiKey) {
      if (webhookLogId) {
        await prisma.webhookLog.update({
          where: { id: webhookLogId },
          data: { status: 401, response: "No autorizado. Token de API inválido.", deliveryStatus: "FAILED" },
        });
      }
      return NextResponse.json({ error: "No autorizado. Token de API inválido." }, { status: 401 });
    }

    // 2.5. Manejar evento de eliminación (DELETE)
    const isSupabaseDelete = requestBody?.type === "DELETE" && requestBody?.old_record?.id;
    const isCustomDelete = requestBody?.action === "delete" && requestBody?.external_id;

    if (isSupabaseDelete || isCustomDelete) {
      const extIdToDelete = requestBody?.old_record?.id || requestBody?.external_id;
      if (extIdToDelete) {
        await prisma.lead.deleteMany({
          where: { externalId: extIdToDelete }
        });
        const responseBody = { success: true, deleted: true };
        if (webhookLogId) {
          await prisma.webhookLog.update({
            where: { id: webhookLogId },
            data: { status: 200, response: JSON.stringify(responseBody), deliveryStatus: "SUCCESS" },
          });
        }
        return NextResponse.json(responseBody, { status: 200 });
      }
    }

    // 3. Validar Estructura del Body (422)
    const lead = requestBody?.lead;
    const salesperson = requestBody?.assigned_salesperson;

    if (!lead || !salesperson || !lead.external_id || !lead.client?.name || !lead.client?.rut) {
      const errorMsg = "Estructura de datos inválida. Faltan campos obligatorios.";
      if (webhookLogId) {
        await prisma.webhookLog.update({
          where: { id: webhookLogId },
          data: { status: 422, response: errorMsg, deliveryStatus: "FAILED" },
        });
      }
      return NextResponse.json({ error: errorMsg }, { status: 422 });
    }

    const extId = lead.external_id;
    const targetIdempotency = idempotencyKey || extId;

    // 3.5. Validación y formateo de RUT temprano
    const rawRut = lead.client.rut;
    const cleanedRut = cleanRUT(rawRut);
    const formattedRut = formatRUT(cleanedRut);

    // 4. Buscar usuario del CRM (vendedor asignado)
    const crmUser = await prisma.user.findFirst({
      where: { email: salesperson.email, status: "Activo" }
    });

    // 5. Manejo de Idempotencia / Actualización
    const existingLeadById = await prisma.lead.findFirst({
      where: {
        OR: [
          { externalId: extId },
          { externalId: targetIdempotency }
        ]
      }
    });

    if (existingLeadById) {
      // ACTUALIZAR EL LEAD CON LOS NUEVOS DATOS
      await prisma.lead.update({
        where: { id: existingLeadById.id },
        data: {
          name: lead.client.name,
          email: lead.client.email || null,
          phone: lead.client.phone || null,
          rut: formattedRut,
          interest: lead.vehicle ? `${lead.vehicle.brand} ${lead.vehicle.model}`.trim().toUpperCase() : "Vehículo Comercial",
          message: lead.service_notes || "Actualizado desde App de Referidos",
          
          dealershipId: lead.dealership?.id || null,
          dealershipName: lead.dealership?.name || null,
          dealershipCode: lead.dealership?.code || null,
          vehiclePatente: lead.vehicle?.patente || null,
          vehicleBrand: lead.vehicle?.brand || null,
          vehicleModel: lead.vehicle?.model || null,
          vehicleYear: lead.vehicle?.year ? Number(lead.vehicle.year) : null,
          vehicleVin: lead.vehicle?.vin || null,
          vehicleColor: lead.vehicle?.color || null,
          vehicleMileage: lead.vehicle?.mileage ? Number(lead.vehicle.mileage) : null,
          serviceNotes: lead.service_notes || null,
          serviceEmployeeId: lead.service_employee?.id || null,
          serviceEmployeeName: lead.service_employee?.name || null,
          serviceEmployeeEmail: lead.service_employee?.email || null,
          serviceEmployeeCode: lead.service_employee?.employee_code || null,
          assignedSalespersonId: crmUser ? crmUser.id : (salesperson.id || null),
          assignedSalespersonName: salesperson.name || null,
          assignedSalespersonEmail: salesperson.email || null,
          assignedSalespersonPhone: salesperson.phone || null,
          assignedSalespersonExtId: salesperson.external_id || null,
        }
      });

      const responseBody = { success: true, updated: true, crm_lead_id: existingLeadById.id };
      if (webhookLogId) {
        await prisma.webhookLog.update({
          where: { id: webhookLogId },
          data: {
            status: 200,
            response: JSON.stringify(responseBody),
            deliveryStatus: "SUCCESS",
          },
        });
      }
      return NextResponse.json(responseBody, { status: 200 });
    }

    // 6. Validación de Duplicados de Negocio (409 Conflict) (Solo al crear nuevo)
    const targetPatente = lead.vehicle?.patente ? lead.vehicle.patente.replace(/[^a-zA-Z0-9]/g, "").toUpperCase() : null;

    if (targetPatente) {
      const duplicateLead = await prisma.lead.findFirst({
        where: {
          rut: formattedRut,
          vehiclePatente: lead.vehicle.patente,
          status: { in: ["Pendiente", "Procesado"] },
        },
      });

      if (duplicateLead) {
        const errorMsg = "Lead duplicado. Ya existe una derivación activa para este cliente y patente.";
        if (webhookLogId) {
          await prisma.webhookLog.update({
            where: { id: webhookLogId },
            data: { status: 409, response: errorMsg, deliveryStatus: "FAILED" },
          });
        }
        return NextResponse.json({ error: errorMsg }, { status: 409 });
      }
    }

    // 7. Crear el Lead y asignar al vendedor

    const newLead = await prisma.lead.create({
      data: {
        name: lead.client.name,
        email: lead.client.email || null,
        phone: lead.client.phone || null,
        rut: formattedRut,
        source: "App Referidos", // Valor consistente para badges en la UI
        interest: lead.vehicle ? `${lead.vehicle.brand} ${lead.vehicle.model}`.trim().toUpperCase() : "Vehículo Comercial",
        message: lead.service_notes || "Creado desde App de Referidos",
        status: "Pendiente",
        
        // Datos de integración
        externalId: extId,
        dealershipId: lead.dealership?.id || null,
        dealershipName: lead.dealership?.name || null,
        dealershipCode: lead.dealership?.code || null,
        vehiclePatente: lead.vehicle?.patente || null,
        vehicleBrand: lead.vehicle?.brand || null,
        vehicleModel: lead.vehicle?.model || null,
        vehicleYear: lead.vehicle?.year ? Number(lead.vehicle.year) : null,
        vehicleVin: lead.vehicle?.vin || null,
        vehicleColor: lead.vehicle?.color || null,
        vehicleMileage: lead.vehicle?.mileage ? Number(lead.vehicle.mileage) : null,
        serviceNotes: lead.service_notes || null,
        referredAt: lead.referred_at ? new Date(lead.referred_at) : new Date(),
        serviceEmployeeId: lead.service_employee?.id || null,
        serviceEmployeeName: lead.service_employee?.name || null,
        serviceEmployeeEmail: lead.service_employee?.email || null,
        serviceEmployeeCode: lead.service_employee?.employee_code || null,
        assignedSalespersonId: crmUser ? crmUser.id : (salesperson.id || null),
        assignedSalespersonName: salesperson.name || null,
        assignedSalespersonEmail: salesperson.email || null,
        assignedSalespersonPhone: salesperson.phone || null,
        assignedSalespersonExtId: salesperson.external_id || null,
        referralStatus: "new",
      },
    });

    const responseBody = { success: true, crm_lead_id: newLead.id };

    if (webhookLogId) {
      await prisma.webhookLog.update({
        where: { id: webhookLogId },
        data: {
          status: 201,
          response: JSON.stringify(responseBody),
          deliveryStatus: "SUCCESS",
        },
      });
    }

    return NextResponse.json(responseBody, { status: 201 });
  } catch (error: any) {
    console.error("Error en webhook de creación de referidos:", error);
    const errorMsg = error?.message || "Error interno del servidor";
    if (webhookLogId) {
      await prisma.webhookLog.update({
        where: { id: webhookLogId },
        data: { status: 500, response: errorMsg, error: error.stack || null, deliveryStatus: "FAILED" },
      });
    }
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}
