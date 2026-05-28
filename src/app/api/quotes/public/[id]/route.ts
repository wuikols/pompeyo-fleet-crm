import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// Public endpoint — returns quote data for public view (no auth required)
// Only exposes data needed to render the printable quote
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const project = await prisma.quoteProject.findUnique({
      where: { id },
      include: {
        client: {
          select: {
            id: true,
            name: true,
            rut: true,
            region: true,
            comuna: true,
            industry: true,
            contacts: true,
            creator: {
              select: { id: true, name: true, email: true, phone: true, position: true, branchAddress: true },
            },
          },
        },
        quotes: {
          orderBy: { kind: "asc" },
        },
      },
    });

    if (!project) {
      return NextResponse.json({ error: "Cotización no encontrada." }, { status: 404 });
    }

    return NextResponse.json(project);
  } catch (e) {
    console.error("Error public quote:", e);
    return NextResponse.json({ error: "Error interno." }, { status: 500 });
  }
}
