import { prisma } from "@/lib/prisma";

export type Action = "view" | "create" | "edit" | "delete" | "export" | "approve";

export interface ModulePermission {
  canView: boolean;
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canExport: boolean;
  canApprove: boolean;
  ownOnly: boolean;
}

export type PermissionsMap = Record<string, ModulePermission>;

export const FORBIDDEN_RESPONSE = {
  error: "No dispones de suficientes permisos para esto",
};

// Resolves the Role record ID for a given user
async function resolveRoleId(userId: string): Promise<string | null> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { role: true, customRoleId: true },
  });
  if (!user) return null;
  if (user.customRoleId) return user.customRoleId;
  const role = await prisma.role.findUnique({ where: { name: user.role } });
  return role?.id ?? null;
}

// Returns the full effective permissions map for a user
export async function getEffectivePermissions(userId: string): Promise<PermissionsMap> {
  const [roleId, modules, userOverrides] = await Promise.all([
    resolveRoleId(userId),
    prisma.appModule.findMany({ where: { isActive: true }, orderBy: { order: "asc" } }),
    prisma.userPermission.findMany({ where: { userId }, include: { module: true } }),
  ]);

  const rolePerms = roleId
    ? await prisma.rolePermission.findMany({
        where: { roleId },
        include: { module: true },
      })
    : [];

  const roleMap = new Map(rolePerms.map((rp) => [rp.module.key, rp]));
  const overrideMap = new Map(userOverrides.map((up) => [up.module.key, up]));

  const result: PermissionsMap = {};

  for (const mod of modules) {
    const role = roleMap.get(mod.key);
    const override = overrideMap.get(mod.key);

    result[mod.key] = {
      canView:    override?.canView    ?? role?.canView    ?? false,
      canCreate:  override?.canCreate  ?? role?.canCreate  ?? false,
      canEdit:    override?.canEdit    ?? role?.canEdit    ?? false,
      canDelete:  override?.canDelete  ?? role?.canDelete  ?? false,
      canExport:  override?.canExport  ?? role?.canExport  ?? false,
      canApprove: override?.canApprove ?? role?.canApprove ?? false,
      ownOnly:    override?.ownOnly    ?? role?.ownOnly    ?? true,
    };
  }

  return result;
}

// Single permission check — returns allowed + ownOnly
export async function checkPermission(
  userId: string,
  moduleKey: string,
  action: Action
): Promise<{ allowed: boolean; ownOnly: boolean }> {
  const perms = await getEffectivePermissions(userId);
  const mod = perms[moduleKey];
  if (!mod) return { allowed: false, ownOnly: true };

  const actionMap: Record<Action, boolean> = {
    view:    mod.canView,
    create:  mod.canCreate,
    edit:    mod.canEdit,
    delete:  mod.canDelete,
    export:  mod.canExport,
    approve: mod.canApprove,
  };

  return { allowed: actionMap[action] ?? false, ownOnly: mod.ownOnly };
}
