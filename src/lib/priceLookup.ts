import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";

/**
 * Busca el precio de una marca+versión en VehiclePriceList, con la misma cascada
 * exacta → parcial (contains) → tokenizada que ya usaba GET /api/price-lists/lookup.
 *
 * Si se pasan `mes`/`anio`, busca el precio de ESE mes específico (usado por
 * Recotizar y por el recálculo automático al subir una lista de precios nueva).
 * Si se omiten, se comporta igual que antes: toma el más reciente disponible.
 *
 * @param tx  Cliente Prisma transaccional opcional (para usar dentro de $transaction)
 */
export async function resolvePriceEntry(
  { marca, version, mes, anio }: { marca?: string | null; version: string; mes?: number; anio?: number },
  tx?: Prisma.TransactionClient
) {
  const client = tx ?? prisma;
  const versionTrim = version?.trim();
  if (!versionTrim) return null;

  const marcaTrim = marca?.trim();
  const marcaWhere = marcaTrim ? { marca: { equals: marcaTrim, mode: "insensitive" as const } } : {};
  const periodWhere = mes !== undefined && anio !== undefined ? { mes, anio } : {};

  // 1. Búsqueda exacta
  const exact = await client.vehiclePriceList.findFirst({
    where: { version: { equals: versionTrim, mode: "insensitive" }, ...marcaWhere, ...periodWhere },
    orderBy: [{ anio: "desc" }, { mes: "desc" }],
  });
  if (exact) return exact;

  // 2. Búsqueda parcial (contains)
  const partial = await client.vehiclePriceList.findFirst({
    where: { version: { contains: versionTrim, mode: "insensitive" }, ...marcaWhere, ...periodWhere },
    orderBy: [{ anio: "desc" }, { mes: "desc" }],
  });
  if (partial) return partial;

  // 3. Búsqueda inversa (la versión del SII podría ser más larga que la del price list)
  // Tokenizar y buscar por palabras clave relevantes
  const tokens = versionTrim.split(/\s+/).filter((t) => t.length > 3).slice(0, 4);
  for (const token of tokens) {
    const tokenMatch = await client.vehiclePriceList.findFirst({
      where: { version: { contains: token, mode: "insensitive" }, ...marcaWhere, ...periodWhere },
      orderBy: [{ anio: "desc" }, { mes: "desc" }],
    });
    if (tokenMatch) return tokenMatch;
  }

  return null;
}
