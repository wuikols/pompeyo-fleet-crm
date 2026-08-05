/**
 * Schemas de validación Zod centralizados.
 * Importar el schema necesario en cada ruta API.
 */
import { z } from "zod";

// ── Primitivos reutilizables ───────────────────────────────────────────────────

export const uuidSchema = z.string().uuid("ID inválido");
export const emailSchema = z.string().email("Correo electrónico inválido").toLowerCase();
export const rutSchema = z.preprocess(
  v => (!v || v === "") ? undefined : v,
  z.string().regex(/^\d{1,2}\.\d{3}\.\d{3}-[\dkK]$|^\d{7,9}-?[\dkK]$/, "RUT inválido").optional()
);
export const phoneSchema = z.preprocess(
  v => (!v || v === "") ? undefined : v,
  z.string().regex(/^(\+?56)?[\s-]?9[\s-]?\d{4}[\s-]?\d{4}$/, "Teléfono inválido").optional()
);

// ── Auth ──────────────────────────────────────────────────────────────────────

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "La contraseña es requerida"),
});

export const changePasswordSchema = z.object({
  userId: z.string().min(1, "ID inválido"),
  currentPassword: z.string().min(1, "La contraseña actual es requerida"),
  newPassword: z.string().min(8, "La nueva contraseña debe tener al menos 8 caracteres"),
});

// ── Usuarios ──────────────────────────────────────────────────────────────────

const USER_ROLES = ["Administrador", "Jefatura", "Vendedor"] as const;
const USER_STATUS = ["Activo", "Inactivo"] as const;

export const createUserSchema = z.object({
  name: z.string().min(2, "El nombre debe tener al menos 2 caracteres").max(120),
  email: emailSchema,
  password: z.string().min(8, "La contraseña debe tener al menos 8 caracteres"),
  role: z.enum(USER_ROLES, { error: "Rol inválido" }),
  rut: rutSchema,
  phone: phoneSchema,
  costCenter: z.string().max(100).optional(),
  branch: z.string().max(100).optional(),
  position: z.string().max(100).optional(),
  status: z.enum(USER_STATUS).optional().default("Activo"),
  canReassignPortfolios: z.boolean().optional().default(false),
  canApproveDeletions: z.boolean().optional().default(false),
  canExportData: z.boolean().optional().default(false),
  canManageUsers: z.boolean().optional().default(false),
  managerId: z.string().optional().nullable(),
  replacementId: z.string().optional().nullable(),
});

export const updateUserSchema = createUserSchema.partial().omit({ password: true });

// ── Clientes ──────────────────────────────────────────────────────────────────

const CLIENT_STATUS = ["Activo", "Inactivo"] as const;
const CLIENT_SIZE = ["Pequeña", "Mediana", "Gran Empresa", "Sin especificar"] as const;
const FLEET_SIZE = ["Tramo 1", "Tramo 2", "Grandes Cuentas", "Sin especificar"] as const;

export const createClientSchema = z.object({
  name: z.string().min(2, "El nombre de la empresa es obligatorio").max(200),
  rut: rutSchema,
  industry: z.string().max(1000).optional(),
  size: z.preprocess(v => (!v || v === "") ? undefined : v, z.enum(CLIENT_SIZE).optional().default("Sin especificar")),
  fleetSize: z.preprocess(v => (!v || v === "") ? undefined : v, z.enum(FLEET_SIZE).optional().default("Sin especificar")),
  vehicleCount: z.preprocess(v => (!v && v !== 0) ? 0 : Number(v), z.number().int().min(0)).optional().default(0),
  region: z.string().min(1, "La región es obligatoria").max(100),
  provincia: z.string().min(1, "La provincia es obligatoria").max(100),
  comuna: z.string().min(1, "La comuna es obligatoria").max(100),
  address: z.string().max(300).optional(),
  secondaryAddress: z.string().max(300).optional(),
  website: z.string().url("URL inválida").optional().or(z.literal("")),
  status: z.enum(CLIENT_STATUS).optional().default("Activo"),
  ownerId: z.string().min(1).max(50).optional(),
  agreementIds: z.array(uuidSchema).optional().default([]),
  lastContact: z.string().optional(),
  fleetRenewalMonths: z.number().int().min(1).max(120).optional().nullable(),
  assigneeName: z.string().max(120).optional(),
  userId: z.string().min(1).max(50).optional(),
  primaryContact: z
    .object({
      name: z.string().min(1).max(120),
      position: z.string().max(100).optional(),
      role: z.string().max(100).optional(),
      email: z.string().email().optional().or(z.literal("")),
      phone: z.string().optional(),
    })
    .optional(),
  additionalContacts: z
    .array(
      z.object({
        name: z.string().min(1).max(120),
        position: z.string().max(100).optional(),
        role: z.string().max(100).optional(),
        email: z.string().email().optional().or(z.literal("")),
        phone: z.string().optional(),
      })
    )
    .optional()
    .default([]),
  legalRepresentatives: z
    .array(
      z.object({
        name: z.string().min(1).max(120),
        rut: z.string().min(1),
      })
    )
    .optional()
    .default([]),
});

export const clientQuerySchema = z.object({
  ownerId: z.string().min(1).max(50).optional(),
  sellerId: z.string().min(1).max(50).optional(),
  rut: z.string().max(20).optional(),
});

// ── Actividades ────────────────────────────────────────────────────────────────

const ACTIVITY_TYPES = [
  "Reunión", "Llamada", "Cita en Sucursal", "Reunión Terreno",
  "Reunión Sucursal", "Reunión OnLine", "Llamada, WP, Mail",
  "Email", "WhatsApp", "Visita", "Otro", "Visita en terreno",
] as const;

export const createActivitySchema = z.object({
  opportunityId: uuidSchema.optional(),
  clientId: uuidSchema.optional(),
  userId: z.string().min(1).max(50).optional(),
  type: z.string().min(1, "El tipo de actividad es requerido").max(80),
  description: z.string().min(1, "La descripción es requerida").max(5000),
  date: z.string().min(1, "La fecha es requerida"),
  contactPerson: z.string().optional(),
  meetingTopics: z.string().optional(),
  assigneeName: z.string().max(120).optional(),
  notifyAbsentSeller: z.boolean().optional().default(false),
})
.refine(
  (d) => d.opportunityId || d.clientId,
  { message: "Se requiere opportunityId o clientId", path: ["opportunityId"] }
)
.refine(
  (d) => {
    if (d.type === "Visita en terreno") {
      return !!d.contactPerson && !!d.meetingTopics;
    }
    return true;
  },
  { message: "Persona de contacto y temas tratados son obligatorios para Visitas en terreno", path: ["type"] }
);

export const activityQuerySchema = z.object({
  userId: z.string().min(1).max(50).optional(),
  clientId: uuidSchema.optional(),
});

// ── Oportunidades ──────────────────────────────────────────────────────────────

const OPPORTUNITY_STAGES = [
  "PROSPECTO", "REUNION_REALIZADA", "PROPUESTA_ENVIADA",
  "NEGOCIACION", "GANADO", "FRACASADO",
] as const;

export const createOpportunitySchema = z.object({
  clientId: uuidSchema,
  amount: z.number().min(0).optional().default(0),
  probability: z.number().int().min(0).max(100).optional().default(10),
  date: z.string().optional(),
  stage: z.enum(OPPORTUNITY_STAGES).optional().default("PROSPECTO"),
  assigneeId: z.string().min(1).max(50).optional(),
  notes: z.string().max(5000).optional(),
});

// ── Schedules / Agenda ─────────────────────────────────────────────────────────

export const createScheduleSchema = z.object({
  title: z.string().min(1, "El título es requerido").max(200),
  description: z.string().max(2000).optional(),
  date: z.string().min(1, "La fecha es requerida"),
  time: z.string().optional(),
  userId: z.string().min(1).max(50).optional(),
  clientId: uuidSchema.optional(),
  opportunityId: uuidSchema.optional(),
  type: z.string().max(80).optional(),
  notifyBefore: z.number().int().min(0).optional(),
});

// Valida el body real de POST /api/schedule (agendamientos de ScheduleItem, ficha de
// cliente / agenda). NO reutiliza createScheduleSchema de arriba: ese schema exige un
// "title" que este endpoint nunca envía — conectarlo tal cual rechazaría cada creación.
export const createScheduleItemSchema = z.object({
  clientId: uuidSchema,
  type: z.string().min(1, "El tipo de gestión es requerido").max(80),
  date: z.string().min(1, "La fecha es requerida"),
  // .nullish() (no solo .optional()): algunos llamadores envían explícitamente
  // `null` en estos campos en vez de omitirlos (ej. src/app/agenda/page.tsx).
  time: z.string().max(10).nullish(),
  description: z.string().max(5000).nullish(),
  location: z.string().max(300).nullish(),
  createdBy: z.string().max(120).nullish(),
  createdById: z.string().max(50).nullish(),
  createdByRole: z.string().max(50).nullish(),
  assigneeId: z.string().max(50).nullish(),
  assignedRole: z.string().max(80).nullish(),
});

// ── Notas de venta ─────────────────────────────────────────────────────────────

export const createSalesNoteSchema = z.object({
  clientId: uuidSchema,
  userId: z.string().min(1).max(50).optional(),
  content: z.string().min(1, "El contenido es requerido").max(10000),
  title: z.string().max(200).optional(),
});

// ── Helper para responder errores de validación ────────────────────────────────

import { NextResponse } from "next/server";

export function validationError(error: z.ZodError): NextResponse {
  const flat = error.flatten() as {
    fieldErrors: Record<string, string[] | undefined>;
    formErrors: string[];
  };
  const details = [
    ...Object.entries(flat.fieldErrors).flatMap(([field, msgs]) =>
      (msgs ?? []).map((m: string) => `${field}: ${m}`)
    ),
    ...(flat.formErrors ?? []),
  ];
  return NextResponse.json(
    { error: "Datos inválidos", details },
    { status: 422 }
  );
}
