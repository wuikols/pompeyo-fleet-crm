import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const config = await prisma.aiChatConfig.findFirst();
    return NextResponse.json(config ?? { systemPrompt: "", techSheets: "", extraContext: "", autoReply: true });
  } catch (e) {
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { systemPrompt, techSheets, extraContext, autoReply } = await req.json();
    const existing = await prisma.aiChatConfig.findFirst();
    const config = existing
      ? await prisma.aiChatConfig.update({ where: { id: existing.id }, data: { systemPrompt, techSheets, extraContext, autoReply } })
      : await prisma.aiChatConfig.create({ data: { systemPrompt, techSheets: techSheets ?? "", extraContext: extraContext ?? "", autoReply: autoReply ?? true } });
    return NextResponse.json(config);
  } catch (e) {
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}
