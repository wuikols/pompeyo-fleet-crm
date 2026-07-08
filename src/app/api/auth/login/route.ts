import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createNotification } from "@/lib/notifications";
import bcrypt from "bcryptjs";
import { signToken } from "@/lib/jwt";
import { loginSchema, validationError } from "@/lib/schemas";
import { auditLog } from "@/lib/audit";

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
    const body = await request.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) return validationError(parsed.error);
    const { email, password } = parsed.data;

    const user = await prisma.user.findUnique({
      where: { email },
    });

    const ip = getClientIp(request) ?? undefined;
    const userAgent = request.headers.get("user-agent") || "";

    if (!user) {
      auditLog({ action: "LOGIN_FAIL", entityType: "User", userEmail: email,
        description: "Usuario no encontrado", ip, userAgent, success: false });
      return NextResponse.json(
        { error: "Correo o contraseña incorrectos" },
        { status: 401 }
      );
    }

    // Verificar contraseña con bcrypt (soporta fallback texto plano durante migración)
    const isHashed = user.password.startsWith("$2");
    const passwordValid = isHashed
      ? await bcrypt.compare(password, user.password)
      : user.password === password;

    if (!passwordValid) {
      auditLog({ userId: user.id, userEmail: user.email, userRole: user.role,
        action: "LOGIN_FAIL", entityType: "User", entityId: user.id,
        description: "Contraseña incorrecta", ip, userAgent, success: false });
      return NextResponse.json(
        { error: "Correo o contraseña incorrectos" },
        { status: 401 }
      );
    }

    // Migrar automáticamente contraseña en texto plano a bcrypt
    if (!isHashed) {
      const hashed = await bcrypt.hash(password, 10);
      await prisma.user.update({ where: { id: user.id }, data: { password: hashed } });
    }

    if (user.status !== "Activo") {
      return NextResponse.json(
        { error: "Esta cuenta se encuentra suspendida o inactiva" },
        { status: 403 }
      );
    }

    // ── Audit: login exitoso ───────────────────────────────────────────────────
    auditLog({ userId: user.id, userEmail: user.email, userRole: user.role,
      action: "LOGIN", entityType: "User", entityId: user.id,
      description: "Inicio de sesión exitoso", ip, userAgent });

    // ── Tracking de dispositivo + notificación si es nuevo ──
    try {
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
      const geo = isNewDevice ? await geolocateIp(ip ?? null) : { city: null, region: null, country: null };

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

    // Firmar JWT — loginAt marca el inicio de sesión original (tope absoluto al renovar)
    const loginAt = Date.now();
    const token = await signToken({ id: user.id, email: user.email, role: user.role, loginAt });

    const userData = {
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
    };

    const SESSION_MAX_AGE_S = 60 * 60 * 8; // 8 horas — debe coincidir con JWT_EXPIRES_IN
    const response = NextResponse.json({
      user: userData,
      expiresAt: loginAt + SESSION_MAX_AGE_S * 1000,
    });

    // Cookie HttpOnly — no accesible por JavaScript (mitiga XSS)
    response.cookies.set("pompeyo_token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      maxAge: SESSION_MAX_AGE_S,
      path: "/",
    });

    return response;
  } catch (error: any) {
    console.error("Error en login API:", error);
    return NextResponse.json(
      { error: "Error interno del servidor" },
      { status: 500 }
    );
  }
}
