import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";

/**
 * Genera el próximo folio correlativo anual para una cotización.
 *
 * Formato:
 *   - Preliminar: `COT-{YYYY}-{NNNN}`           (ej: COT-2026-0142)
 *   - Final:      `COT-{YYYY}-{NNNN}-F`         (ej: COT-2026-0142-F)
 *
 * La FINAL reutiliza el número de su preliminar (mismo expediente),
 * por eso solo se incrementa el contador cuando se crea una preliminar.
 *
 * @param kind  "PRELIMINAR" o "FINAL"
 * @param baseFolio  Folio de la preliminar padre cuando kind === "FINAL"
 * @param tx  Cliente Prisma transaccional opcional (para usar dentro de $transaction)
 */
export async function generateFolio(
  kind: "PRELIMINAR" | "FINAL",
  baseFolio?: string,
  tx?: Prisma.TransactionClient
): Promise<string> {
  const client = tx ?? prisma;

  if (kind === "FINAL") {
    if (!baseFolio) {
      throw new Error("generateFolio(FINAL) requiere baseFolio de la preliminar");
    }
    return `${baseFolio}-F`;
  }

  const year = new Date().getFullYear();

  // upsert + increment atómico
  const counter = await client.quoteCounter.upsert({
    where: { year },
    update: { lastNumber: { increment: 1 } },
    create: { year, lastNumber: 1 },
  });

  const month = String(new Date().getMonth() + 1).padStart(2, "0");
  const padded = String(counter.lastNumber).padStart(3, "0");
  return `COT${year}${month}${padded}`;
}

/** Devuelve true si el folio corresponde a una cotización final. */
export function isFinalFolio(folio: string): boolean {
  return folio.endsWith("-F");
}

/** Dado un folio final, devuelve el folio de su preliminar padre. */
export function parentFolioOf(finalFolio: string): string {
  if (!isFinalFolio(finalFolio)) {
    throw new Error(`Folio ${finalFolio} no es un folio final`);
  }
  return finalFolio.slice(0, -2);
}
