import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(request: NextRequest) {
  try {
    const { requirePermission } = await import("@/lib/server-auth");
    const authResult = await requirePermission(request, "clientes", "view"); 
    if ("error" in authResult) return authResult.error;
    const authUser = authResult.user;
    const { ownOnly, teamOnly } = authResult.permissions;

    const { getAccessibleUserIds } = await import("@/lib/permissions");
    const accessibleIds = await getAccessibleUserIds(authUser.id, ownOnly, teamOnly);

    const { searchParams } = new URL(request.url);
    const sellerId = searchParams.get("sellerId");

    let clientWhere: any = {};
    if (sellerId) {
       clientWhere = { ownerId: sellerId };
       if (accessibleIds !== null && !accessibleIds.includes(sellerId)) {
          return NextResponse.json([]);
       }
    } else if (accessibleIds !== null) {
       clientWhere = {
         OR: [
           { ownerId: { in: accessibleIds } },
           { creatorId: { in: accessibleIds } }
         ]
       };
    }

    // Fetch active cadences
    const cadences = await prisma.clientCadence.findMany({
      where: {
        status: "ACTIVE",
        client: clientWhere
      },
      include: {
        client: {
          select: { id: true, name: true, ownerId: true }
        },
        touches: {
          orderBy: { touchNumber: "asc" }
        }
      }
    });

    return NextResponse.json(cadences);
  } catch (error) {
    console.error("Error fetching cadences:", error);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}
