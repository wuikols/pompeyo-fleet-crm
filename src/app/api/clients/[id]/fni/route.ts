import { NextResponse } from "next/server";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    
    // 1. Obtener simulaciones reales de la BD
    const dbSimulations = await prisma.creditSimulation.findMany({
      where: {
        quoteVehicle: {
          quote: {
            project: {
              clientId: id,
            },
          },
        },
      },
      include: {
        quoteVehicle: {
          include: {
            quote: {
              include: { project: true },
            },
          },
        },
      },
      orderBy: { updatedAt: "desc" },
    });

    // 2. Obtener vehículos cotizados del cliente que tengan F&I incrustado
    const vehiclesWithFni = await prisma.quoteVehicle.findMany({
      where: {
        quote: {
          project: { clientId: id }
        },
        calcConfig: { not: undefined }
      },
      include: {
        quote: { include: { project: true } }
      },
      orderBy: { updatedAt: "desc" }
    });

    // Mapear los vehículos que tengan calcConfig.fni a un objeto tipo CreditSimulation
    const virtualSimulations = vehiclesWithFni
      .filter(v => v.calcConfig && (v.calcConfig as any).fni)
      .map(v => {
        const fni = (v.calcConfig as any).fni;
        const precioBruto = (v.precioUnitarioNet || 0) * 1.19;
        return {
          id: `virtual_${v.id}`, // Marcador especial
          financiera: fni.financiera || "Santander Consumer",
          tipoCredito: fni.tipoCredito || "Convencional",
          pie: fni.pie || 0,
          plazo: fni.plazo || 36,
          tasaInteres: fni.tasaInteres || 0,
          valorCuota: fni.valorCuota || 0,
          incluyeSeguro: fni.incluyeSeguro || false,
          segurosAsociados: fni.segurosAsociados || "",
          estadoAprobacion: fni.estadoAprobacion || "En Evaluación",
          montoSolicitado: fni.montoSolicitado || precioBruto,
          adicionales: fni.adicionales || 0,
          compraParaRut: fni.compraParaRut || "",
          compraParaNombre: fni.compraParaNombre || "",
          montoAprobado: fni.montoAprobado || 0,
          montoAFinanciar: fni.montoAFinanciar || 0,
          montoCredito: fni.montoCredito || 0,
          cae: fni.cae || 0,
          fechaPrimerPago: fni.fechaPrimerPago || null,
          observaciones: fni.observaciones || "",
          ejecutivoFi: fni.ejecutivoFi || "",
          createdAt: v.updatedAt,
          updatedAt: v.updatedAt,
          quoteVehicleId: v.id,
          quoteVehicle: v
        };
      });

    // Merge y ordenar por fecha
    const allSimulations = [...dbSimulations, ...virtualSimulations].sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );

    return NextResponse.json(allSimulations);
  } catch (error) {
    console.error("Error fetching F&I data:", error);
    return NextResponse.json({ error: "Failed to fetch F&I data" }, { status: 500 });
  }
}
