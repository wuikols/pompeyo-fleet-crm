import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";
import { generateFolio } from "@/lib/folio";
import { resolvePriceEntry } from "@/lib/priceLookup";
import { computeDefaultStateValues, computeBestPricing, DEFAULT_CALC_CONFIG_BASE, type CalcConfig } from "@/lib/calculadora";

/**
 * POST /api/quotes/[id]/recotizar
 *
 * Genera una cotización PRELIMINAR nueva y activa a partir de una preliminar
 * próxima a vencer, copiando sus vehículos e intentando usar los precios del
 * MES SIGUIENTE (tabla VehiclePriceList).
 *
 * Comportamiento:
 *  - Solo válido si [id] es PRELIMINAR y está activa.
 *  - Si TODOS los vehículos tienen precio disponible para el mes siguiente →
 *    se recalculan (misma matemática que el cotizador) y la nueva cotización
 *    queda en estado normal ("borrador"), lista para revisar y enviar.
 *  - Si falta el precio de algún vehículo (normal: la lista de precios del mes
 *    nuevo recién se sube el día hábil 1) → la nueva cotización queda en
 *    "pendiente_precios", con los valores del mes anterior como referencia.
 *    El recálculo automático (al subir la lista de precios) la resuelve sola.
 *  - La cotización vieja queda marcada como reemplazada (active=false), sin
 *    borrarse — sigue existiendo como historial.
 *  - El proyecto NO cambia de etapa (sigue en "preliminar").
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const userRole = request.headers.get("x-user-role");
    const userId = request.headers.get("x-user-id");

    const source = await prisma.quote.findUnique({
      where: { id },
      include: { vehicles: { orderBy: { orden: "asc" } }, project: { include: { client: true } } },
    });
    if (!source) return NextResponse.json({ error: "Cotización no encontrada" }, { status: 404 });

    if (userRole === "Vendedor" && userId) {
      const clientOwner = source.project.client?.ownerId || source.project.client?.creatorId;
      if (clientOwner && clientOwner !== userId) {
        return NextResponse.json({ error: "No tienes permiso para modificar esta cotización." }, { status: 403 });
      }
    }

    if (source.kind !== "PRELIMINAR") {
      return NextResponse.json({ error: "Solo se puede recotizar una PRELIMINAR" }, { status: 400 });
    }
    if (!source.active) {
      return NextResponse.json({ error: "Esta cotización ya fue reemplazada por una recotización anterior" }, { status: 409 });
    }
    if (source.vehicles.length === 0) {
      return NextResponse.json({ error: "La cotización no tiene vehículos" }, { status: 400 });
    }

    // Mes actual para recotizar con precios del mes en curso
    const now = new Date();
    const targetMes = now.getMonth() + 1;
    const targetAnio = now.getFullYear();

    // Buscar precio del mes siguiente para cada vehículo
    const priceEntries = await Promise.all(
      source.vehicles.map((v) => resolvePriceEntry({ marca: v.marca, version: v.version || "", mes: targetMes, anio: targetAnio }))
    );
    const allResolved = priceEntries.every((p) => !!p);

    const result = await prisma.$transaction(async (tx) => {
      // Re-chequeo de la regla "solo 1 preliminar activa por proyecto" dentro de la
      // transacción, para minimizar (no eliminar del todo) la ventana de carrera si
      // dos acciones de recotizar ocurrieran casi simultáneamente.
      const stillActive = await tx.quote.findUnique({ where: { id: source.id }, select: { active: true } });
      if (!stillActive?.active) {
        throw new Error("RACE_ALREADY_REPLACED");
      }

      const folio = await generateFolio("PRELIMINAR", undefined, tx);

      const newVehiclesData = source.vehicles.map((v, idx) => {
        if (allResolved) {
          const priceEntry = priceEntries[idx]!;
          // Base de configuración (tipo de venta, medio de pago, tramo, etc.) desde lo
          // que el vendedor ya había elegido en la cotización original; si no hay
          // config guardada (cotizaciones antiguas), se usa un valor por defecto.
          const saved = v.calcConfig as unknown as Partial<CalcConfig> | null;
          const configBase =
            saved && saved.medioPago && saved.tramoB2b && saved.tipoConcesionario
              ? {
                  tipoVenta: saved.tipoVenta ?? DEFAULT_CALC_CONFIG_BASE.tipoVenta,
                  excepcionTopes: !!saved.excepcionTopes,
                  tramoB2b: saved.tramoB2b,
                  tipoConcesionario: saved.tipoConcesionario,
                  medioPago: saved.medioPago,
                }
              : DEFAULT_CALC_CONFIG_BASE;
          // El recálculo automático siempre regenera los montos DESDE CERO contra el
          // precio nuevo (los valores manuales que el vendedor haya escrito a mano en
          // la cotización original no se pueden preservar — se le avisa para que la
          // revise antes de enviar).
          const freshStateValues = computeDefaultStateValues(priceEntry, configBase, null, false);
          const freshConfig: CalcConfig = { ...configBase, stateValues: freshStateValues };
          const best = computeBestPricing(priceEntry, freshConfig);
          return {
            vehicleSiiId: v.vehicleSiiId,
            tipo: v.tipo,
            marca: v.marca,
            modelo: v.modelo,
            version: v.version,
            anio: v.anio,
            transmision: v.transmision,
            traccion: v.traccion,
            cantidad: v.cantidad,
            precioUnitarioNet: best.precioUnitarioNet,
            descuentoPct: best.descuentoPct,
            precioLista: best.precioLista,
            bonoStellantis: best.bonoStellantis,
            bonoRed: best.bonoRed,
            bonoFi: best.bonoFi,
            calcConfig: freshConfig as unknown as Prisma.InputJsonValue,
            observaciones: v.observaciones,
            sourceVehicleId: v.id,
            orden: idx,
          };
        }
        // Sin precio nuevo todavía: clonar valores tal cual, como referencia provisoria.
        return {
          vehicleSiiId: v.vehicleSiiId,
          tipo: v.tipo,
          marca: v.marca,
          modelo: v.modelo,
          version: v.version,
          anio: v.anio,
          transmision: v.transmision,
          traccion: v.traccion,
          cantidad: v.cantidad,
          precioUnitarioNet: v.precioUnitarioNet,
          descuentoPct: v.descuentoPct,
          precioLista: v.precioLista,
          bonoStellantis: v.bonoStellantis,
          bonoRed: v.bonoRed,
          bonoFi: v.bonoFi,
          calcConfig: v.calcConfig ?? undefined,
          observaciones: v.observaciones,
          sourceVehicleId: v.id,
          orden: idx,
        };
      });

      const created = await tx.quote.create({
        data: {
          folio,
          kind: "PRELIMINAR",
          status: allResolved ? "borrador" : "pendiente_precios",
          active: true,
          projectId: source.projectId,
          conditionsJson: source.conditionsJson,
          vehicles: { create: newVehiclesData },
        },
        include: { vehicles: true },
      });

      const amount = created.vehicles.reduce((a, v) => a + (v.cantidad || 0) * (v.precioUnitarioNet || 0), 0);
      const vehicleCount = created.vehicles.reduce((a, v) => a + (v.cantidad || 0), 0);
      const newQuote = await tx.quote.update({
        where: { id: created.id },
        data: { amount, vehicleCount },
        include: { vehicles: true },
      });

      await tx.quote.update({
        where: { id: source.id },
        data: { active: false, replacedAt: new Date(), replacedByQuoteId: newQuote.id },
      });

      await tx.quoteProject.update({
        where: { id: source.projectId },
        data: { dateISO: new Date(), stage: "vigente" },
      });

      return newQuote;
    });

    return NextResponse.json(result);
  } catch (error: any) {
    if (error?.message === "RACE_ALREADY_REPLACED") {
      return NextResponse.json({ error: "Esta cotización ya fue recotizada, recarga la página." }, { status: 409 });
    }
    console.error("Error al recotizar:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
