import { NextResponse } from "next/server";
import { PrismaClient } from "@prisma/client";
import { requirePermission } from "@/lib/server-auth";

const prisma = new PrismaClient();

export async function POST(request: Request) {
  const authResult = await requirePermission(request as any, "cotizaciones", "create");
  if ("error" in authResult) return authResult.error;

  try {
    const data = await request.json();
    
    // Required base field: quoteVehicleId
    if (!data.quoteVehicleId) {
      return NextResponse.json({ error: "quoteVehicleId is required" }, { status: 400 });
    }

    const sim = await prisma.creditSimulation.create({
      data: {
        financiera: data.financiera || "Forum",
        pie: data.pie || 0,
        plazo: data.plazo || 36,
        tasaInteres: data.tasaInteres || 0,
        valorCuota: data.valorCuota || 0,
        incluyeSeguro: data.incluyeSeguro || false,
        segurosAsociados: data.segurosAsociados || null,
        estadoAprobacion: data.estadoAprobacion || "En Evaluación",
        observaciones: data.observaciones || null,
        montoSolicitado: data.montoSolicitado || 0,
        adicionales: data.adicionales || 0,
        compraParaRut: data.compraParaRut || null,
        compraParaNombre: data.compraParaNombre || null,
        montoAprobado: data.montoAprobado || 0,
        ejecutivoFi: data.ejecutivoFi || null,
        montoAFinanciar: data.montoAFinanciar || 0,
        montoCredito: data.montoCredito || 0,
        cae: data.cae || 0,
        tipoCredito: data.tipoCredito || "Convencional",
        fechaPrimerPago: data.fechaPrimerPago ? new Date(data.fechaPrimerPago) : null,
        quoteVehicleId: data.quoteVehicleId,
      },
    });

    return NextResponse.json(sim);
  } catch (error) {
    console.error("Error creating F&I simulation:", error);
    return NextResponse.json({ error: "Failed to create F&I simulation" }, { status: 500 });
  }
}
