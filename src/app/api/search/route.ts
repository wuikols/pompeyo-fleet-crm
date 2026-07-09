import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

/** Elimina tildes, puntos, guiones, espacios y convierte a minúsculas. */
function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[.\-\s]/g, "");
}

/** Condición OR por campo para una sola palabra. */
function clientWordOR(w: string) {
  return {
    OR: [
      { name:      { contains: w, mode: "insensitive" as const } },
      { rut:       { contains: w, mode: "insensitive" as const } },
      { industry:  { contains: w, mode: "insensitive" as const } },
      { region:    { contains: w, mode: "insensitive" as const } },
      { address:   { contains: w, mode: "insensitive" as const } },
      { portfolio: { contains: w, mode: "insensitive" as const } },
    ],
  };
}

function contactWordOR(w: string) {
  return {
    OR: [
      { name:  { contains: w, mode: "insensitive" as const } },
      { email: { contains: w, mode: "insensitive" as const } },
      { phone: { contains: w, mode: "insensitive" as const } },
      { role:  { contains: w, mode: "insensitive" as const } },
      { client: { name: { contains: w, mode: "insensitive" as const } } },
      { client: { rut:  { contains: w, mode: "insensitive" as const } } },
    ],
  };
}

function legalRepWordOR(w: string) {
  return {
    OR: [
      { name: { contains: w, mode: "insensitive" as const } },
      { rut:  { contains: w, mode: "insensitive" as const } },
      { client: { name: { contains: w, mode: "insensitive" as const } } },
      { client: { rut:  { contains: w, mode: "insensitive" as const } } },
    ],
  };
}

function oppWordOR(w: string) {
  return {
    OR: [
      { companyName: { contains: w, mode: "insensitive" as const } },
      { description: { contains: w, mode: "insensitive" as const } },
      { contact:     { contains: w, mode: "insensitive" as const } },
      { client: { name: { contains: w, mode: "insensitive" as const } } },
    ],
  };
}

function quoteWordOR(w: string) {
  return {
    OR: [
      { name:   { contains: w, mode: "insensitive" as const } },
      { client: { name: { contains: w, mode: "insensitive" as const } } },
      { quotes: { some: { folio: { contains: w, mode: "insensitive" as const } } } },
    ],
  };
}

export async function GET(request: NextRequest) {
  try {
    const q = request.nextUrl.searchParams.get("q")?.trim() ?? "";
    if (!q || q.length < 2) return NextResponse.json([]);

    const qNorm = normalize(q);
    // Cada palabra del query debe aparecer en algún campo (AND entre palabras, OR entre campos)
    const words = q.trim().split(/\s+/).filter((w) => w.length >= 1);
    const results: any[] = [];

    // ── Clientes ──────────────────────────────────────────────────────────
    // RUT normalizado via raw SQL: maneja 77.654.440-K == 77654440k == 77654440-K etc.
    const rutMatchIds =
      qNorm.length >= 2
        ? (
            await prisma.$queryRaw<{ id: string }[]>`
              SELECT id FROM "Client"
              WHERE LOWER(REPLACE(REPLACE(rut, '.', ''), '-', '')) LIKE ${`%${qNorm}%`}
              LIMIT 8
            `
          ).map((r) => r.id)
        : [];

    const clients = await prisma.client.findMany({
      where: {
        OR: [
          // Todas las palabras deben coincidir en algún campo (soporta "emb hd" → EMBRAGUES HD LTDA)
          { AND: words.map(clientWordOR) },
          // O el RUT normalizado coincide (con/sin puntos/guiones)
          ...(rutMatchIds.length > 0 ? [{ id: { in: rutMatchIds } }] : []),
        ],
      },
      include: { creator: { select: { name: true } } },
      take: 8,
      orderBy: { name: "asc" },
    });

    for (const c of clients) {
      results.push({
        type: "client",
        id: c.id,
        title: c.name,
        subtitle: [c.rut, c.industry, c.creator?.name].filter(Boolean).join(" · "),
      });
    }

    // ── Contactos ─────────────────────────────────────────────────────────
    const contacts = await prisma.contact.findMany({
      where: { AND: words.map(contactWordOR) },
      include: { client: { select: { id: true, name: true } } },
      take: 5,
    });

    for (const ct of contacts) {
      results.push({
        type: "contact",
        id: ct.id,
        clientId: ct.client?.id,
        title: ct.name,
        subtitle: [ct.role, ct.email, ct.phone, ct.client?.name].filter(Boolean).join(" · "),
      });
    }

    // ── Representantes Legales ─────────────────────────────────────────────
    const legalReps = await prisma.legalRepresentative.findMany({
      where: { AND: words.map(legalRepWordOR) },
      include: { client: { select: { id: true, name: true } } },
      take: 5,
    });

    for (const lr of legalReps) {
      results.push({
        type: "contact",
        id: lr.id,
        clientId: lr.client?.id,
        title: lr.name,
        subtitle: ["Representante Legal", lr.rut, lr.client?.name].filter(Boolean).join(" · "),
      });
    }

    // ── Oportunidades / Negocios ───────────────────────────────────────────
    const opps = await prisma.opportunity.findMany({
      where: { AND: words.map(oppWordOR) },
      include: { client: { select: { name: true } } },
      take: 4,
      orderBy: { updatedAt: "desc" },
    });

    for (const o of opps) {
      results.push({
        type: "opportunity",
        id: o.id,
        title: o.client?.name ?? o.companyName ?? "Sin empresa",
        subtitle: [o.description, o.stage].filter(Boolean).join(" · "),
      });
    }

    // ── Cotizaciones (QuoteProject) ───────────────────────────────────────
    const quotes = await prisma.quoteProject.findMany({
      where: { AND: words.map(quoteWordOR) },
      include: {
        client: { select: { name: true } },
        quotes: { select: { folio: true }, take: 1, orderBy: { createdAt: "desc" } },
      },
      take: 4,
      orderBy: { updatedAt: "desc" },
    });

    for (const qp of quotes) {
      const folio = qp.quotes?.[0]?.folio ?? "COT";
      results.push({
        type: "quote",
        id: qp.id,
        title: `${folio} — ${qp.client?.name ?? qp.name}`,
        subtitle: [qp.name, qp.stage].filter(Boolean).join(" · "),
      });
    }

    return NextResponse.json(results.slice(0, 14));
  } catch (err) {
    console.error("search error:", err);
    return NextResponse.json([]);
  }
}
