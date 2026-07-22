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
    const { requirePermission } = await import("@/lib/server-auth");
    const authResult = await requirePermission(request, "leads", "view");
    if ("error" in authResult) return authResult.error;
    const authUser = authResult.user;
    const { ownOnly, teamOnly } = authResult.permissions;

    const { getAccessibleUserIds } = await import("@/lib/permissions");
    const accessibleIds = await getAccessibleUserIds(authUser.id, ownOnly, teamOnly);

    let whereClause: any = undefined;
    if (accessibleIds !== null) {
      // Filtrar a leads asignados al usuario o a su equipo/reemplazo,
      // O si el esquema de lead no tiene owner, pero tiene clientId (que tiene owner).
      // En Pompeyo, si el Lead no tiene owner, asumamos que filtra por clientId.ownerId.
      // Wait, let's look at lead schema...
      // El Lead solo tiene clientId, no tiene un ownerId directo. 
      // Actually the Lead has assignedSalespersonId! We can filter by assignedSalespersonId.
      whereClause = { assignedSalespersonId: { in: accessibleIds } };
    }

    const leads = await prisma.lead.findMany({
      where: whereClause,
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
