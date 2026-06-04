import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get("userId");
    const onlyUnread = searchParams.get("unread") === "true";
    const limit = Math.min(parseInt(searchParams.get("limit") || "50", 10) || 50, 200);
    if (!userId) {
      return NextResponse.json({ error: "userId requerido" }, { status: 400 });
    }
    const items = await prisma.notification.findMany({
      where: {
        userId,
        createdAt: { lte: new Date() },
        ...(onlyUnread ? { read: false } : {}),
      },
      orderBy: { createdAt: "desc" },
      take: limit,
    });
    const unreadCount = await prisma.notification.count({
      where: {
        userId,
        read: false,
        createdAt: { lte: new Date() },
      },
    });
    return NextResponse.json({ items, unreadCount });
  } catch (e: any) {
    console.error("Error GET notifications:", e);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}

// Marcar todas como leídas (body: { userId })
export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const { userId } = body;
    if (!userId) return NextResponse.json({ error: "userId requerido" }, { status: 400 });
    await prisma.notification.updateMany({
      where: {
        userId,
        read: false,
        createdAt: { lte: new Date() },
      },
      data: { read: true },
    });
    return NextResponse.json({ success: true });
  } catch (e: any) {
    console.error("Error PATCH notifications:", e);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}
