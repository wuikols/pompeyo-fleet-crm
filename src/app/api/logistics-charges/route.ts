import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/server-auth";

// Cargos de logística/preparación globales (Cotizador de Precios › pestaña "Cargos
// Logística"): traslado, combustible, set y pisos, revisión pre-compra, etc. Se
// trasladan al cliente sumándose al precio final del vehículo. Lista única para
// todo el sistema — no es por vehículo ni por cotización.
// `monto` se ingresa en BRUTO (con IVA) — el cotizador lo convierte a neto (÷1.19)
// antes de sumarlo al precio neto del vehículo.
// Visible para cualquier usuario autenticado; solo Administrador/Jefatura puede
// crear/editar/eliminar (ver requireRole en POST/PATCH/DELETE).

export async function GET() {
  try {
    const charges = await prisma.logisticsCharge.findMany({
      orderBy: [{ orden: "asc" }, { createdAt: "asc" }],
    });
    return NextResponse.json(charges);
  } catch (e) {
    console.error("Error al obtener cargos de logística:", e);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const auth = requireRole(req, ["Administrador", "Jefatura"]);
  if ("error" in auth) return auth.error;
  try {
    const body = await req.json();
    const nombre = typeof body.nombre === "string" && body.nombre.trim() ? body.nombre.trim() : "Nuevo Cargo";
    const monto = typeof body.monto === "number" && Number.isFinite(body.monto) ? body.monto : 0;

    const count = await prisma.logisticsCharge.count();
    const created = await prisma.logisticsCharge.create({
      data: { nombre, monto, orden: count },
    });
    return NextResponse.json(created, { status: 201 });
  } catch (e) {
    console.error("Error al crear cargo de logística:", e);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}
