import { NextRequest, NextResponse } from "next/server";

// ── Orígenes permitidos ───────────────────────────────────────────────────────
// Solo el dominio de producción y localhost en desarrollo.
// Cualquier otra origen que intente llamar a la API es rechazado con 403.
const ALLOWED_ORIGINS = new Set([
  "https://pompeyo.vercel.app",
  "http://localhost:3000",
  "http://localhost:3001",
]);

function getAllowedOrigin(origin: string | null): string | null {
  if (!origin) return null;
  if (ALLOWED_ORIGINS.has(origin)) return origin;
  // Permitir previews de Vercel del mismo proyecto
  if (/^https:\/\/pompeyo-[a-z0-9]+-wuikols\.vercel\.app$/.test(origin)) return origin;
  return null;
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const origin = request.headers.get("origin");

  // ── Solo aplica a rutas de API ──────────────────────────────────────────────
  if (!pathname.startsWith("/api/")) {
    return NextResponse.next();
  }

  const allowedOrigin = getAllowedOrigin(origin);

  // ── Preflight OPTIONS ───────────────────────────────────────────────────────
  if (request.method === "OPTIONS") {
    if (!origin || !allowedOrigin) {
      return new NextResponse(null, { status: 204 });
    }
    return new NextResponse(null, {
      status: 204,
      headers: {
        "Access-Control-Allow-Origin":      allowedOrigin,
        "Access-Control-Allow-Methods":     "GET, POST, PUT, PATCH, DELETE, OPTIONS",
        "Access-Control-Allow-Headers":     "Content-Type, Authorization, x-user-id, x-user-role",
        "Access-Control-Allow-Credentials": "true",
        "Access-Control-Max-Age":           "86400",
        "Vary":                             "Origin",
      },
    });
  }

  // ── Solicitudes con origen externo no permitido → 403 ─────────────────────
  // Las llamadas server-to-server (sin header Origin) se dejan pasar;
  // eso cubre las rutas API llamadas desde el propio Next.js (RSC / Server Actions).
  if (origin && !allowedOrigin) {
    return new NextResponse(
      JSON.stringify({ error: "Origen no permitido" }),
      {
        status: 403,
        headers: { "Content-Type": "application/json" },
      }
    );
  }

  // ── Pasar la solicitud y agregar cabeceras CORS en la respuesta ─────────────
  const response = NextResponse.next();

  if (allowedOrigin) {
    response.headers.set("Access-Control-Allow-Origin",      allowedOrigin);
    response.headers.set("Access-Control-Allow-Credentials", "true");
    response.headers.set("Vary",                             "Origin");
  }

  return response;
}

export const config = {
  matcher: "/api/:path*",
};
