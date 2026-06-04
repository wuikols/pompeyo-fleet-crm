import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// PATCH /api/clients/bulk-agreements  { ids: string[], agreementIds: string[] }
export async function PATCH(request: Request) {
  try {
    const { ids, agreementIds } = await request.json();
    if (!Array.isArray(ids) || ids.length === 0) {
      return NextResponse.json({ error: "IDs de clientes requeridos" }, { status: 400 });
    }
    if (!Array.isArray(agreementIds)) {
      return NextResponse.json({ error: "agreementIds requeridos (debe ser un arreglo)" }, { status: 400 });
    }

    // Actualizar en transacción
    await prisma.$transaction(async (tx) => {
      for (const clientId of ids) {
        // 1. Eliminar relaciones existentes que no estén en el nuevo arreglo
        await tx.clientAgreement.deleteMany({
          where: {
            clientId,
            NOT: { agreementId: { in: agreementIds } },
          },
        });

        // 2. Crear las nuevas relaciones
        for (const aid of agreementIds) {
          await tx.clientAgreement.upsert({
            where: {
              clientId_agreementId: {
                clientId,
                agreementId: aid,
              },
            },
            update: {},
            create: {
              clientId,
              agreementId: aid,
            },
          });
        }
      }
    });

    return NextResponse.json({ ok: true, updated: ids.length });
  } catch (error: any) {
    console.error("Error en bulk-agreements:", error);
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}
