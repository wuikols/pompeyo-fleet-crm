import { NextResponse } from "next/server";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const simulations = await prisma.creditSimulation.findMany({
      where: {
        quoteVehicle: {
          quote: {
            project: {
              clientId: id,
            },
          },
        },
      },
      include: {
        quoteVehicle: {
          include: {
            quote: {
              include: {
                project: true,
              },
            },
          },
        },
      },
      orderBy: {
        updatedAt: "desc",
      },
    });
    return NextResponse.json(simulations);
  } catch (error) {
    console.error("Error fetching F&I data:", error);
    return NextResponse.json({ error: "Failed to fetch F&I data" }, { status: 500 });
  }
}
