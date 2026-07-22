import type { NextConfig } from "next";

const PROD_ORIGIN = "https://pompeyo.vercel.app";

// Content-Security-Policy para Next.js:
// - unsafe-inline / unsafe-eval necesarios para el runtime de Next (hydration, chunks dinámicos)
// - connect-src incluye el pooler de Supabase para futuras llamadas directas
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  // react-pdf carga métricas de fuentes como data: URIs y puede generar blob: URLs
  "font-src 'self' data: blob:",
  // react-pdf fetches internamente data: y blob: para procesar imágenes/fuentes
  "connect-src 'self' data: blob: https://*.supabase.co wss://*.supabase.co",
  // react-pdf v4 usa blob: workers internamente para rendering PDF
  "worker-src 'self' blob:",
  "frame-src 'self' blob: data:",
  "frame-ancestors 'none'",
  "object-src 'self' blob: data:",
  "base-uri 'self'",
  "form-action 'self'",
  "upgrade-insecure-requests",
].join("; ");

const securityHeaders = [
  // Fuerza HTTPS por 2 años, incluye subdominios
  { key: "Strict-Transport-Security",  value: "max-age=63072000; includeSubDomains; preload" },
  // Impide que la app sea embebida en iframes (clickjacking)
  { key: "X-Frame-Options",            value: "DENY" },
  // Evita MIME-type sniffing
  { key: "X-Content-Type-Options",     value: "nosniff" },
  // Política de referrer estricta
  { key: "Referrer-Policy",            value: "strict-origin-when-cross-origin" },
  // Deshabilitar APIs sensibles del navegador
  { key: "Permissions-Policy",         value: "camera=(), microphone=(), geolocation=(), payment=()" },
  // Desactivar pre-fetch DNS especulativo
  { key: "X-DNS-Prefetch-Control",     value: "off" },
  // Protección XSS legacy (IE/Edge antiguos)
  { key: "X-XSS-Protection",           value: "1; mode=block" },
  // Content-Security-Policy
  { key: "Content-Security-Policy",    value: CSP },
  // Evita que motores de búsqueda indexen el CRM interno
  { key: "X-Robots-Tag",               value: "noindex, nofollow" },
  // Elimina la cabecera X-Powered-By de Next.js
];

const nextConfig: NextConfig = {
  output: "standalone",
  serverExternalPackages: ["xlsx", "playwright", "playwright-core"],
  allowedDevOrigins: ["*.trycloudflare.com"],
  poweredByHeader: false,
  turbopack: {
    root: __dirname,
  },
  async headers() {
    return [
      {
        // Aplicar a todas las rutas
        source: "/(.*)",
        headers: securityHeaders,
      },
    ];
  },
};

export default nextConfig;
