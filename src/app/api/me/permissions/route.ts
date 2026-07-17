import { NextResponse } from "next/server";
import { getEffectivePermissions } from "@/lib/permissions";

export async function GET(request: Request) {
  try {
    const userId = request.headers.get("x-user-id");
    if (!userId) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }
    const permissions = await getEffectivePermissions(userId);
    return NextResponse.json(permissions);
  } catch (e: any) {
    console.error("GET /api/me/permissions error:", e);
    return NextResponse.json({}, { status: 500 });
  }
}
