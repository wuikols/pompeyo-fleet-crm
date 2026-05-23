import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const clientId = searchParams.get("clientId");
    if (!clientId) {
      return NextResponse.json({ error: "clientId requerido" }, { status: 400 });
    }
    const items = await prisma.scheduleItem.findMany({
      where: { clientId },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    });
    return NextResponse.json(items);
  } catch (error: any) {
    console.error("Error GET schedule:", error);
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { clientId, type, date, time, description, location, createdBy } = body;
    if (!clientId || !type || !date) {
      return NextResponse.json({ error: "clientId, type y date son requeridos" }, { status: 400 });
    }
    const item = await prisma.scheduleItem.create({
      data: {
        clientId,
        type: String(type),
        date: String(date),
        time: time ? String(time) : null,
        description: String(description || ""),
        location: location ? String(location) : null,
        createdBy: createdBy ? String(createdBy) : null,
      },
    });
    return NextResponse.json(item, { status: 201 });
  } catch (error: any) {
    console.error("Error POST schedule:", error);
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}
