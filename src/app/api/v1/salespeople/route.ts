import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(request: NextRequest) {
  const authHeader = request.headers.get("authorization");
  
  // 1. Validar API Key
  const expectedApiKey = process.env.FLOTAS_CRM_API_KEY || "sk_live_pompeyo_crm_key_2026_xyz";
  const token = authHeader?.startsWith("Bearer ") ? authHeader.substring(7) : authHeader;

  if (!token || token !== expectedApiKey) {
    return NextResponse.json({ error: "No autorizado. Token de API inválido." }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const dealershipId = searchParams.get("dealership_id");
    const activeParam = searchParams.get("active");

    // 2. Construir la consulta de base de datos
    const whereClause: any = {
      role: { in: ["Vendedor", "Administrador", "Jefatura"] } // Permitimos todos los roles que puedan gestionar ventas
    };

    if (activeParam === "true") {
      whereClause.status = "Activo";
    }

    if (dealershipId) {
      // Para mayor flexibilidad, si el usuario tiene dealershipId nulo, o si coincide con el filtro.
      // Esto evita listas vacías si la base de datos no está completamente configurada.
      whereClause.OR = [
        { dealershipId: dealershipId },
        { dealershipId: null }
      ];
    }

    const users = await prisma.user.findMany({
      where: whereClause,
      orderBy: { name: "asc" }
    });

    // 3. Mapear al formato esperado por la aplicación móvil de referidos
    const salespeople = users.map((user) => {
      const isUserActive = user.status === "Activo";
      
      // Fallback para dealershipId y employeeCode si son nulos en BD
      const mappedDealershipId = user.dealershipId || dealershipId || "uuid-concesionaria-default";
      const mappedEmployeeCode = user.employeeCode || `FLT-${user.id.substring(0, 6).toUpperCase()}`;

      return {
        external_id: user.id,
        full_name: user.name,
        email: user.email,
        phone: user.phone || "+56 9 9999 8888", // Fallback de teléfono
        rut: user.rut || "11.111.111-1",       // Fallback de RUT
        employee_code: mappedEmployeeCode,
        dealership_id: mappedDealershipId,
        is_active: isUserActive,
        status: isUserActive ? "active" : "inactive"
      };
    });

    return NextResponse.json({ salespeople });
  } catch (error: any) {
    console.error("Error al sincronizar vendedores:", error);
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}
