/**
 * Audit Trail centralizado.
 * Registra acciones sensibles en la tabla AuditLog de forma no bloqueante.
 * Si falla el log, NO interrumpe la operación principal (best-effort).
 */
import { prisma } from "@/lib/prisma";
import { NextRequest } from "next/server";

export type AuditAction =
  | "CREATE"
  | "UPDATE"
  | "DELETE"
  | "LOGIN"
  | "LOGIN_FAIL"
  | "LOGOUT"
  | "AUTH_FAIL"
  | "EXPORT"
  | "PASSWORD_CHANGE"
  | "FILE_UPLOAD"
  | "FILE_DELETE"
  | "RATE_LIMIT";

export interface AuditParams {
  userId?: string;
  userEmail?: string;
  userRole?: string;
  action: AuditAction;
  entityType: string;
  entityId?: string;
  description?: string;
  /** Objeto plano con campos before/after para diffs de UPDATE */
  metadata?: Record<string, unknown>;
  ip?: string;
  userAgent?: string;
  success?: boolean;
}

/**
 * Registra un evento en el audit log. Nunca lanza excepciones.
 */
export async function auditLog(params: AuditParams): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        userId: params.userId ?? null,
        userEmail: params.userEmail ?? null,
        userRole: params.userRole ?? null,
        action: params.action,
        entityType: params.entityType,
        entityId: params.entityId ?? null,
        description: params.description ?? null,
        metadata: params.metadata ? JSON.stringify(params.metadata) : null,
        ip: params.ip ?? null,
        userAgent: params.userAgent ?? null,
        success: params.success ?? true,
      },
    });
  } catch (e) {
    // El audit log nunca debe interrumpir la operación principal
    console.error("[AuditLog] Error al registrar evento:", e);
  }
}

/**
 * Extrae IP y User-Agent de un NextRequest.
 */
export function getRequestMeta(request: NextRequest | Request): {
  ip: string;
  userAgent: string;
} {
  const req = request as NextRequest;
  const ip =
    req.headers?.get("x-forwarded-for")?.split(",")[0].trim() ||
    req.headers?.get("x-real-ip") ||
    "unknown";
  const userAgent = req.headers?.get("user-agent") || "unknown";
  return { ip, userAgent };
}
