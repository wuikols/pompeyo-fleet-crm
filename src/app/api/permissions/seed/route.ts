import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

const SYSTEM_MODULES = [
  { key: "clientes",       label: "Clientes Corporativos",  icon: "Building2",      order: 1,  description: "Gestión de empresas y cuentas corporativas" },
  { key: "negocios",       label: "Negocios / Pipeline",     icon: "KanbanSquare",   order: 2,  description: "Oportunidades comerciales y embudo de ventas" },
  { key: "cotizaciones",   label: "Cotizaciones",            icon: "FileText",       order: 3,  description: "Proyectos de cotización preliminar y final" },
  { key: "agenda",         label: "Agenda y Tareas",         icon: "Calendar",       order: 4,  description: "Gestión de tareas y reuniones" },
  { key: "carteras",       label: "Carteras",                icon: "FolderKanban",   order: 5,  description: "Portafolios y asignación de clientes" },
  { key: "contactos",      label: "Contactos",               icon: "Users",          order: 6,  description: "Directorio de contactos de clientes" },
  { key: "inventario",     label: "Inventario / Stock",      icon: "CarFront",       order: 7,  description: "Catálogo y stock de vehículos" },
  { key: "postventa",      label: "Postventa",               icon: "Wrench",         order: 8,  description: "Seguimiento y gestión post-venta" },
  { key: "reportes",       label: "Reportes",                icon: "BarChart3",      order: 9,  description: "Dashboards e informes de gestión" },
  { key: "documentos",     label: "Archivos / Documentos",   icon: "FolderOpen",     order: 10, description: "Expedientes y documentos adjuntos" },
  { key: "minutas",        label: "Minutas",                 icon: "ClipboardList",  order: 11, description: "Actas de reunión y minutas comerciales" },
  { key: "configuracion",  label: "Configuración",           icon: "Settings",       order: 12, description: "Ajustes del sistema" },
  { key: "usuarios",       label: "Usuarios",                icon: "UserCheck",      order: 13, description: "Gestión de colaboradores y accesos" },
  { key: "leads",          label: "Leads",                   icon: "Inbox",          order: 14, description: "Gestión de leads y referidos" },
  { key: "config_integraciones", label: "Cfg: Integraciones", icon: "Database", order: 15, description: "Configuración de integraciones" },
  { key: "config_catalogos", label: "Cfg: Catálogos", icon: "Sliders", order: 16, description: "Gestión de catálogos del sistema" },
  { key: "config_usuarios", label: "Cfg: Usuarios", icon: "Users", order: 17, description: "Gestión de usuarios" },
  { key: "config_carteras", label: "Cfg: Canales de ingreso", icon: "FolderKanban", order: 18, description: "Configuración de canales y asignaciones" },
  { key: "config_precios", label: "Cfg: Precios de Lista", icon: "Tag", order: 19, description: "Gestión de precios" },
  { key: "config_homologacion", label: "Cfg: Rendim. y Emisiones", icon: "Leaf", order: 20, description: "Configuración de homologación" },
  { key: "config_solicitudes", label: "Cfg: Solicitudes", icon: "ShieldAlert", order: 21, description: "Aprobación de solicitudes pendientes" },
  { key: "config_ia", label: "Cfg: Asistente IA", icon: "Bot", order: 22, description: "Configuración del asistente IA" },
  { key: "config_permisos", label: "Cfg: Permisos", icon: "ShieldPlus", order: 23, description: "Gestión de roles y permisos" },
  { key: "config_soporte", label: "Cfg: Tickets de Soporte", icon: "Bell", order: 24, description: "Gestión de tickets" },
  { key: "config_metas", label: "Cfg: Metas Mensuales", icon: "Target", order: 25, description: "Configuración de metas comerciales" },
];
const SYSTEM_ROLES = [
  { name: "Administrador", label: "Administrador", isSystem: true, color: "#004de6" },
  { name: "Jefatura",      label: "Jefatura",      isSystem: true, color: "#f59e0b" },
  { name: "Vendedor",      label: "Vendedor",       isSystem: true, color: "#10b981" },
];

type PermRow = {
  canView: boolean; canCreate: boolean; canEdit: boolean;
  canDelete: boolean; canExport: boolean; canApprove: boolean; ownOnly: boolean; teamOnly: boolean;
};

type RolePerms = Record<string, PermRow>;

const all: PermRow = { canView: true, canCreate: true, canEdit: true, canDelete: true, canExport: true, canApprove: true, ownOnly: false, teamOnly: false };
const none: PermRow = { canView: false, canCreate: false, canEdit: false, canDelete: false, canExport: false, canApprove: false, ownOnly: false, teamOnly: false };

const DEFAULT_PERMS: Record<string, RolePerms> = {
  Administrador: Object.fromEntries([
    ...SYSTEM_MODULES
  ].map(m => [m.key, all])),

  Jefatura: {
    clientes:      { canView: true,  canCreate: true,  canEdit: true,  canDelete: false, canExport: true,  canApprove: false, ownOnly: false, teamOnly: false },
    negocios:      { canView: true,  canCreate: true,  canEdit: true,  canDelete: false, canExport: true,  canApprove: true,  ownOnly: false, teamOnly: false },
    cotizaciones:  { canView: true,  canCreate: true,  canEdit: true,  canDelete: false, canExport: true,  canApprove: true,  ownOnly: false, teamOnly: false },
    agenda:        { canView: true,  canCreate: true,  canEdit: true,  canDelete: true,  canExport: false, canApprove: false, ownOnly: false, teamOnly: false },
    carteras:      { canView: true,  canCreate: false, canEdit: false, canDelete: false, canExport: false, canApprove: false, ownOnly: false, teamOnly: false },
    contactos:     { canView: true,  canCreate: true,  canEdit: true,  canDelete: false, canExport: false, canApprove: false, ownOnly: false, teamOnly: false },
    inventario:    { canView: true,  canCreate: false, canEdit: false, canDelete: false, canExport: true,  canApprove: false, ownOnly: false, teamOnly: false },
    postventa:     { canView: true,  canCreate: true,  canEdit: true,  canDelete: false, canExport: false, canApprove: false, ownOnly: false, teamOnly: false },
    reportes:      { canView: true,  canCreate: false, canEdit: false, canDelete: false, canExport: true,  canApprove: false, ownOnly: false, teamOnly: false },
    documentos:    { canView: true,  canCreate: true,  canEdit: true,  canDelete: false, canExport: true,  canApprove: false, ownOnly: false, teamOnly: false },
    minutas:       { canView: true,  canCreate: true,  canEdit: true,  canDelete: false, canExport: true,  canApprove: false, ownOnly: false, teamOnly: false },
    configuracion: { canView: true, canCreate: false, canEdit: false, canDelete: false, canExport: false, canApprove: false, ownOnly: false, teamOnly: false },
    usuarios:      { canView: true,  canCreate: false, canEdit: false, canDelete: false, canExport: false, canApprove: false, ownOnly: false, teamOnly: false },
    leads:         { canView: true,  canCreate: true,  canEdit: true,  canDelete: false, canExport: true,  canApprove: true,  ownOnly: false, teamOnly: false },
    config_catalogos: { canView: true, canCreate: true, canEdit: true, canDelete: true, canExport: false, canApprove: false, ownOnly: false, teamOnly: false },
    config_usuarios: { canView: true, canCreate: true, canEdit: true, canDelete: false, canExport: false, canApprove: false, ownOnly: false, teamOnly: false },
    config_carteras: { canView: true, canCreate: true, canEdit: true, canDelete: false, canExport: false, canApprove: false, ownOnly: false, teamOnly: false },
    config_precios: { canView: true, canCreate: true, canEdit: true, canDelete: false, canExport: false, canApprove: false, ownOnly: false, teamOnly: false },
    config_homologacion: { canView: true, canCreate: true, canEdit: true, canDelete: false, canExport: false, canApprove: false, ownOnly: false, teamOnly: false },
    config_solicitudes: { canView: true, canCreate: false, canEdit: false, canDelete: false, canExport: false, canApprove: true, ownOnly: false, teamOnly: false },
    config_ia: { canView: true, canCreate: false, canEdit: false, canDelete: false, canExport: false, canApprove: false, ownOnly: false, teamOnly: false },
    config_permisos: { canView: true, canCreate: false, canEdit: false, canDelete: false, canExport: false, canApprove: false, ownOnly: false, teamOnly: false },
    config_soporte: { canView: true, canCreate: false, canEdit: false, canDelete: false, canExport: false, canApprove: false, ownOnly: false, teamOnly: false },
    config_integraciones: { canView: true, canCreate: false, canEdit: false, canDelete: false, canExport: false, canApprove: false, ownOnly: false, teamOnly: false },
    config_metas: { canView: true, canCreate: true, canEdit: true, canDelete: false, canExport: false, canApprove: false, ownOnly: false, teamOnly: false },
  },

  Vendedor: {
    clientes:      { canView: true,  canCreate: true,  canEdit: true,  canDelete: false, canExport: false, canApprove: false, ownOnly: true,  teamOnly: false },
    negocios:      { canView: true,  canCreate: true,  canEdit: true,  canDelete: false, canExport: false, canApprove: false, ownOnly: true,  teamOnly: false },
    cotizaciones:  { canView: true,  canCreate: true,  canEdit: true,  canDelete: false, canExport: false, canApprove: false, ownOnly: true,  teamOnly: false },
    agenda:        { canView: true,  canCreate: true,  canEdit: true,  canDelete: true,  canExport: false, canApprove: false, ownOnly: true,  teamOnly: false },
    carteras:      { ...none },
    contactos:     { canView: true,  canCreate: true,  canEdit: true,  canDelete: false, canExport: false, canApprove: false, ownOnly: true,  teamOnly: false },
    inventario:    { canView: true,  canCreate: false, canEdit: false, canDelete: false, canExport: false, canApprove: false, ownOnly: false, teamOnly: false },
    postventa:     { canView: true,  canCreate: true,  canEdit: true,  canDelete: false, canExport: false, canApprove: false, ownOnly: true,  teamOnly: false },
    reportes:      { ...none },
    documentos:    { canView: true,  canCreate: true,  canEdit: true,  canDelete: false, canExport: false, canApprove: false, ownOnly: true,  teamOnly: false },
    minutas:       { canView: true,  canCreate: true,  canEdit: true,  canDelete: false, canExport: false, canApprove: false, ownOnly: true,  teamOnly: false },
    configuracion: { canView: true, canCreate: false, canEdit: false, canDelete: false, canExport: false, canApprove: false, ownOnly: false, teamOnly: false },
    usuarios:      { ...none },
    leads:         { canView: true,  canCreate: true,  canEdit: true,  canDelete: false, canExport: false, canApprove: false, ownOnly: true,  teamOnly: false },
  },
};

export async function POST(request: Request) {
  try {
    const userRole = request.headers.get("x-user-role");
    if (userRole !== "Administrador") {
      return NextResponse.json({ error: "No dispones de suficientes permisos para esto" }, { status: 403 });
    }
    // Upsert modules
    for (const m of SYSTEM_MODULES) {
      await prisma.appModule.upsert({
        where: { key: m.key },
        update: { label: m.label, icon: m.icon, order: m.order, description: m.description, isSystem: true },
        create: { ...m, isSystem: true, isActive: true },
      });
    }

    // Upsert roles + permissions
    for (const r of SYSTEM_ROLES) {
      const role = await prisma.role.upsert({
        where: { name: r.name },
        update: { label: r.label, color: r.color, isSystem: r.isSystem },
        create: r,
      });

      const perms = DEFAULT_PERMS[r.name] ?? {};
      for (const [moduleKey, p] of Object.entries(perms)) {
        const mod = await prisma.appModule.findUnique({ where: { key: moduleKey } });
        if (!mod) continue;
        await prisma.rolePermission.upsert({
          where: { roleId_moduleId: { roleId: role.id, moduleId: mod.id } },
          update: p,
          create: { roleId: role.id, moduleId: mod.id, ...p },
        });
      }
    }

    return NextResponse.json({ ok: true, message: "Permisos por defecto aplicados correctamente." });
  } catch (e: any) {
    console.error("Seed permissions error:", e);
    return NextResponse.json({ error: "Error al inicializar permisos." }, { status: 500 });
  }
}
