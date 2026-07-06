import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";
import { resolvePriceEntry } from "@/lib/priceLookup";
import { computeDefaultStateValues, computeBestPricing, DEFAULT_CALC_CONFIG_BASE, type CalcConfig } from "@/lib/calculadora";
import { createNotification } from "@/lib/notifications";

/**
 * Recorre las cotizaciones en estado "pendiente_precios" (creadas por Recotizar
 * cuando el precio del mes siguiente todavía no estaba disponible) cuyos vehículos
 * pertenezcan a alguna de las `marcas` recién actualizadas en la lista de precios,
 * y las recalcula si TODOS sus vehículos ya tienen precio disponible.
 *
 * Se llama después de subir una lista de precios nueva (src/app/api/price-lists/route.ts).
 */
export async function recalcPendingQuotesForBrands(marcas: string[]): Promise<{ quotesResolved: number; quotesChecked: number }> {
  if (marcas.length === 0) return { quotesResolved: 0, quotesChecked: 0 };

  const pendingVehicles = await prisma.quoteVehicle.findMany({
    where: { marca: { in: marcas }, quote: { status: "pendiente_precios" } },
    select: { quoteId: true },
  });
  const quoteIds = Array.from(new Set(pendingVehicles.map((v) => v.quoteId)));
  if (quoteIds.length === 0) return { quotesResolved: 0, quotesChecked: 0 };

  let quotesResolved = 0;
  for (const quoteId of quoteIds) {
    try {
      const resolved = await recalcOneQuoteIfReady(quoteId);
      if (resolved) quotesResolved++;
    } catch (e) {
      // Una cotización con error no debe frenar el recálculo del resto.
      console.error(`Error recalculando cotización ${quoteId}:`, e);
    }
  }
  return { quotesResolved, quotesChecked: quoteIds.length };
}

// Devuelve datos para notificar si la cotización quedó resuelta, o null si sigue
// pendiente (todavía falta el precio de algún vehículo) o ya no corresponde procesarla.
async function recalcOneQuoteIfReady(quoteId: string): Promise<{ userId: string | null; folio: string } | null> {
  const outcome = await prisma.$transaction(async (tx) => {
    const quote = await tx.quote.findUnique({
      where: { id: quoteId },
      include: { vehicles: true, project: { include: { client: true } } },
    });
    if (!quote || quote.status !== "pendiente_precios") return null;

    const priceEntries = await Promise.all(
      quote.vehicles.map((v) => resolvePriceEntry({ marca: v.marca, version: v.version || "" }, tx))
    );
    if (!priceEntries.every((p) => !!p)) return null; // todavía falta el precio de algún vehículo

    for (let i = 0; i < quote.vehicles.length; i++) {
      const v = quote.vehicles[i];
      const priceEntry = priceEntries[i]!;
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
      const freshStateValues = computeDefaultStateValues(priceEntry, configBase, null, false);
      const freshConfig: CalcConfig = { ...configBase, stateValues: freshStateValues };
      const best = computeBestPricing(priceEntry, freshConfig);

      await tx.quoteVehicle.update({
        where: { id: v.id },
        data: {
          precioUnitarioNet: best.precioUnitarioNet,
          precioLista: best.precioLista,
          bonoStellantis: best.bonoStellantis,
          bonoRed: best.bonoRed,
          bonoFi: best.bonoFi,
          descuentoPct: best.descuentoPct,
          calcConfig: freshConfig as unknown as Prisma.InputJsonValue,
        },
      });
    }

    const updatedVehicles = await tx.quoteVehicle.findMany({ where: { quoteId } });
    const amount = updatedVehicles.reduce((a, v) => a + (v.cantidad || 0) * (v.precioUnitarioNet || 0), 0);
    const vehicleCount = updatedVehicles.reduce((a, v) => a + (v.cantidad || 0), 0);
    await tx.quote.update({ where: { id: quoteId }, data: { status: "borrador", amount, vehicleCount } });

    const cli = quote.project.client;
    return { userId: cli?.ownerId || cli?.creatorId || null, folio: quote.folio };
  });

  if (!outcome) return null;

  // Notificación fuera de la transacción (no crítica: si falla, no debe revertir el recálculo).
  try {
    if (outcome.userId) {
      await createNotification({
        userId: outcome.userId,
        type: "quote_expiring_resolved",
        title: "Cotización con precios actualizados",
        description: `Tu cotización recotizada ${outcome.folio} ya tiene precios nuevos. Revísala antes de enviarla.`,
        link: "/cotizaciones",
        entityType: "quote",
        entityId: quoteId,
      });
    }
  } catch (e) {
    console.error(`Error notificando recálculo de cotización ${quoteId}:`, e);
  }

  return outcome;
}
