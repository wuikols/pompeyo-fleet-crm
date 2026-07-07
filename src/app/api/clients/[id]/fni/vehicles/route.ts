import { NextResponse } from "next/server";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    
    // Fetch all vehicles that belong to the client's quote projects
    const vehicles = await prisma.quoteVehicle.findMany({
      where: {
        quote: {
          project: {
            clientId: id,
          }
        }
      },
      include: {
        quote: {
          include: {
            project: true,
          }
        }
      },
      orderBy: {
        createdAt: "desc"
      }
    });

    return NextResponse.json(vehicles);
  } catch (error) {
    console.error("Error fetching vehicles for F&I:", error);
    return NextResponse.json({ error: "Failed to fetch vehicles" }, { status: 500 });
  }
}
