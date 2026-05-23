import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json().catch(() => ({}));
    const updated = await prisma.notification.update({
      where: { id },
      data: { read: body.read ?? true },
    });
    return NextResponse.json(updated);
  } catch (e: any) {
    console.error("Error PATCH notification:", e);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    await prisma.notification.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (e: any) {
    console.error("Error DELETE notification:", e);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}
