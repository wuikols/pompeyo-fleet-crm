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
  teamOnly: boolean;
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
      teamOnly:   override?.teamOnly   ?? role?.teamOnly   ?? false,
    };
  }

  return result;
}

// Single permission check — returns allowed + ownOnly
export async function checkPermission(
  userId: string,
  moduleKey: string,
  action: Action
): Promise<{ allowed: boolean; ownOnly: boolean; teamOnly: boolean }> {
  const perms = await getEffectivePermissions(userId);
  const mod = perms[moduleKey];
  if (!mod) return { allowed: false, ownOnly: true, teamOnly: false };

  const actionMap: Record<Action, boolean> = {
    view:    mod.canView,
    create:  mod.canCreate,
    edit:    mod.canEdit,
    delete:  mod.canDelete,
    export:  mod.canExport,
    approve: mod.canApprove,
  };

  return { allowed: actionMap[action] ?? false, ownOnly: mod.ownOnly, teamOnly: mod.teamOnly };
}

// Devuelve un arreglo de IDs de usuarios a los que el userId actual tiene acceso
// Si no hay restricciones (ownOnly y teamOnly son false), retorna null indicando acceso global.
export async function getAccessibleUserIds(userId: string, ownOnly: boolean, teamOnly: boolean): Promise<string[] | null> {
  if (!ownOnly && !teamOnly) return null; // Acceso total

  const accessible = new Set<string>();
  accessible.add(userId);

  // Usuarios donde soy su jefe (solo si tengo permiso de equipo)
  if (teamOnly) {
    const team = await prisma.user.findMany({
      where: { managerId: userId },
      select: { id: true },
    });
    team.forEach((u) => accessible.add(u.id));
  }

  // Usuarios donde soy su reemplazo
  const replacements = await prisma.user.findMany({
    where: { replacementId: userId },
    select: { id: true },
  });

  for (const r of replacements) {
    accessible.add(r.id);
    // Y también accedo al equipo de mi reemplazo, si tengo permiso de equipo
    if (teamOnly) {
      const rTeam = await prisma.user.findMany({
        where: { managerId: r.id },
        select: { id: true },
      });
      rTeam.forEach((u) => accessible.add(u.id));
    }
  }

  return Array.from(accessible);
}
