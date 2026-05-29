import { NextResponse } from "next/server";
import { getEffectivePermissions } from "@/lib/permissions";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get("userId");
    if (!userId) {
      return NextResponse.json({ error: "userId requerido" }, { status: 400 });
    }
    const permissions = await getEffectivePermissions(userId);
    return NextResponse.json(permissions);
  } catch (e: any) {
    console.error("GET /api/me/permissions error:", e);
    return NextResponse.json({}, { status: 500 });
  }
}
