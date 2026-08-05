import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { generateFolio } from "@/lib/folio";

/**
 * POST /api/quotes/[id]/generate-final
 *
 * Genera la cotización FINAL a partir de la PRELIMINAR identificada por [id].
 *
 * Body: {
 *   vehicleSelections: [{ sourceVehicleId, cantidad?, precioUnitarioNet?, descuentoPct? }, ...]
 * }
 *
 * Comportamiento:
 *  - Solo válido si la cotización [id] es PRELIMINAR.
 *  - Solo válido si el proyecto NO tiene aún una FINAL.
 *  - Crea Quote FINAL con folio = `${preliminar.folio}-F`, status borrador.
 *  - Hereda solo los vehículos seleccionados; precios/cantidades opcionalmente overridable
 *    en el momento de la creación.
 *  - Bloquea la PRELIMINAR (lockedAt = now) para impedir más edición estructural.
 *  - Mueve el proyecto a stage "compra_real".
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const body = await request.json().catch(() => ({}));
    const selections: Array<{
      sourceVehicleId: string;
      cantidad?: number;
      precioUnitarioNet?: number;
      descuentoPct?: number;
      observaciones?: string;
    }> = Array.isArray(body.vehicleSelections) ? body.vehicleSelections : [];

    if (selections.length === 0) {
      return NextResponse.json({ error: "Debes seleccionar al menos un vehículo" }, { status: 400 });
    }

    const preliminar = await prisma.quote.findUnique({
      where: { id },
      include: { vehicles: true, project: { include: { quotes: true } } },
    });
    if (!preliminar) return NextResponse.json({ error: "Cotización no encontrada" }, { status: 404 });
    if (preliminar.kind !== "PRELIMINAR") {
      return NextResponse.json({ error: "Solo se puede generar FINAL desde una PRELIMINAR" }, { status: 400 });
    }
    if (!preliminar.active) {
      return NextResponse.json({ error: "Esta preliminar fue reemplazada por una recotización más reciente" }, { status: 400 });
    }
    const existingFinal = preliminar.project.quotes.find((q) => q.kind === "FINAL" && q.active);
    if (existingFinal) {
      return NextResponse.json({ error: "Ya existe una cotización FINAL para este proyecto" }, { status: 409 });
    }

    const sourceById = new Map(preliminar.vehicles.map((v) => [v.id, v]));
    for (const sel of selections) {
      if (!sourceById.has(sel.sourceVehicleId)) {
        return NextResponse.json(
          { error: `Vehículo ${sel.sourceVehicleId} no pertenece a la preliminar` },
          { status: 400 }
        );
      }
    }

    const result = await prisma.$transaction(async (tx) => {
      const folio = await generateFolio("FINAL", preliminar.folio, tx);

      const created = await tx.quote.create({
        data: {
          folio,
          kind: "FINAL",
          status: "borrador",
          projectId: preliminar.projectId,
          conditionsJson: preliminar.conditionsJson,
          vehicles: {
            create: selections.map((sel, idx) => {
              const src = sourceById.get(sel.sourceVehicleId)!;
              const cantidad = sel.cantidad ?? src.cantidad;
              const precio = sel.precioUnitarioNet ?? src.precioUnitarioNet;
              const desc = sel.descuentoPct ?? src.descuentoPct;
              return {
                vehicleSiiId: src.vehicleSiiId,
                tipo: src.tipo,
                marca: src.marca,
                modelo: src.modelo,
                version: src.version,
                anio: src.anio,
                transmision: src.transmision,
                traccion: src.traccion,
                cantidad,
                precioUnitarioNet: precio,
                descuentoPct: desc,
                precioLista: src.precioLista,
                bonoStellantis: src.bonoStellantis,
                bonoRed: src.bonoRed,
                bonoFi: src.bonoFi,
                calcConfig: src.calcConfig ?? undefined,
                observaciones: sel.observaciones ?? src.observaciones,
                sourceVehicleId: src.id,
                orden: idx,
              };
            }),
          },
        },
        include: { vehicles: true },
      });

      // Recalcular totales de la FINAL recién creada
      const amount = created.vehicles.reduce(
        (a, v) => a + (v.cantidad || 0) * (v.precioUnitarioNet || 0),
        0
      );
      const vehicleCount = created.vehicles.reduce((a, v) => a + (v.cantidad || 0), 0);
      const finalQuote = await tx.quote.update({
        where: { id: created.id },
        data: { amount, vehicleCount },
        include: { vehicles: true },
      });

      // Bloquear la PRELIMINAR
      await tx.quote.update({
        where: { id: preliminar.id },
        data: { lockedAt: new Date() },
      });

      // Mover proyecto a etapa "compra_real"
      await tx.quoteProject.update({
        where: { id: preliminar.projectId },
        data: { stage: "compra_real", closedAt: new Date(), stageCompraRealAt: new Date() },
      });

      return finalQuote;
    });

    return NextResponse.json(result);
  } catch (error) {
    console.error("Error generating final quote:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
