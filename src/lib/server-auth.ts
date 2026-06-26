import { NextRequest, NextResponse } from "next/server";
import { verifyToken, type JwtPayload } from "@/lib/jwt";

/**
 * Lee el usuario autenticado desde los headers inyectados por el middleware.
 * El middleware ya verificó el JWT — aquí solo leemos el resultado.
 * Fallback: verifica el token directamente si los headers no están presentes.
 */
export function getAuthUser(request: NextRequest): JwtPayload | null {
  // Preferir headers inyectados por el middleware (más eficiente)
  const id = request.headers.get("x-user-id");
  const role = request.headers.get("x-user-role");
  const email = request.headers.get("x-user-email");

  if (id && role && email) {
    return { id, role, email };
  }

  // Fallback: verificar token directamente
  const token = request.cookies.get("pompeyo_token")?.value;
  if (!token) return null;
  return verifyToken(token);
}

/**
 * Requiere usuario autenticado. Retorna { user } o { error: NextResponse }.
 */
export function requireAuth(
  request: NextRequest
): { user: JwtPayload } | { error: NextResponse } {
  const user = getAuthUser(request);
  if (!user) {
    return {
      error: NextResponse.json(
        { error: "No autorizado. Inicia sesión para continuar." },
        { status: 401 }
      ),
    };
  }
  return { user };
}

/**
 * Requiere usuario autenticado CON uno de los roles indicados.
 */
export function requireRole(
  request: NextRequest,
  allowedRoles: string[]
): { user: JwtPayload } | { error: NextResponse } {
  const result = requireAuth(request);
  if ("error" in result) return result;

  if (!allowedRoles.includes(result.user.role)) {
    return {
      error: NextResponse.json(
        { error: "No tienes permisos suficientes para esta acción." },
        { status: 403 }
      ),
    };
  }
  return result;
}
