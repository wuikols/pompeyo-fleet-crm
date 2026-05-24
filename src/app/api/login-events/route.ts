import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get("userId");
    const limit = Math.min(parseInt(searchParams.get("limit") || "20", 10) || 20, 100);
    if (!userId) {
      return NextResponse.json({ error: "userId requerido" }, { status: 400 });
    }
    const items = await prisma.loginEvent.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: limit,
    });
    return NextResponse.json(items);
  } catch (e: any) {
    console.error("Error GET login events:", e);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}
