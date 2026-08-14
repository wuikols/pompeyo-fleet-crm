import { NextResponse } from "next/server";
import { PrismaClient } from "@prisma/client";
import { requirePermission } from "@/lib/server-auth";

const prisma = new PrismaClient();

/**
 * Devuelve todas las cotizaciones de crédito (CreditSimulation) registradas
 * para un conjunto de vehículos de cotización — usado por el PDF de la
 * cotización para incluir TODAS las simulaciones agregadas desde la pestaña
 * "Seguimiento F&I" del cliente, no solo la simulación rápida embebida.
 */
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const idsParam = searchParams.get("vehicleIds");
    const vehicleIds = (idsParam || "").split(",").map((s) => s.trim()).filter(Boolean);
    if (vehicleIds.length === 0) return NextResponse.json([]);

    const sims = await prisma.creditSimulation.findMany({
      where: { quoteVehicleId: { in: vehicleIds } },
      include: {
        quoteVehicle: {
          include: { quote: { include: { project: true } } },
        },
      },
      orderBy: { createdAt: "asc" },
    });

    return NextResponse.json(sims);
  } catch (error) {
    console.error("Error fetching F&I simulations by vehicleIds:", error);
    return NextResponse.json({ error: "Failed to fetch F&I simulations" }, { status: 500 });
  }
}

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
