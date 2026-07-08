"use client";

import { useEffect } from "react";
import { touchSession } from "@/lib/auth";

const SESSION_KEY = "pompeyo_session";

/**
 * Interceptor global de sesión expirada.
 *
 * Envuelve window.fetch una sola vez para que TODAS las llamadas a /api/*
 * (hay ~185 repartidas por la app) queden cubiertas sin modificar cada una:
 *
 * - Si el servidor responde 401 (JWT vencido o cookie ausente), limpia la
 *   sesión de localStorage y redirige a /login?expired=1 con mensaje claro,
 *   en lugar de dejar que cada componente renderice pantallas vacías.
 * - Si la respuesta trae x-session-expires-at (sesión deslizante del
 *   middleware), extiende la expiración local para mantener ambos relojes
 *   en sincronía.
 */
export function SessionGuard() {
  useEffect(() => {
    const originalFetch = window.fetch;

    window.fetch = async (input, init) => {
      const response = await originalFetch(input, init);

      try {
        const rawUrl =
          typeof input === "string"
            ? input
            : input instanceof Request
              ? input.url
              : input.href;
        const url = new URL(rawUrl, window.location.origin);

        const isOwnApi =
          url.origin === window.location.origin && url.pathname.startsWith("/api/");
        // El 401 de login = credenciales incorrectas, no sesión expirada
        const isAuthRoute = url.pathname.startsWith("/api/auth/");
        // Páginas públicas (cotizaciones compartidas) no tienen sesión que expirar
        const isPublicPage =
          window.location.pathname.startsWith("/login") ||
          window.location.pathname.startsWith("/q/");

        if (isOwnApi && !isAuthRoute) {
          if (response.status === 401) {
            localStorage.removeItem(SESSION_KEY);
            if (!isPublicPage) {
              window.location.replace("/login?expired=1");
            }
          } else {
            const expiresAt = response.headers.get("x-session-expires-at");
            if (expiresAt) touchSession(Number(expiresAt));
          }
        }
      } catch {
        // Nunca romper el fetch original por un fallo del interceptor
      }

      return response;
    };

    return () => {
      window.fetch = originalFetch;
    };
  }, []);

  return null;
}
