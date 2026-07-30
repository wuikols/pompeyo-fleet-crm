import { NextRequest, NextResponse } from "next/server";
import type { JwtPayload } from "@/lib/jwt";

/**
 * Lee el usuario autenticado desde los headers inyectados por el middleware.
 * El middleware ya verificó el JWT — aquí solo leemos el resultado.
 */
export function getAuthUser(request: NextRequest): JwtPayload | null {
  const id = request.headers.get("x-user-id");
  const role = request.headers.get("x-user-role");
  const email = request.headers.get("x-user-email");

  if (id && role && email) {
    return { id, role, email };
  }

  return null;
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

import { checkPermission, type Action } from "./permissions";

/**
 * Requiere que el usuario autenticado tenga permiso explícito en la matriz de permisos.
 */
export async function requirePermission(
  request: NextRequest,
  moduleKey: string,
  action: Action
): Promise<{ user: JwtPayload; permissions: { ownOnly: boolean; teamOnly: boolean } } | { error: NextResponse }> {
  const result = requireAuth(request);
  if ("error" in result) return result;

  const { user } = result;

  // Administrador tiene acceso total por defecto a todo (excepto ownOnly, que ignora)
  if (user.role === "Administrador") {
    return { user, permissions: { ownOnly: false, teamOnly: false } };
  }

  // Consultar base de datos para la matriz de permisos
  const perm = await checkPermission(user.id, moduleKey, action);

  if (!perm.allowed) {
    // Parche: Permitir a Jefatura acceso a oportunidades aunque la BD lo deniegue
    if (user.role === "Jefatura" && moduleKey === "oportunidades") {
      return { user, permissions: { ownOnly: false, teamOnly: true } };
    }
    // Parche: Permitir a Vendedor acceso a oportunidades (sólo las suyas)
    if (user.role === "Vendedor" && moduleKey === "oportunidades") {
      return { user, permissions: { ownOnly: true, teamOnly: false } };
    }

    return {
      error: NextResponse.json(
        { error: "No dispones de suficientes permisos para realizar esta acción." },
        { status: 403 }
      ),
    };
  }

  return { user, permissions: { ownOnly: perm.ownOnly, teamOnly: perm.teamOnly } };
}
