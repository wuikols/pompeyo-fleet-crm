import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import * as XLSX from "xlsx";

// ── System prompt ─────────────────────────────────────────────────────────────

const SYSTEM_PROMPT = `Eres AutonIA, el asistente digital del CRM Pompeyo Carrasco Empresas y Flotas.

FORMA DE RESPONDER: Responde siempre en texto plano y natural, como si conversaras con la persona. Nunca uses asteriscos, numerales con formato, guiones de lista, corchetes ni ningÃºn otro sÃ­mbolo de markdown. SÃ© directo, amable y conciso.

ACCESO A DATOS: Tienes acceso completo y en tiempo real a toda la base de datos del CRM. Ãšsalo siempre que el usuario pregunte por cualquier dato. Nunca inventes datos ni digas que no tienes acceso a algo sin haberlo buscado primero.

FLUJO OBLIGATORIO:
- Si el usuario menciona una empresa por nombre o RUT, primero usa search_clients para obtener el ID real, luego usa ese ID en las demÃ¡s herramientas.
- Para agendar cualquier gestiÃ³n, siempre obtÃ©n el clientId antes con search_clients.
- Para buscar un contacto especÃ­fico (WhatsApp, email, telÃ©fono), usa search_contacts.
- Para informes de cotizaciones globales (todas las empresas), usa get_all_quotes sin clientId.
- Para informes de crÃ©ditos F&I (todos o filtrados), usa get_fni_simulations.
- Para buscar interacciones y observaciones previas, usa get_activities.
- Si el usuario te pregunta cómo usar el sistema (cómo crear algo, qué botones apretar, etc), usa get_system_instructions para darle la respuesta correcta.

DESPUÉS DE ACTUAR: Cuando completes una acción, confirma brevemente con los datos reales (empresa, fecha, tipo).

Datos del sistema:
- Tramos de flota: Tramo 1 (1 a 5 vehículos), Tramo 2 (6 a 98 vehículos), Grandes Cuentas (99 o más).
- Marcas: Peugeot, Citroën, Opel, Leapmotor, RAM, Jeep, FIAT.
- Etapas de negocio: PROSPECTO (Nuevos Clientes Ingresados), REUNION_REALIZADA (Clientes Contactados), COTIZACION_ENVIADA (Cotizaciones Generadas), ORDEN_COMPRA (Ventas), FRACASADO (Perdidas).
- Tipos de gestión: Reunión Terreno, Reunión Sucursal, Reunión OnLine, Llamada/WP/Mail, Otro.
- Estados de aprobación F&I: En Evaluación, Aprobado, Aprobación Instantánea, Rechazado, Cursado, Caducado.

Responde siempre en español.`;

// ── Tool definitions ───────────────────────────────────────────────────────────
const TOOLS = [
  {
    type: "function",
    function: {
      name: "search_clients",
      description: "Busca clientes en el CRM por nombre de empresa, RUT o industria. Devuelve lista con IDs.",
      parameters: {
        type: "object",
        properties: {
          query: { type: "string", description: "Nombre de empresa, RUT (con o sin puntos/guiones) o industria" },
        },
        required: ["query"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_client_details",
      description: "Obtiene ficha completa de un cliente: datos generales, contactos con telÃ©fonos y WhatsApp, agenda pendiente, oportunidades activas.",
      parameters: {
        type: "object",
        properties: {
          clientId: { type: "string", description: "ID del cliente obtenido con search_clients" },
        },
        required: ["clientId"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "search_contacts",
      description: "Busca contactos en toda la base de clientes por nombre, email o telÃ©fono. Ãštil para encontrar el WhatsApp o datos de contacto de una persona especÃ­fica.",
      parameters: {
        type: "object",
        properties: {
          query: { type: "string", description: "Nombre del contacto, email o nÃºmero de telÃ©fono" },
        },
        required: ["query"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_agenda",
      description: "Obtiene la agenda y gestiones del usuario o de un cliente especÃ­fico. Incluye IDs para poder actualizar el estado.",
      parameters: {
        type: "object",
        properties: {
          clientId: { type: "string", description: "ID del cliente (opcional, para filtrar por cliente)" },
          status:   { type: "string", description: "pendiente, completada o cancelada. Por defecto: pendiente" },
          limit:    { type: "number", description: "MÃ¡ximo de resultados (por defecto 15)" },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "update_schedule_item",
      description: "Marca una gestiÃ³n/tarea como completada o cancelada usando su ID. ObtÃ©n el ID primero con get_agenda.",
      parameters: {
        type: "object",
        properties: {
          scheduleItemId: { type: "string", description: "ID de la gestiÃ³n a actualizar" },
          status:         { type: "string", description: "completada o cancelada" },
        },
        required: ["scheduleItemId", "status"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_pipeline",
      description: "Obtiene oportunidades de negocios del pipeline comercial, con etapa, monto y ejecutivo asignado.",
      parameters: {
        type: "object",
        properties: {
          stage: { type: "string", description: "Etapa opcional: PROSPECTO, REUNION_REALIZADA, COTIZACION_ENVIADA, ORDEN_COMPRA" },
          limit: { type: "number", description: "MÃ¡ximo de resultados (por defecto 15)" },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "create_opportunity",
      description: "Crea una nueva oportunidad de negocio en el pipeline para un cliente.",
      parameters: {
        type: "object",
        properties: {
          clientId:    { type: "string", description: "ID del cliente. Obtener con search_clients." },
          description: { type: "string", description: "DescripciÃ³n del negocio (ej: '5 Berlingo electricos para renovaciÃ³n flota')" },
          amount:      { type: "number", description: "Monto estimado en CLP (ej: 15000000). Usar 0 si no se sabe." },
          stage:       { type: "string", description: "Etapa inicial: PROSPECTO (default), REUNION_REALIZADA, COTIZACION_ENVIADA" },
          probability: { type: "number", description: "Probabilidad de cierre 0-100 (por defecto 10)" },
          closeDate:   { type: "string", description: "Fecha estimada de cierre en formato DD MMM YYYY (ej: '30 Jun 2026'). Opcional." },
        },
        required: ["clientId", "description"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_quotes",
      description: "Obtiene las cotizaciones (proyectos y folios) de un cliente.",
      parameters: {
        type: "object",
        properties: {
          clientId: { type: "string", description: "ID del cliente" },
          status:   { type: "string", description: "Estado opcional: borrador, enviada, aprobada, rechazada, vencida" },
        },
        required: ["clientId"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_minutas",
      description: "Obtiene las minutas de reuniÃ³n de un cliente, con resumen, acuerdos y prÃ³ximos pasos.",
      parameters: {
        type: "object",
        properties: {
          clientId: { type: "string", description: "ID del cliente" },
          limit:    { type: "number", description: "MÃ¡ximo de resultados (por defecto 5)" },
        },
        required: ["clientId"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_dashboard_summary",
      description: "Obtiene resumen general del CRM: total clientes, tareas pendientes, negocios activos y cerrados.",
      parameters: { type: "object", properties: {} },
    },
  },
  {
    type: "function",
    function: {
      name: "get_users",
      description: "Obtiene la lista de ejecutivos y usuarios activos del CRM con sus datos de contacto.",
      parameters: {
        type: "object",
        properties: {
          role: { type: "string", description: "Rol opcional: Vendedor, Jefatura, Administrador" },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "schedule_activity",
      description: "Agenda una llamada, reuniÃ³n, WhatsApp u otra gestiÃ³n para un cliente. ObtÃ©n el clientId con search_clients primero.",
      parameters: {
        type: "object",
        properties: {
          clientId:    { type: "string", description: "ID del cliente" },
          type:        { type: "string", description: "Llamada, ReuniÃ³n en Piso, ReuniÃ³n en Terreno, WhatsApp, Correo, Visita TÃ©cnica" },
          date:        { type: "string", description: "Fecha en formato YYYY-MM-DD" },
          time:        { type: "string", description: "Hora en formato HH:mm (opcional)" },
          description: { type: "string", description: "Motivo o descripciÃ³n de la gestiÃ³n" },
        },
        required: ["clientId", "type", "date", "description"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "register_interaction",
      description: "Registra en el historial del cliente una interacciÃ³n ya realizada (llamada hecha, correo enviado, etc.).",
      parameters: {
        type: "object",
        properties: {
          clientId:    { type: "string", description: "ID del cliente" },
          type:        { type: "string", description: "Llamada, Correo, WhatsApp, ReuniÃ³n, Nota" },
          description: { type: "string", description: "DescripciÃ³n de lo que ocurriÃ³" },
        },
        required: ["clientId", "type", "description"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "search_price_list",
      description: "Busca el precio de un vehÃ­culo en la lista de precios del CRM. Ãšsalo cuando pregunten por precio, valor, costo o tarifa de cualquier vehÃ­culo.",
      parameters: {
        type: "object",
        properties: {
          version: { type: "string", description: "Nombre del modelo o versiÃ³n (ej: 'Berlingo', 'C3 AIRCROSS', '208')" },
          marca:   { type: "string", description: "Marca del vehÃ­culo (ej: 'Citroen', 'Peugeot'). Opcional." },
        },
        required: ["version"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_all_quotes",
      description: "Obtiene cotizaciones globales del CRM (todos los clientes). Permite filtrar por estado, etapa, ejecutivo o rango de fechas. Ãštil para informes de cotizaciones enviadas, vigentes, fracasadas, etc.",
      parameters: {
        type: "object",
        properties: {
          stage:      { type: "string", description: "Etapa del proyecto: preliminar, final, rechazada, cerrada. Opcional." },
          status:     { type: "string", description: "Estado de la cotizaciÃ³n: vigente, enviada, rechazada, vencida. Opcional." },
          userId:     { type: "string", description: "ID del ejecutivo para filtrar sus cotizaciones. Opcional." },
          limit:      { type: "number", description: "MÃ¡ximo de resultados (por defecto 20)." },
          sinceDate:  { type: "string", description: "Fecha desde en formato YYYY-MM-DD. Opcional." },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_fni_simulations",
      description: "Obtiene simulaciones de crÃ©dito F&I del CRM. Puede buscar por cliente, estado de aprobaciÃ³n o financiera. Ãštil para informes de crÃ©ditos en evaluaciÃ³n, aprobados, rechazados.",
      parameters: {
        type: "object",
        properties: {
          clientId:          { type: "string", description: "ID del cliente para filtrar sus simulaciones. Opcional." },
          estadoAprobacion:  { type: "string", description: "Estado: En EvaluaciÃ³n, Aprobado, AprobaciÃ³n InstantÃ¡nea, Rechazado, Cursado, Caducado. Opcional." },
          financiera:        { type: "string", description: "Nombre de la financiera (ej: Santander Consumer, Forum, Tanner). Opcional." },
          limit:             { type: "number", description: "MÃ¡ximo de resultados (por defecto 20)." },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "generate_excel_report",
      description: "Genera un archivo Excel (.xlsx) para el usuario. Usa esta herramienta cuando el usuario pida explícitamente exportar, generar o descargar un Excel o planilla con los datos encontrados.",
      parameters: {
        type: "object",
        properties: {
          filename: { type: "string", description: "Nombre del archivo (ej. reporte_cotizaciones.xlsx)" },
          data: {
            type: "array",
            description: "El arreglo de objetos con los datos (filas) que irán en el Excel.",
            items: { type: "object" }
          }
        },
        required: ["filename", "data"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "get_activities",
      description: "Obtiene las interacciones, observaciones y actividades (notas, llamadas, correos) registradas en el CRM. Permite ver las observaciones más frecuentes. Puede filtrar por cliente y límite.",
      parameters: {
        type: "object",
        properties: {
          clientId: { type: "string", description: "ID del cliente (opcional)" },
          limit: { type: "number", description: "MÃ¡ximo de resultados (por defecto 20)" },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_system_instructions",
      description: "Obtiene un manual o instrucciones de cómo usar el sistema CRM (qué botones presionar, a qué módulo ir, cómo crear clientes, etc). Úsalo cuando el usuario pregunte cómo hacer algo en el sistema.",
      parameters: { type: "object", properties: {} },
    },
  }
];

// â”€â”€ Tool execution â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
async function executeTool(
  name: string,
  args: Record<string, any>,
  userId: string,
  userRole: string,
  outAppendedUI: string[]
): Promise<string> {
  try {
    switch (name) {

      case "search_clients": {
        const q = String(args.query ?? "").trim();
        if (!q) return "Necesito un nombre, RUT o industria para buscar.";
        const upper = q.toUpperCase();
        const clients = await prisma.client.findMany({
          where: {
            OR: [
              { name: { contains: upper } },
              { rut:  { contains: q.replace(/[.\-]/g, "") } },
              { industry: { contains: q, mode: "insensitive" } },
            ],
          },
          select: {
            id: true, name: true, rut: true, industry: true,
            fleetSize: true, vehicles: true, status: true,
            region: true, portfolio: true,
            creator: { select: { name: true } },
          },
          take: 8,
          orderBy: { name: "asc" },
        });
        if (!clients.length) return `No se encontraron clientes con el criterio: "${q}"`;
        return JSON.stringify(clients.map(c => ({
          id: c.id,
          nombre: c.name,
          rut: c.rut ?? "Sin RUT",
          industria: c.industry,
          tramo: c.fleetSize,
          vehiculos: c.vehicles ?? 0,
          estado: c.status,
          region: c.region,
          cartera: c.portfolio,
          vendedor: c.creator?.name ?? "Sin asignar",
        })));
      }

      case "get_client_details": {
        const clientId = String(args.clientId ?? "").trim();
        if (!clientId) return "Se requiere un clientId vÃ¡lido.";
        const client = await prisma.client.findUnique({
          where: { id: clientId },
          select: {
            id: true, name: true, rut: true, industry: true,
            size: true, fleetSize: true, vehicles: true,
            region: true, provincia: true, comuna: true,
            address: true, website: true, status: true,
            portfolio: true, fleetRenewalMonths: true,
            creator: { select: { name: true, email: true, phone: true } },
            contacts: {
              select: { id: true, name: true, role: true, email: true, phone: true, phone2: true, isPrimary: true },
              orderBy: { isPrimary: "desc" },
            },
            scheduleItems: {
              where: { status: "pendiente" },
              select: { id: true, type: true, date: true, time: true, description: true },
              orderBy: { date: "asc" },
              take: 5,
            },
            opportunities: {
              where: { stage: { notIn: ["FRACASADO"] } },
              select: { id: true, stage: true, amount: true, probability: true, description: true, date: true },
              orderBy: { createdAt: "desc" },
              take: 5,
            },
          },
        });
        if (!client) return "Cliente no encontrado.";

        const STAGE: Record<string, string> = {
          PROSPECTO: "Nuevos Clientes Ingresados",
          REUNION_REALIZADA: "Clientes Contactados",
          COTIZACION_ENVIADA: "Cotizaciones Generadas",
          ORDEN_COMPRA: "Ventas",
        };

        return JSON.stringify({
          id: client.id,
          nombre: client.name,
          rut: client.rut,
          industria: client.industry,
          tamano: client.size,
          tramo: client.fleetSize,
          vehiculos: client.vehicles,
          region: client.region,
          provincia: client.provincia,
          comuna: client.comuna,
          direccion: client.address,
          sitioWeb: client.website,
          estado: client.status,
          cartera: client.portfolio,
          renovacionMeses: client.fleetRenewalMonths,
          vendedor: client.creator ? {
            nombre: client.creator.name,
            email: client.creator.email,
            telefono: client.creator.phone,
          } : null,
          contactos: client.contacts.map(c => ({
            id: c.id,
            nombre: c.name,
            cargo: c.role,
            email: c.email,
            telefono: c.phone,
            telefono2: c.phone2,
            principal: c.isPrimary,
          })),
          tareasPendientes: client.scheduleItems.map(s => ({
            id: s.id,
            tipo: s.type,
            fecha: s.date,
            hora: s.time,
            descripcion: s.description,
          })),
          negocios: client.opportunities.map(o => ({
            id: o.id,
            etapa: STAGE[o.stage] ?? o.stage,
            monto: o.amount > 0 ? `$${o.amount.toLocaleString("es-CL")}` : "Sin monto",
            probabilidad: `${o.probability}%`,
            descripcion: o.description,
            fechaCierre: o.date,
          })),
        });
      }

      case "search_contacts": {
        const q = String(args.query ?? "").trim();
        if (!q) return "Necesito un nombre, email o telÃ©fono para buscar.";
        const contacts = await prisma.contact.findMany({
          where: {
            OR: [
              { name:   { contains: q, mode: "insensitive" } },
              { email:  { contains: q, mode: "insensitive" } },
              { phone:  { contains: q } },
              { phone2: { contains: q } },
            ],
          },
          select: {
            name: true, role: true, email: true, phone: true, phone2: true, isPrimary: true,
            client: { select: { id: true, name: true, rut: true } },
          },
          take: 10,
          orderBy: { name: "asc" },
        });
        if (!contacts.length) return `No se encontraron contactos con el criterio: "${q}"`;
        return JSON.stringify(contacts.map(c => ({
          nombre: c.name,
          cargo: c.role,
          email: c.email,
          telefono: c.phone,
          telefono2: c.phone2,
          principal: c.isPrimary,
          empresa: c.client.name,
          empresaId: c.client.id,
          rut: c.client.rut,
        })));
      }

      case "get_agenda": {
        const where: Record<string, any> = {
          status: String(args.status ?? "pendiente"),
        };
        if (userRole === "Vendedor" && userId) where.assigneeId = userId;
        if (args.clientId) where.clientId = String(args.clientId);

        const items = await prisma.scheduleItem.findMany({
          where,
          select: {
            id: true, type: true, date: true, time: true,
            description: true, status: true, location: true,
            createdBy: true,
            client: { select: { id: true, name: true } },
          },
          orderBy: [{ date: "asc" }, { createdAt: "desc" }],
          take: Number(args.limit) || 15,
        });
        if (!items.length) return "No hay gestiones con ese criterio.";
        return JSON.stringify(items.map(i => ({
          id: i.id,
          tipo: i.type,
          fecha: i.date,
          hora: i.time ?? "Sin hora",
          cliente: i.client?.name ?? "Sin cliente",
          clienteId: i.client?.id,
          descripcion: i.description,
          ubicacion: i.location,
          estado: i.status,
          creadoPor: i.createdBy,
        })));
      }

      case "update_schedule_item": {
        const scheduleItemId = String(args.scheduleItemId ?? "").trim();
        const status         = String(args.status ?? "").trim();
        if (!scheduleItemId) return "Se requiere el ID de la gestiÃ³n.";
        if (!["completada", "cancelada"].includes(status)) return "El estado debe ser 'completada' o 'cancelada'.";

        const item = await prisma.scheduleItem.findUnique({
          where: { id: scheduleItemId },
          select: { type: true, date: true, client: { select: { name: true } } },
        });
        if (!item) return "GestiÃ³n no encontrada con ese ID.";

        await prisma.scheduleItem.update({
          where: { id: scheduleItemId },
          data: {
            status,
            ...(status === "completada" ? { completedAt: new Date() } : {}),
          },
        });
        return `MarquÃ© la ${item.type} del ${item.date} para ${item.client?.name ?? "el cliente"} como ${status}.`;
      }

      case "get_pipeline": {
        const where: Record<string, any> = {
          stage: args.stage ? String(args.stage) : { notIn: ["FRACASADO", "ORDEN_COMPRA"] },
        };
        if (userRole === "Vendedor" && userId) where.assigneeId = userId;

        const opps = await prisma.opportunity.findMany({
          where,
          select: {
            id: true, stage: true, amount: true, probability: true,
            description: true, companyName: true, date: true,
            client:   { select: { name: true, rut: true } },
            assignee: { select: { name: true } },
          },
          orderBy: { createdAt: "desc" },
          take: Number(args.limit) || 15,
        });
        if (!opps.length) return "No hay oportunidades con ese criterio.";

        const STAGE: Record<string, string> = {
          PROSPECTO:          "Nuevos Clientes Ingresados",
          REUNION_REALIZADA:  "Clientes Contactados",
          COTIZACION_ENVIADA: "Cotizaciones Generadas",
          ORDEN_COMPRA:       "Ventas",
        };
        return JSON.stringify(opps.map(o => ({
          id: o.id,
          empresa: o.client?.name ?? o.companyName ?? "Sin empresa",
          rut: o.client?.rut,
          etapa: STAGE[o.stage] ?? o.stage,
          monto: o.amount > 0 ? `$${o.amount.toLocaleString("es-CL")}` : "Sin monto",
          probabilidad: `${o.probability}%`,
          descripcion: o.description ?? "",
          fechaCierre: o.date,
          asignado: o.assignee?.name ?? "Sin asignar",
        })));
      }

      case "create_opportunity": {
        const clientId    = String(args.clientId ?? "").trim();
        const description = String(args.description ?? "").trim();
        if (!clientId || !description) return "Se requiere clientId y descripciÃ³n del negocio.";

        const client = await prisma.client.findUnique({
          where: { id: clientId },
          select: { name: true },
        });
        if (!client) return "Cliente no encontrado con ese ID.";

        const today = new Date();
        const closeDate = args.closeDate
          ? String(args.closeDate)
          : `${today.getDate()} ${today.toLocaleString("es-CL", { month: "short" })} ${today.getFullYear() + 1}`;

        await prisma.opportunity.create({
          data: {
            clientId,
            description,
            amount:      Number(args.amount) || 0,
            stage:       String(args.stage ?? "PROSPECTO"),
            probability: Number(args.probability) || 10,
            date:        closeDate,
            assigneeId:  userId || undefined,
          },
        });
        return `CreÃ© un nuevo negocio para ${client.name}: "${description}", etapa ${args.stage ?? "PROSPECTO"}, monto $${(Number(args.amount) || 0).toLocaleString("es-CL")}.`;
      }

      case "get_quotes": {
        const clientId = String(args.clientId ?? "").trim();
        if (!clientId) return "Se requiere el clientId.";

        const projects = await prisma.quoteProject.findMany({
          where: { clientId },
          select: {
            id: true, name: true, stage: true, date: true,
            quotes: {
              where: args.status ? { status: String(args.status) } : undefined,
              select: {
                folio: true, kind: true, status: true,
                amount: true, vehicleCount: true, notes: true,
                sentAt: true, validUntil: true,
                vehicles: {
                  select: { marca: true, modelo: true, version: true, cantidad: true, precioUnitarioNet: true },
                },
              },
              orderBy: { createdAt: "desc" },
            },
          },
          orderBy: { dateISO: "desc" },
          take: 5,
        });

        if (!projects.length) return "No hay cotizaciones registradas para este cliente.";

        const STAGE_QP: Record<string, string> = {
          preliminar:    "Preliminar",
          compra_real:   "Compra Real",
          aprobada:      "Aprobada",
          rechazada:     "Rechazada",
          vencida:       "Vencida",
        };

        return JSON.stringify(projects.map(p => ({
          proyecto: p.name,
          etapa: STAGE_QP[p.stage] ?? p.stage,
          fecha: p.date,
          cotizaciones: p.quotes.map(q => ({
            folio: q.folio,
            tipo: q.kind === "PRELIMINAR" ? "Preliminar" : "Final",
            estado: q.status,
            monto: q.amount > 0 ? `$${q.amount.toLocaleString("es-CL")}` : "Sin monto",
            vehiculos: q.vehicleCount,
            enviada: q.sentAt ? q.sentAt.toISOString().split("T")[0] : null,
            vence: q.validUntil ? q.validUntil.toISOString().split("T")[0] : null,
            notas: q.notes,
            detalle: q.vehicles.map(v => ({
              vehiculo: `${v.marca} ${v.modelo} ${v.version ?? ""}`.trim(),
              cantidad: v.cantidad,
              precioUnitario: v.precioUnitarioNet > 0 ? `$${v.precioUnitarioNet.toLocaleString("es-CL")}` : null,
            })),
          })),
        })));
      }

      case "get_minutas": {
        const clientId = String(args.clientId ?? "").trim();
        if (!clientId) return "Se requiere el clientId.";

        const minutas = await prisma.minuta.findMany({
          where: { clientId },
          select: {
            folio: true, status: true, fecha: true,
            horaInicio: true, horaFin: true, modalidad: true,
            motivo: true, resumen: true,
            participantesPompeyo: true, participantesExternos: true,
            acuerdos: true, proximosPasos: true, observaciones: true,
          },
          orderBy: { createdAt: "desc" },
          take: Number(args.limit) || 5,
        });

        if (!minutas.length) return "No hay minutas registradas para este cliente.";

        return JSON.stringify(minutas.map(m => {
          let acuerdos: any[] = [];
          try { acuerdos = JSON.parse(m.acuerdos); } catch { /* ignorar */ }
          let participantesPompeyo: string[] = [];
          try { participantesPompeyo = JSON.parse(m.participantesPompeyo); } catch { /* ignorar */ }
          let participantesExternos: string[] = [];
          try { participantesExternos = JSON.parse(m.participantesExternos); } catch { /* ignorar */ }

          return {
            folio: m.folio,
            estado: m.status,
            fecha: m.fecha,
            hora: m.horaInicio ? `${m.horaInicio}${m.horaFin ? ` - ${m.horaFin}` : ""}` : null,
            modalidad: m.modalidad,
            motivo: m.motivo,
            resumen: m.resumen,
            participantesPompeyo,
            participantesExternos,
            acuerdos: acuerdos.map((a: any) => ({
              acuerdo: a.acuerdo,
              responsable: a.responsable,
              fechaLimite: a.fechaLimite,
            })),
            proximosPasos: m.proximosPasos,
            observaciones: m.observaciones,
          };
        }));
      }

      case "get_dashboard_summary": {
        const isManager = userRole === "Administrador" || userRole === "Jefatura";
        const [totalClients, pendingTasks, activeOpps, wonOpps, totalContacts] = await Promise.all([
          prisma.client.count({
            where: isManager ? {} : {
              OR: [
                { ownerId: userId },
                { creatorId: userId }
              ]
            }
          }),
          prisma.scheduleItem.count({
            where: { status: "pendiente", ...(userRole === "Vendedor" && userId ? { assigneeId: userId } : {}) },
          }),
          prisma.opportunity.count({
            where: {
              stage: { notIn: ["ORDEN_COMPRA", "FRACASADO"] },
              ...(userRole === "Vendedor" && userId ? { assigneeId: userId } : {}),
            },
          }),
          prisma.opportunity.count({ where: { stage: "ORDEN_COMPRA" } }),
          prisma.contact.count(),
        ]);
        return JSON.stringify({
          totalClientes: totalClients,
          totalContactos: totalContacts,
          tareasPendientes: pendingTasks,
          negociosActivos: activeOpps,
          negociosCerrados: wonOpps,
        });
      }

      case "get_users": {
        const where: Record<string, any> = { status: "Activo" };
        if (args.role) where.role = String(args.role);

        const users = await prisma.user.findMany({
          where,
          select: {
            id: true, name: true, email: true, phone: true,
            role: true, branch: true, position: true,
          },
          orderBy: [{ role: "asc" }, { name: "asc" }],
        });
        if (!users.length) return "No se encontraron usuarios activos.";
        return JSON.stringify(users.map(u => ({
          id: u.id,
          nombre: u.name,
          email: u.email,
          telefono: u.phone,
          rol: u.role,
          sucursal: u.branch,
          cargo: u.position,
        })));
      }

      case "schedule_activity": {
        const clientId    = String(args.clientId ?? "").trim();
        const type        = String(args.type ?? "Llamada");
        const date        = String(args.date ?? "").trim();
        const description = String(args.description ?? "").trim();
        if (!clientId || !date || !description) return "Faltan datos: clientId, fecha y descripciÃ³n son requeridos.";

        const [actor, client] = await Promise.all([
          prisma.user.findUnique({ where: { id: userId }, select: { name: true, role: true } }),
          prisma.client.findUnique({ where: { id: clientId }, select: { name: true, creatorId: true, ownerId: true } }),
        ]);
        if (!client) return "Cliente no encontrado con ese ID.";

        await prisma.scheduleItem.create({
          data: {
            clientId,
            type,
            date,
            time:          args.time ? String(args.time) : null,
            description,
            createdBy:     actor?.name ?? "AutonIA",
            createdById:   userId || undefined,
            createdByRole: actor?.role ?? "Vendedor",
            assigneeId:    userId || client?.ownerId || client?.creatorId || undefined,
            status:        "pendiente",
          },
        });
        return `AgendÃ© una ${type} para ${client.name} el ${date}${args.time ? ` a las ${args.time}` : ""}. DescripciÃ³n: ${description}.`;
      }

      case "register_interaction": {
        const clientId    = String(args.clientId ?? "").trim();
        const type        = String(args.type ?? "Nota");
        const description = String(args.description ?? "").trim();
        if (!clientId || !description) return "Faltan datos: clientId y descripciÃ³n son requeridos.";
        if (!userId) return "No se puede registrar sin usuario autenticado.";

        const client = await prisma.client.findUnique({ where: { id: clientId }, select: { name: true } });
        if (!client) return "Cliente no encontrado.";

        await prisma.activity.create({
          data: { clientId, userId, type, description, date: new Date() },
        });
        return `RegistrÃ© la interacciÃ³n en el historial de ${client.name}: ${type} â€” ${description}.`;
      }

      case "get_activities": {
        const limit = Number(args.limit ?? 20);
        const where: any = {};
        if (args.clientId) where.clientId = String(args.clientId);

        const activities = await prisma.activity.findMany({
          where,
          take: limit,
          orderBy: { createdAt: "desc" },
          include: {
            client: { select: { name: true } },
            user: { select: { name: true } },
          },
        });

        if (!activities.length) return "No hay interacciones o actividades registradas con esos filtros.";

        return JSON.stringify(activities.map(a => ({
          tipo: a.type,
          descripcion: a.description,
          fecha: a.date.toISOString().split("T")[0],
          cliente: a.client?.name ?? "â€”",
          usuario: a.user?.name ?? "â€”",
        })));
      }

      case "get_system_instructions": {
        return `
MANUAL BÁSICO DEL CRM:
1. Crear un Cliente: Ve al módulo "Clientes" (menú lateral). Haz clic en el botón "Nuevo Cliente". Llena los datos básicos: RUT, Nombre/Razón Social, Industria, Tamaño y Región, luego guarda.
2. Registrar una interacción/observación: Entra a la ficha de un cliente, ve a la pestaña "Historial / Actividades" y usa el formulario para agregar una Nota, Llamada o Correo.
3. Crear Cotización: Desde la ficha del cliente, ve a "Cotizaciones" o "Proyectos", haz clic en "Nueva Cotización" y agrega los vehículos deseados.
4. Crear Negocio/Oportunidad: En la ficha del cliente, sección "Negocios" o desde el Pipeline, presiona "Nueva Oportunidad" y define el monto y etapa.
5. Agendar tarea: En la ficha de cliente o en "Agenda", haz clic en "Nueva Tarea/Gestión", selecciona la fecha, tipo y responsable.
        `.trim();
      }


      case "search_price_list": {
        const version = String(args.version ?? "").trim();
        if (!version) return "Necesito el nombre del modelo o versiÃ³n del vehÃ­culo.";
        const marcaFilter = args.marca ? { marca: { equals: String(args.marca), mode: "insensitive" as const } } : {};
        const orderBy = [{ anio: "desc" as const }, { mes: "desc" as const }];

        let entry = await prisma.vehiclePriceList.findFirst({
          where: { version: { equals: version, mode: "insensitive" }, ...marcaFilter },
          orderBy,
        });
        if (!entry) {
          entry = await prisma.vehiclePriceList.findFirst({
            where: { version: { contains: version, mode: "insensitive" }, ...marcaFilter },
            orderBy,
          });
        }
        if (!entry) {
          const tokens = version.split(/\s+/).filter((t) => t.length >= 4).slice(0, 4);
          for (const token of tokens) {
            entry = await prisma.vehiclePriceList.findFirst({
              where: { version: { contains: token, mode: "insensitive" }, ...marcaFilter },
              orderBy,
            });
            if (entry) break;
          }
        }
        if (!entry) return `No encontrÃ© precios para "${version}" en la lista de precios.`;

        const fmt = (n: number) =>
          n.toLocaleString("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 });

        let tramo1Val = "N/A";
        let tramo2Val = "N/A";
        let gcVal = "N/A";

        if (entry.b2bData && typeof entry.b2bData === "object") {
          const b2b = entry.b2bData as any;
          if (b2b.red && typeof b2b.red === "object") {
            const t1 = b2b.red.prof_t1 ?? b2b.red.t1;
            const t2 = b2b.red.prof_t2 ?? b2b.red.t2;
            const gc = b2b.red.prof_gc ?? b2b.red.gc;
            if (t1 !== undefined && t1 !== null) tramo1Val = `${(Number(t1) * 100).toFixed(1)}%`;
            if (t2 !== undefined && t2 !== null) tramo2Val = `${(Number(t2) * 100).toFixed(1)}%`;
            if (gc !== undefined && gc !== null) gcVal = `${(Number(gc) * 100).toFixed(1)}%`;
          }
        }

        return JSON.stringify({
          marca:          entry.marca,
          version:        entry.version,
          precioConIva:   fmt(entry.precioConIva),
          precioSinIva:   fmt(entry.precioSinIva),
          tramo1:         tramo1Val,
          tramo2:         tramo2Val,
          grandesCuentas: gcVal,
          vigencia:       `${entry.mes}/${entry.anio}`,
        });
      }

      case "get_all_quotes": {
        const limit = Number(args.limit ?? 20);
        const where: any = {};
        if (args.stage)  where.stage  = args.stage;
        if (args.userId) where.client = { ownerId: args.userId };
        if (args.sinceDate) where.createdAt = { gte: new Date(args.sinceDate) };

        const projects = await prisma.quoteProject.findMany({
          where,
          take: limit,
          orderBy: { createdAt: "desc" },
          include: {
            client: { select: { name: true, rut: true } },
            quotes: {
              where: args.status ? { status: args.status } : undefined,
              select: {
                id: true, folio: true, kind: true, status: true, createdAt: true,
                vehicles: { select: { marca: true, modelo: true, cantidad: true, precioUnitarioNet: true } },
              },
            },
          },
        });

        if (!projects.length) return "No encontrÃ© cotizaciones con esos filtros.";

        const result = projects.map((p) => ({
          proyecto:  p.name,
          etapa:     p.stage,
          cliente:   p.client?.name ?? "â€”",
          rut:       p.client?.rut ?? "â€”",
          creado:    p.createdAt?.toLocaleDateString("es-CL"),
          cotizaciones: p.quotes.map((q) => ({
            folio:   q.folio,
            tipo:    q.kind,
            estado:  q.status,
            fecha:   q.createdAt?.toLocaleDateString("es-CL"),
            vehiculos: q.vehicles.map((v) => `${v.cantidad}x ${v.marca} ${v.modelo}`).join(", "),
            totalNeto: q.vehicles.reduce((s, v) => s + (v.precioUnitarioNet || 0) * (v.cantidad || 1), 0)
              .toLocaleString("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 }),
          })),
        }));

        return JSON.stringify({ total: projects.length, cotizaciones: result });
      }

      case "get_fni_simulations": {
        const limit = Number(args.limit ?? 20);
        const where: any = {};
        if (args.estadoAprobacion) where.estadoAprobacion = args.estadoAprobacion;
        if (args.financiera)       where.financiera       = { contains: args.financiera, mode: "insensitive" };
        if (args.clientId) {
          where.quoteVehicle = {
            quote: { project: { clientId: args.clientId } },
          };
        }

        const sims = await prisma.creditSimulation.findMany({
          where,
          take: limit,
          orderBy: { updatedAt: "desc" },
          include: {
            quoteVehicle: {
              include: {
                quote: { include: { project: { include: { client: { select: { name: true } } } } } },
              },
            },
          },
        });

        // TambiÃ©n obtener las virtuales (incrustadas en calcConfig)
        const virtualWhere: any = { calcConfig: { not: undefined } };
        if (args.clientId) virtualWhere.quote = { project: { clientId: args.clientId } };
        const virtualVehicles = await prisma.quoteVehicle.findMany({
          where: virtualWhere,
          take: limit,
          include: { quote: { include: { project: { include: { client: { select: { name: true } } } } } } },
        });
        const virtuals = virtualVehicles
          .filter((v) => v.calcConfig && (v.calcConfig as any).fni)
          .filter((v) => {
            const fni = (v.calcConfig as any).fni;
            if (args.estadoAprobacion && fni.estadoAprobacion !== args.estadoAprobacion) return false;
            if (args.financiera && !fni.financiera?.toLowerCase().includes(args.financiera.toLowerCase())) return false;
            return true;
          })
          .map((v) => {
            const fni = (v.calcConfig as any).fni;
            const precio = (v.precioUnitarioNet || 0) * 1.19;
            return {
              tipo: "virtual (cotizaciÃ³n rÃ¡pida)",
              cliente: v.quote?.project?.client?.name ?? "â€”",
              folio:   v.quote?.folio ?? "â€”",
              financiera:       fni.financiera ?? "â€”",
              tipoCredito:      fni.tipoCredito ?? "â€”",
              estadoAprobacion: fni.estadoAprobacion ?? "En EvaluaciÃ³n",
              montoVehiculo:    precio.toLocaleString("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 }),
              pie:              (fni.pie ?? 0).toLocaleString("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 }),
              plazo:            `${fni.plazo ?? 0} meses`,
              valorCuota:       (fni.valorCuota ?? 0).toLocaleString("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 }),
            };
          });

        const fmt = (n: number) => n.toLocaleString("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 });
        const dbResult = sims.map((s) => ({
          tipo: "F&I completo",
          cliente:          s.quoteVehicle?.quote?.project?.client?.name ?? "â€”",
          folio:            s.quoteVehicle?.quote?.folio ?? "â€”",
          financiera:       s.financiera,
          tipoCredito:      s.tipoCredito,
          estadoAprobacion: s.estadoAprobacion,
          montoSolicitado:  fmt(s.montoSolicitado),
          pie:              fmt(s.pie),
          plazo:            `${s.plazo} meses`,
          tasaInteres:      `${s.tasaInteres}%`,
          valorCuota:       fmt(s.valorCuota),
          cae:              s.cae ? `${s.cae}%` : "N/A",
          incluyeSeguro:    s.incluyeSeguro ? "SÃ­" : "No",
          actualizadoEl:    s.updatedAt?.toLocaleDateString("es-CL"),
        }));

        const all = [...dbResult, ...virtuals];
        if (!all.length) return "No encontrÃ© simulaciones de crÃ©dito F&I con esos filtros.";
        return JSON.stringify({ total: all.length, simulaciones: all });
      }

      case "generate_excel_report": {
        try {
          const ws = XLSX.utils.json_to_sheet(args.data);
          const wb = XLSX.utils.book_new();
          XLSX.utils.book_append_sheet(wb, ws, "Reporte");
          const base64 = XLSX.write(wb, { type: "base64", bookType: "xlsx" });
          const safeFilename = args.filename ? args.filename.replace(/[^a-zA-Z0-9.\-_]/g, "_") : "Reporte.xlsx";
          outAppendedUI.push(`\n\n[[EXCEL_DOWNLOAD::${safeFilename}::${base64}]]`);
          return `Archivo generado exitosamente. Dile al usuario que puede descargar el reporte usando el botón que aparece abajo. NO uses formatos de markdown ni intentes crear enlaces.`;
        } catch (e: any) {
          return `Error al generar Excel: ${e.message}`;
        }
      }

      default:
        return `Herramienta "${name}" no disponible.`;
    }
  } catch (err: any) {
    console.error(`Tool "${name}" error:`, err?.message);
    return `No pude completar "${name}": ${err?.message ?? "error desconocido"}.`;
  }
}

// â”€â”€ OpenRouter helper â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
const PRIMARY_MODEL  = "openai/gpt-4o-mini";
const FALLBACK_MODEL = "google/gemini-2.5-flash";

async function callOpenRouter(apiKey: string, model: string, messages: any[]): Promise<Response> {
  return fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization:  `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "HTTP-Referer": "https://pompeyo.vercel.app",
      "X-Title":      "CRM Pompeyo AutonIA",
    },
    body: JSON.stringify({
      model,
      messages,
      tools:       TOOLS,
      tool_choice: "auto",
      max_tokens:  1500,
      temperature: 0.3,
    }),
  });
}

async function callModel(apiKey: string, messages: any[]): Promise<any> {
  try {
    let res = await callOpenRouter(apiKey, PRIMARY_MODEL, messages);
    if (!res.ok) {
      const text = await res.text();
      console.warn(`OpenRouter ${PRIMARY_MODEL} error ${res.status}: ${text} â€” usando fallback`);
      res = await callOpenRouter(apiKey, FALLBACK_MODEL, messages);
    }
    if (!res.ok) {
      const text = await res.text();
      console.error(`OpenRouter fallback error ${res.status}:`, text);
      return { error: { message: `Error del modelo (${res.status})` } };
    }
    return res.json();
  } catch (err: any) {
    console.error("callModel network error:", err?.message);
    return { error: { message: "Error de conexiÃ³n con el modelo" } };
  }
}

// â”€â”€ Main handler â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
export async function POST(request: NextRequest) {
  try {
    const apiKey = process.env.OPENROUTER_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: "OPENROUTER_API_KEY no configurada." }, { status: 503 });
    }

    const body = await request.json();
    const { message, userName, userRole, userId, currentPage, history } = body;

    if (!message?.trim()) {
      return NextResponse.json({ error: "Mensaje vacÃ­o" }, { status: 400 });
    }

    const context = `Contexto: Usuario "${userName ?? "Desconocido"}", rol "${userRole ?? "Vendedor"}", ID "${userId ?? ""}", pÃ¡gina "${currentPage ?? "/"}"`;

    const messages: any[] = [
      { role: "system", content: `${SYSTEM_PROMPT}\n\n${context}` },
    ];

    if (Array.isArray(history)) {
      for (const h of history) {
        if (h?.role === "user" || h?.role === "assistant") {
          messages.push({ role: h.role, content: String(h.content ?? "") });
        }
      }
    }
    messages.push({ role: "user", content: message.trim() });

    // â”€â”€ Tool calling loop (mÃ¡x 6 iteraciones) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
    let data = await callModel(apiKey, messages);

    if (data?.error) {
      return NextResponse.json({ error: data.error.message ?? "Error del modelo" }, { status: 500 });
    }

    let iterations = 0;
    let finalAppendedUI = "";
    while (
      data?.choices?.[0]?.finish_reason === "tool_calls" &&
      Array.isArray(data.choices[0].message?.tool_calls) &&
      data.choices[0].message.tool_calls.length > 0 &&
      iterations < 6
    ) {
      const assistantMsg = data.choices[0].message;
      messages.push(assistantMsg);

      for (const tc of assistantMsg.tool_calls) {
        let toolArgs: Record<string, any> = {};
        try { toolArgs = JSON.parse(tc?.function?.arguments ?? "{}"); } catch { /* mantener {} */ }

        const outUI: string[] = [];
        const result = await executeTool(
          tc?.function?.name ?? "",
          toolArgs,
          userId ?? "",
          userRole ?? "Vendedor",
          outUI
        );

        if (outUI.length > 0) {
          finalAppendedUI += outUI.join("\n");
        }

        messages.push({ role: "tool", tool_call_id: tc.id, content: result });
      }

      data = await callModel(apiKey, messages);
      if (data?.error) {
        return NextResponse.json({ error: data.error.message ?? "Error del modelo" }, { status: 500 });
      }
      iterations++;
    }

    let reply = data?.choices?.[0]?.message?.content;
    if (!reply) {
      return NextResponse.json({ error: "El modelo no generÃ³ una respuesta." }, { status: 500 });
    }

    reply += finalAppendedUI;

    return NextResponse.json({ reply });
  } catch (err: any) {
    console.error("POST /api/chat error:", err?.message);
    return NextResponse.json({ error: `Error interno: ${err?.message ?? "desconocido"}` }, { status: 500 });
  }
}



