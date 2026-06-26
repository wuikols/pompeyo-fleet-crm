import { NextRequest, NextResponse } from "next/server";
import { auditLog, getRequestMeta } from "@/lib/audit";
import { getAuthUser } from "@/lib/server-auth";

export async function POST(request: NextRequest) {
  const user = getAuthUser(request);
  const { ip, userAgent } = getRequestMeta(request);

  auditLog({
    userId: user?.id,
    userEmail: user?.email,
    userRole: user?.role,
    action: "LOGOUT",
    entityType: "User",
    entityId: user?.id,
    description: "Cierre de sesión",
    ip,
    userAgent,
  });

  const response = NextResponse.json({ success: true });
  response.cookies.set("pompeyo_token", "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    maxAge: 0,
    path: "/",
  });

  return response;
}
