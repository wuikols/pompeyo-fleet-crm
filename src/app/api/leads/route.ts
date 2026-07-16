import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthUser } from "@/lib/server-auth";
import { checkPermission } from "@/lib/permissions";

// GET /api/leads - Obtiene todos los leads
export async function GET(request: NextRequest) {
  try {
    const user = getAuthUser(request);
    if (!user) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    // Verificar permisos para ver leads
    const { allowed } = await checkPermission(user.id, "leads", "view");
    if (!allowed && user.role !== "Administrador") {
      return NextResponse.json({ error: "No dispones de suficientes permisos para esto" }, { status: 403 });
    }

    const leads = await prisma.lead.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        client: {
          select: {
            id: true,
            name: true,
            rut: true,
          }
        }
      }
    });

    return NextResponse.json(leads);
  } catch (error: any) {
    console.error("Error al obtener leads:", error);
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}

// POST /api/leads - Crea un lead (público / externo)
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { name, email, phone, rut, source, campaign, interest, message } = body;

    if (!name) {
      return NextResponse.json({ error: "El nombre es obligatorio" }, { status: 400 });
    }

    // Validar API key si viene de fuera y no hay sesión de usuario
    const user = getAuthUser(request);
    const envApiKey = process.env.LEADS_API_KEY;
    const apiKey = request.headers.get("x-api-key");

    if (!user && envApiKey && apiKey !== envApiKey) {
      return NextResponse.json({ error: "No autorizado. Token de API inválido." }, { status: 401 });
    }

    const lead = await prisma.lead.create({
      data: {
        name,
        email: email || null,
        phone: phone || null,
        rut: rut || null,
        source: source || "Externo",
        campaign: campaign || null,
        interest: interest || null,
        message: message || null,
        status: "Pendiente",
      },
    });

    return NextResponse.json(lead, { status: 201 });
  } catch (error: any) {
    console.error("Error al crear lead:", error);
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}
