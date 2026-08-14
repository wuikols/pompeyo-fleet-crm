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

/**
 * Valida y convierte una fecha "YYYY-MM-DD" (input type=date) a Date.
 * Rechaza años fuera de rango (ej: "20263-10-01" por un dígito de más al
 * escribir) que Prisma no logra convertir y hacían caer el endpoint con 500.
 */
function parseFechaPrimerPago(raw: unknown): { ok: true; value: Date | null } | { ok: false; error: string } {
  if (!raw) return { ok: true, value: null };
  const str = String(raw);
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(str);
  if (!match) return { ok: false, error: "Fecha Primer Pago inválida" };
  const year = Number(match[1]);
  if (year < 1950 || year > 2100) {
    return { ok: false, error: `El año de la Fecha Primer Pago (${year}) no es válido` };
  }
  const date = new Date(str);
  if (isNaN(date.getTime())) return { ok: false, error: "Fecha Primer Pago inválida" };
  return { ok: true, value: date };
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

    const fecha = parseFechaPrimerPago(data.fechaPrimerPago);
    if (!fecha.ok) return NextResponse.json({ error: fecha.error }, { status: 400 });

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
        fechaPrimerPago: fecha.value,
        quoteVehicleId: data.quoteVehicleId,
      },
    });

    return NextResponse.json(sim);
  } catch (error) {
    console.error("Error creating F&I simulation:", error);
    return NextResponse.json({ error: "Failed to create F&I simulation" }, { status: 500 });
  }
}
