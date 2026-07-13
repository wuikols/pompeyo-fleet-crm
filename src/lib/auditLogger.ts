import { prisma } from "@/lib/prisma";

export async function logAudit({
  userId,
  userEmail,
  userRole,
  action, // "CREATE" | "UPDATE" | "DELETE" | "LOGIN" etc.
  entityType, // "Client" | "Opportunity" | "Quote" etc.
  entityId,
  description,
  oldData,
  newData,
}: {
  userId?: string;
  userEmail?: string;
  userRole?: string;
  action: string;
  entityType: string;
  entityId?: string;
  description?: string;
  oldData?: any;
  newData?: any;
}) {
  try {
    let metadata: any = undefined;

    // Calculate diff if both old and new are provided
    if (oldData && newData) {
      const diff: Record<string, { old: any; new: any }> = {};
      for (const key in newData) {
        if (JSON.stringify(oldData[key]) !== JSON.stringify(newData[key])) {
          diff[key] = {
            old: oldData[key],
            new: newData[key],
          };
        }
      }
      
      if (Object.keys(diff).length > 0) {
        metadata = JSON.stringify({ before: oldData, after: newData, diff });
      } else {
        // If no actual changes, we might choose to skip or just log without metadata
      }
    } else if (newData) {
      metadata = JSON.stringify({ new: newData });
    } else if (oldData) {
      metadata = JSON.stringify({ old: oldData });
    }

    await prisma.auditLog.create({
      data: {
        userId: userId || null,
        userEmail: userEmail || null,
        userRole: userRole || null,
        action,
        entityType,
        entityId: entityId || null,
        description: description || null,
        metadata,
        success: true,
      },
    });
  } catch (error) {
    console.error("Error creating AuditLog:", error);
  }
}
