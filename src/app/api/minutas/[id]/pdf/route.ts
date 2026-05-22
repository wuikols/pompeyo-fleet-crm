import { NextResponse } from "next/server";
import { chromium } from "playwright";
import fs from "node:fs/promises";
import path from "node:path";
import { prisma } from "@/lib/prisma";
import { buildMinutaHtmlDocument, type MinutaForRender } from "@/lib/minutaHtml";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function safeJsonArray<T = unknown>(raw: unknown): T[] {
  if (Array.isArray(raw)) return raw as T[];
  if (typeof raw !== "string" || raw.length === 0) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const minuta = await prisma.minuta.findUnique({
    where: { id },
    include: { client: { select: { name: true } } },
  });
  if (!minuta) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const minutaForRender: MinutaForRender = {
    folio: minuta.folio,
    fecha: minuta.fecha,
    horaInicio: minuta.horaInicio,
    horaFin: minuta.horaFin,
    modalidad: minuta.modalidad,
    motivo: minuta.motivo,
    resumen: minuta.resumen,
    proximosPasos: minuta.proximosPasos,
    participantesPompeyo: safeJsonArray<string>(minuta.participantesPompeyo),
    participantesCliente: safeJsonArray<string>(minuta.participantesCliente),
    vehiculosDiscutidos: safeJsonArray(minuta.vehiculosDiscutidos),
    acuerdos: safeJsonArray(minuta.acuerdos),
  };

  const logoPath = path.join(process.cwd(), "public", "flotas-logo-1.png");
  let logoSrc = "";
  try {
    const logoBuf = await fs.readFile(logoPath);
    logoSrc = `data:image/png;base64,${logoBuf.toString("base64")}`;
  } catch {
    logoSrc = "";
  }

  const html = buildMinutaHtmlDocument({
    minuta: minutaForRender,
    clientName: minuta.client?.name || "Cliente",
    logoSrc,
  });

  const browser = await chromium.launch({ args: ["--no-sandbox"] });
  try {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: "networkidle" });
    const pdfBuffer = await page.pdf({
      format: "A4",
      printBackground: true,
      margin: { top: "12mm", right: "12mm", bottom: "12mm", left: "12mm" },
    });
    return new NextResponse(new Uint8Array(pdfBuffer), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="Minuta-${minuta.folio || "Nueva"}.pdf"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error: unknown) {
    console.error("Error generating minuta PDF:", error);
    const msg = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: "PDF generation failed", detail: msg }, { status: 500 });
  } finally {
    await browser.close();
  }
}
