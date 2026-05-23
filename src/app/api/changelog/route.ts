import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const clientId = searchParams.get("clientId");
    if (!clientId) {
      return NextResponse.json({ error: "clientId requerido" }, { status: 400 });
    }
    const logs = await prisma.changeLog.findMany({
      where: { clientId },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json(logs);
  } catch (error: any) {
    console.error("Error GET changelog:", error);
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { clientId, action, userName } = body;
    if (!clientId || !action) {
      return NextResponse.json({ error: "clientId y action son requeridos" }, { status: 400 });
    }
    const log = await prisma.changeLog.create({
      data: {
        clientId,
        action: String(action),
        userName: String(userName || "Usuario"),
      },
    });
    return NextResponse.json(log, { status: 201 });
  } catch (error: any) {
    console.error("Error POST changelog:", error);
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}
