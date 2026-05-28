import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createNotification } from "@/lib/notifications";

/**
 * Mejor esfuerzo para detectar la IP del cliente (cabeceras de Vercel/proxies).
 */
function getClientIp(request: Request): string | null {
  const xff = request.headers.get("x-forwarded-for");
  if (xff) return xff.split(",")[0].trim();
  return request.headers.get("x-real-ip");
}

/**
 * Geo-locata una IP usando ipapi.co (gratis, sin API key, rate-limit razonable).
 * Devuelve { city, region, country }. Si falla, devuelve nulls.
 */
async function geolocateIp(ip: string | null): Promise<{ city: string | null; region: string | null; country: string | null }> {
  if (!ip || ip === "::1" || ip.startsWith("127.") || ip.startsWith("192.168.") || ip.startsWith("10.")) {
    return { city: null, region: null, country: null };
  }
  try {
    const res = await fetch(`https://ipapi.co/${ip}/json/`, { signal: AbortSignal.timeout(2500) });
    if (!res.ok) return { city: null, region: null, country: null };
    const data: any = await res.json();
    return {
      city: data.city || null,
      region: data.region || null,
      country: data.country_name || null,
    };
  } catch {
    return { city: null, region: null, country: null };
  }
}

export async function POST(request: Request) {
  try {
    const { email, password } = await request.json();

    if (!email || !password) {
      return NextResponse.json(
        { error: "Correo y contraseña son requeridos" },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase() },
    });

    if (!user) {
      return NextResponse.json(
        { error: "Correo o contraseña incorrectos" },
        { status: 401 }
      );
    }

    // Validación de contraseña en texto plano para entorno local
    if (user.password !== password) {
      return NextResponse.json(
        { error: "Correo o contraseña incorrectos" },
        { status: 401 }
      );
    }

    if (user.status !== "Activo") {
      return NextResponse.json(
        { error: "Esta cuenta se encuentra suspendida o inactiva" },
        { status: 403 }
      );
    }

    // ── Tracking de dispositivo + notificación si es nuevo ──
    try {
      const userAgent = request.headers.get("user-agent") || "";
      const ip = getClientIp(request);

      // ¿Dispositivo "conocido"? Buscar el mismo UA+IP en los últimos 90 días
      const ninetyAgo = new Date(); ninetyAgo.setDate(ninetyAgo.getDate() - 90);
      const known = await prisma.loginEvent.findFirst({
        where: {
          userId: user.id,
          userAgent,
          ip,
          createdAt: { gte: ninetyAgo },
        },
      });
      const isNewDevice = !known;

      // Geo (no bloqueante; tolerante a fallos)
      const geo = isNewDevice ? await geolocateIp(ip) : { city: null, region: null, country: null };

      await prisma.loginEvent.create({
        data: {
          userId: user.id,
          userAgent,
          ip,
          city: geo.city,
          region: geo.region,
          country: geo.country,
          isNewDevice,
        },
      });

      if (isNewDevice) {
        const loc = [geo.city, geo.region, geo.country].filter(Boolean).join(", ") || "ubicación desconocida";
        // Parseo super simple del UA para mostrar tipo de dispositivo
        const isMobile = /Mobi|Android|iPhone|iPad/i.test(userAgent);
        const browser =
          /Edg\//.test(userAgent) ? "Edge" :
          /Chrome\//.test(userAgent) ? "Chrome" :
          /Firefox\//.test(userAgent) ? "Firefox" :
          /Safari\//.test(userAgent) ? "Safari" :
          "Navegador";
        const deviceLabel = `${isMobile ? "Móvil" : "Escritorio"} · ${browser}`;
        await createNotification({
          userId: user.id,
          type: "login_nuevo",
          title: "Nuevo inicio de sesión",
          description: `Dispositivo: ${deviceLabel} · IP: ${ip || "—"} · ${loc}`,
          link: "/configuracion?tab=seguridad",
          entityType: "loginEvent",
          entityId: null,
        });
      }
    } catch (e) {
      console.error("Error registrando login event:", e);
    }

    return NextResponse.json({
      user: {
        id: user.id,
        rut: user.rut || "",
        name: user.name,
        email: user.email,
        role: user.role,
        position: user.position || "",
        branch: user.branch || "",
        costCenter: user.costCenter || "",
        phone: user.phone || "",
        canReassignPortfolios: user.canReassignPortfolios,
        canApproveDeletions: user.canApproveDeletions,
        canExportData: user.canExportData,
        canManageUsers: user.canManageUsers,
        photoUrl:      user.photoUrl      || null,
        branchAddress: user.branchAddress || null,
      },
    });
  } catch (error: any) {
    console.error("Error en login API:", error);
    return NextResponse.json(
      { error: "Error interno del servidor" },
      { status: 500 }
    );
  }
}
