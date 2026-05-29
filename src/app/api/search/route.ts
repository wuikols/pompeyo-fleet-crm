import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// Normaliza RUT y texto: minúsculas, sin puntos ni guiones ni tildes
function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD").replace(/[̀-ͯ]/g, "")
    .replace(/[.\-\s]/g, "");
}

export async function GET(request: NextRequest) {
  try {
    const q = request.nextUrl.searchParams.get("q")?.trim() ?? "";
    if (!q || q.length < 2) return NextResponse.json([]);

    const qNorm = normalize(q);
    const results: any[] = [];

    // ── Clientes ──────────────────────────────────────────────────────────
    // Buscar también por RUT normalizado (sin puntos ni guiones) via SQL raw
    const rutMatchIds = qNorm.length >= 2
      ? (await prisma.$queryRaw<{ id: string }[]>`
          SELECT id FROM "Client"
          WHERE LOWER(REPLACE(REPLACE(rut, '.', ''), '-', '')) LIKE ${`%${qNorm}%`}
          LIMIT 6
        `).map((r) => r.id)
      : [];

    const clients = await prisma.client.findMany({
      where: {
        OR: [
          { name:      { contains: q,    mode: "insensitive" } },
          { rut:       { contains: q,    mode: "insensitive" } },
          { industry:  { contains: q,    mode: "insensitive" } },
          { region:    { contains: q,    mode: "insensitive" } },
          { address:   { contains: q,    mode: "insensitive" } },
          { portfolio: { contains: q,    mode: "insensitive" } },
          ...(rutMatchIds.length > 0 ? [{ id: { in: rutMatchIds } }] : []),
        ],
      },
      include: {
        creator: { select: { name: true } },
        contacts: { select: { name: true, email: true, phone: true }, take: 1, where: { isPrimary: true } },
      },
      take: 6,
      orderBy: { name: "asc" },
    });

    for (const c of clients) {
      // También filtrar por RUT normalizado (sin puntos/guiones)
      const rutNorm = normalize(c.rut ?? "");
      if (
        normalize(c.name).includes(qNorm) ||
        rutNorm.includes(qNorm) ||
        normalize(c.industry ?? "").includes(qNorm) ||
        normalize(c.region ?? "").includes(qNorm) ||
        normalize(c.portfolio ?? "").includes(qNorm)
      ) {
        results.push({
          type: "client",
          id: c.id,
          title: c.name,
          subtitle: [c.rut, c.industry, c.creator?.name].filter(Boolean).join(" · "),
        });
      }
    }

    // ── Contactos ─────────────────────────────────────────────────────────
    const contacts = await prisma.contact.findMany({
      where: {
        OR: [
          { name:  { contains: q, mode: "insensitive" } },
          { email: { contains: q, mode: "insensitive" } },
          { phone: { contains: q, mode: "insensitive" } },
          { role:  { contains: q, mode: "insensitive" } },
        ],
      },
      include: { client: { select: { id: true, name: true } } },
      take: 4,
    });

    for (const ct of contacts) {
      if (
        normalize(ct.name).includes(qNorm) ||
        normalize(ct.email ?? "").includes(qNorm) ||
        normalize(ct.phone ?? "").replace(/[.\-\s+]/g, "").includes(qNorm.replace(/[.\-\s+]/g, "")) ||
        normalize(ct.role ?? "").includes(qNorm)
      ) {
        results.push({
          type: "contact",
          id: ct.id,
          clientId: ct.client?.id,
          title: ct.name,
          subtitle: [ct.role, ct.email, ct.phone, ct.client?.name].filter(Boolean).join(" · "),
        });
      }
    }

    // ── Oportunidades / Negocios ───────────────────────────────────────────
    const opps = await prisma.opportunity.findMany({
      where: {
        OR: [
          { companyName: { contains: q, mode: "insensitive" } },
          { description: { contains: q, mode: "insensitive" } },
          { contact:     { contains: q, mode: "insensitive" } },
          { client: { name: { contains: q, mode: "insensitive" } } },
        ],
      },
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
      where: {
        OR: [
          { name:   { contains: q, mode: "insensitive" } },
          { client: { name: { contains: q, mode: "insensitive" } } },
          { quotes: { some: { folio: { contains: q, mode: "insensitive" } } } },
        ],
      },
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

    return NextResponse.json(results.slice(0, 12));
  } catch (err) {
    console.error("search error:", err);
    return NextResponse.json([]);
  }
}
