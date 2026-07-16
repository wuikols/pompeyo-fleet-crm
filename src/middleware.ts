import { NextRequest, NextResponse } from "next/server";
import { verifyToken, signToken } from "@/lib/jwt";
import { rateLimit } from "@/lib/rate-limit";

// ── Orígenes permitidos ───────────────────────────────────────────────────────
const ALLOWED_ORIGINS = new Set([
  "https://pompeyo.vercel.app",
  "http://localhost:3000",
  "http://localhost:3001",
]);

// ── Rutas que NO requieren token JWT ─────────────────────────────────────────
const PUBLIC_ROUTES = new Set([
  "/api/auth/login",
  "/api/auth/logout",
  "/api/notifications/cron", // protegida por CRON_SECRET propio
]);

// Prefijos públicos (rutas con parámetros dinámicos)
const PUBLIC_PREFIXES = [
  "/api/quotes/public/", // cotizaciones compartidas sin login
  "/api/v1/",            // api v1 endpoints (e.g. salespeople sync with API key)
  "/api/referrals/",     // referrals status updates (authenticated via session or API Key)
];

// ── Sesión deslizante ─────────────────────────────────────────────────────────
// Duración de cada token/cookie — debe coincidir con JWT_EXPIRES_IN y el login
const SESSION_MAX_AGE_S = 60 * 60 * 8; // 8 horas
// Tope absoluto: pasados 7 días desde el login original, no se renueva más
const SESSION_ABSOLUTE_MAX_MS = 7 * 24 * 60 * 60 * 1000;

// ── Límites de rate limiting ──────────────────────────────────────────────────
// Login: máximo 10 intentos por IP cada 15 minutos (anti-fuerza-bruta)
const LOGIN_LIMIT = 10;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;

// API general: 200 peticiones por IP por minuto
const API_LIMIT = 200;
const API_WINDOW_MS = 60 * 1000;

function isPublicRoute(pathname: string, method: string): boolean {
  if (pathname === "/api/leads" && method === "POST") return true;
  if (PUBLIC_ROUTES.has(pathname)) return true;
  return PUBLIC_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

function getAllowedOrigin(origin: string | null): string | null {
  if (!origin) return null;
  if (ALLOWED_ORIGINS.has(origin)) return origin;
  if (/^https:\/\/pompeyo-[a-z0-9]+-wuikols\.vercel\.app$/.test(origin))
    return origin;
  return null;
}

function getClientIp(request: NextRequest): string {
  return (
    request.headers.get("x-forwarded-for")?.split(",")[0].trim() ||
    request.headers.get("x-real-ip") ||
    "unknown"
  );
}

function rateLimitedResponse(resetAfterMs: number, allowedOrigin: string | null): NextResponse {
  const retryAfterSec = Math.ceil(resetAfterMs / 1000);
  const res = new NextResponse(
    JSON.stringify({
      error: "Demasiadas solicitudes. Intenta de nuevo más tarde.",
      retryAfterSeconds: retryAfterSec,
    }),
    {
      status: 429,
      headers: {
        "Content-Type": "application/json",
        "Retry-After": String(retryAfterSec),
      },
    }
  );
  if (allowedOrigin) {
    res.headers.set("Access-Control-Allow-Origin", allowedOrigin);
    res.headers.set("Access-Control-Allow-Credentials", "true");
    res.headers.set("Vary", "Origin");
  }
  return res;
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const origin = request.headers.get("origin");

  // Solo aplica a rutas de API
  if (!pathname.startsWith("/api/")) {
    return NextResponse.next();
  }

  // ── Preflight OPTIONS ───────────────────────────────────────────────────────
  if (request.method === "OPTIONS") {
    const allowedOrigin = getAllowedOrigin(origin);
    if (!origin || !allowedOrigin) {
      return new NextResponse(null, { status: 204 });
    }
    return new NextResponse(null, {
      status: 204,
      headers: {
        "Access-Control-Allow-Origin": allowedOrigin,
        "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type, Authorization",
        "Access-Control-Allow-Credentials": "true",
        "Access-Control-Max-Age": "86400",
        Vary: "Origin",
      },
    });
  }

  // ── Origen externo no permitido → 403 ──────────────────────────────────────
  const allowedOrigin = getAllowedOrigin(origin);
  if (origin && !allowedOrigin) {
    return new NextResponse(
      JSON.stringify({ error: "Origen no permitido" }),
      { status: 403, headers: { "Content-Type": "application/json" } }
    );
  }

  const ip = getClientIp(request);

  // ── Rate limiting: login (estricto) ────────────────────────────────────────
  if (pathname === "/api/auth/login" && request.method === "POST") {
    const result = rateLimit(`login:${ip}`, LOGIN_LIMIT, LOGIN_WINDOW_MS);
    if (!result.allowed) {
      return rateLimitedResponse(result.resetAfterMs, allowedOrigin);
    }
  }

  // ── Rate limiting: API general ─────────────────────────────────────────────
  const apiResult = rateLimit(`api:${ip}`, API_LIMIT, API_WINDOW_MS);
  if (!apiResult.allowed) {
    return rateLimitedResponse(apiResult.resetAfterMs, allowedOrigin);
  }

  // ── Verificación JWT (rutas protegidas) ────────────────────────────────────
  if (!isPublicRoute(pathname, request.method)) {
    const token = request.cookies.get("pompeyo_token")?.value;

    if (!token) {
      return new NextResponse(
        JSON.stringify({ error: "No autorizado. Inicia sesión para continuar." }),
        { status: 401, headers: { "Content-Type": "application/json" } }
      );
    }

    const payload = await verifyToken(token);
    if (!payload) {
      // Token inválido o expirado — limpiar cookie
      const res = new NextResponse(
        JSON.stringify({ error: "Sesión expirada. Vuelve a iniciar sesión." }),
        { status: 401, headers: { "Content-Type": "application/json" } }
      );
      res.cookies.set("pompeyo_token", "", { maxAge: 0, path: "/" });
      return res;
    }

    // Inyectar datos del usuario como headers para que las rutas los lean sin nueva query a BD
    const requestHeaders = new Headers(request.headers);
    requestHeaders.set("x-user-id", payload.id);
    requestHeaders.set("x-user-role", payload.role);
    requestHeaders.set("x-user-email", payload.email);

    const response = NextResponse.next({ request: { headers: requestHeaders } });

    // ── Sesión deslizante: renovar el token si ya consumió media vida ────────
    const nowS = Math.floor(Date.now() / 1000);
    const iat = payload.iat ?? nowS;
    const exp = payload.exp ?? nowS;
    const loginAt = payload.loginAt ?? iat * 1000;
    let sessionExpiresAtMs = exp * 1000;

    const pastHalfLife = exp - nowS < (exp - iat) / 2;
    const withinAbsoluteCap = Date.now() - loginAt < SESSION_ABSOLUTE_MAX_MS;
    if (pastHalfLife && withinAbsoluteCap) {
      const freshToken = await signToken({
        id: payload.id,
        email: payload.email,
        role: payload.role,
        loginAt,
      });
      response.cookies.set("pompeyo_token", freshToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "strict",
        maxAge: SESSION_MAX_AGE_S,
        path: "/",
      });
      sessionExpiresAtMs = Date.now() + SESSION_MAX_AGE_S * 1000;
    }

    // El cliente lee este header para mantener su sesión de localStorage en sincronía
    response.headers.set("x-session-expires-at", String(sessionExpiresAtMs));

    // Cabeceras CORS en respuesta
    if (allowedOrigin) {
      response.headers.set("Access-Control-Allow-Origin", allowedOrigin);
      response.headers.set("Access-Control-Allow-Credentials", "true");
      response.headers.set("Vary", "Origin");
    }

    // Security headers
    response.headers.set("X-Content-Type-Options", "nosniff");
    response.headers.set("X-Frame-Options", "DENY");
    response.headers.set("X-XSS-Protection", "1; mode=block");

    // Rate limit info headers (útil para debug/monitoreo)
    response.headers.set("X-RateLimit-Remaining", String(apiResult.remaining));

    return response;
  }

  // ── Rutas públicas — solo CORS ─────────────────────────────────────────────
  const response = NextResponse.next();
  if (allowedOrigin) {
    response.headers.set("Access-Control-Allow-Origin", allowedOrigin);
    response.headers.set("Access-Control-Allow-Credentials", "true");
    response.headers.set("Vary", "Origin");
  }
  return response;
}

export const config = {
  matcher: "/api/:path*",
};
