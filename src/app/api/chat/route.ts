import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// ── System prompt ─────────────────────────────────────────────────────────────
const SYSTEM_PROMPT = `Eres AutonIA, el asistente digital del CRM Pompeyo Carrasco Empresas y Flotas.

FORMA DE RESPONDER: Responde siempre en texto plano y natural, como si conversaras con la persona. Nunca uses asteriscos, numerales con formato, guiones de lista, corchetes ni ningún otro símbolo de markdown. Sé directo, amable y conciso.

ACCESO A DATOS: Tienes acceso completo y en tiempo real a toda la base de datos del CRM. Úsalo siempre que el usuario pregunte por cualquier dato. Nunca inventes datos ni digas que no tienes acceso a algo sin haberlo buscado primero.

FLUJO OBLIGATORIO:
- Si el usuario menciona una empresa por nombre o RUT, primero usa search_clients para obtener el ID real, luego usa ese ID en las demás herramientas.
- Para agendar cualquier gestión, siempre obtén el clientId antes con search_clients.
- Para buscar un contacto específico (WhatsApp, email, teléfono), usa search_contacts.

DESPUÉS DE ACTUAR: Cuando completes una acción, confirma brevemente con los datos reales (empresa, fecha, tipo).

Datos del sistema:
- Tramos de flota: Tramo 1 (1 a 5 vehículos), Tramo 2 (6 a 98 vehículos), Grandes Cuentas (99 o más).
- Marcas: Peugeot, Citroën, Opel, Leapmotor, RAM, Jeep, FIAT.
- Etapas de negocio: PROSPECTO (Nuevos Clientes Ingresados), REUNION_REALIZADA (Clientes Contactados), COTIZACION_ENVIADA (Cotizaciones Generadas), ORDEN_COMPRA (Ventas), FRACASADO (Perdidas).
- Tipos de gestión: Reunión Terreno, Reunión Sucursal, Reunión OnLine, Llamada/WP/Mail, Otro.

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
      description: "Obtiene ficha completa de un cliente: datos generales, contactos con teléfonos y WhatsApp, agenda pendiente, oportunidades activas.",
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
      description: "Busca contactos en toda la base de clientes por nombre, email o teléfono. Útil para encontrar el WhatsApp o datos de contacto de una persona específica.",
      parameters: {
        type: "object",
        properties: {
          query: { type: "string", description: "Nombre del contacto, email o número de teléfono" },
        },
        required: ["query"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_agenda",
      description: "Obtiene la agenda y gestiones del usuario o de un cliente específico. Incluye IDs para poder actualizar el estado.",
      parameters: {
        type: "object",
        properties: {
          clientId: { type: "string", description: "ID del cliente (opcional, para filtrar por cliente)" },
          status:   { type: "string", description: "pendiente, completada o cancelada. Por defecto: pendiente" },
          limit:    { type: "number", description: "Máximo de resultados (por defecto 15)" },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "update_schedule_item",
      description: "Marca una gestión/tarea como completada o cancelada usando su ID. Obtén el ID primero con get_agenda.",
      parameters: {
        type: "object",
        properties: {
          scheduleItemId: { type: "string", description: "ID de la gestión a actualizar" },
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
          limit: { type: "number", description: "Máximo de resultados (por defecto 15)" },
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
          description: { type: "string", description: "Descripción del negocio (ej: '5 Berlingo electricos para renovación flota')" },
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
      description: "Obtiene las minutas de reunión de un cliente, con resumen, acuerdos y próximos pasos.",
      parameters: {
        type: "object",
        properties: {
          clientId: { type: "string", description: "ID del cliente" },
          limit:    { type: "number", description: "Máximo de resultados (por defecto 5)" },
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
      description: "Agenda una llamada, reunión, WhatsApp u otra gestión para un cliente. Obtén el clientId con search_clients primero.",
      parameters: {
        type: "object",
        properties: {
          clientId:    { type: "string", description: "ID del cliente" },
          type:        { type: "string", description: "Llamada, Reunión en Piso, Reunión en Terreno, WhatsApp, Correo, Visita Técnica" },
          date:        { type: "string", description: "Fecha en formato YYYY-MM-DD" },
          time:        { type: "string", description: "Hora en formato HH:mm (opcional)" },
          description: { type: "string", description: "Motivo o descripción de la gestión" },
        },
        required: ["clientId", "type", "date", "description"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "register_interaction",
      description: "Registra en el historial del cliente una interacción ya realizada (llamada hecha, correo enviado, etc.).",
      parameters: {
        type: "object",
        properties: {
          clientId:    { type: "string", description: "ID del cliente" },
          type:        { type: "string", description: "Llamada, Correo, WhatsApp, Reunión, Nota" },
          description: { type: "string", description: "Descripción de lo que ocurrió" },
        },
        required: ["clientId", "type", "description"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "search_price_list",
      description: "Busca el precio de un vehículo en la lista de precios del CRM. Úsalo cuando pregunten por precio, valor, costo o tarifa de cualquier vehículo.",
      parameters: {
        type: "object",
        properties: {
          version: { type: "string", description: "Nombre del modelo o versión (ej: 'Berlingo', 'C3 AIRCROSS', '208')" },
          marca:   { type: "string", description: "Marca del vehículo (ej: 'Citroen', 'Peugeot'). Opcional." },
        },
        required: ["version"],
      },
    },
  },
];

// ── Tool execution ─────────────────────────────────────────────────────────────
async function executeTool(
  name: string,
  args: Record<string, any>,
  userId: string,
  userRole: string,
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
        if (!clientId) return "Se requiere un clientId válido.";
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
        if (!q) return "Necesito un nombre, email o teléfono para buscar.";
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
        if (!scheduleItemId) return "Se requiere el ID de la gestión.";
        if (!["completada", "cancelada"].includes(status)) return "El estado debe ser 'completada' o 'cancelada'.";

        const item = await prisma.scheduleItem.findUnique({
          where: { id: scheduleItemId },
          select: { type: true, date: true, client: { select: { name: true } } },
        });
        if (!item) return "Gestión no encontrada con ese ID.";

        await prisma.scheduleItem.update({
          where: { id: scheduleItemId },
          data: {
            status,
            ...(status === "completada" ? { completedAt: new Date() } : {}),
          },
        });
        return `Marqué la ${item.type} del ${item.date} para ${item.client?.name ?? "el cliente"} como ${status}.`;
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
        if (!clientId || !description) return "Se requiere clientId y descripción del negocio.";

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
        return `Creé un nuevo negocio para ${client.name}: "${description}", etapa ${args.stage ?? "PROSPECTO"}, monto $${(Number(args.amount) || 0).toLocaleString("es-CL")}.`;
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
        if (!clientId || !date || !description) return "Faltan datos: clientId, fecha y descripción son requeridos.";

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
        return `Agendé una ${type} para ${client.name} el ${date}${args.time ? ` a las ${args.time}` : ""}. Descripción: ${description}.`;
      }

      case "register_interaction": {
        const clientId    = String(args.clientId ?? "").trim();
        const type        = String(args.type ?? "Nota");
        const description = String(args.description ?? "").trim();
        if (!clientId || !description) return "Faltan datos: clientId y descripción son requeridos.";
        if (!userId) return "No se puede registrar sin usuario autenticado.";

        const client = await prisma.client.findUnique({ where: { id: clientId }, select: { name: true } });
        if (!client) return "Cliente no encontrado.";

        await prisma.activity.create({
          data: { clientId, userId, type, description, date: new Date() },
        });
        return `Registré la interacción en el historial de ${client.name}: ${type} — ${description}.`;
      }

      case "search_price_list": {
        const version = String(args.version ?? "").trim();
        if (!version) return "Necesito el nombre del modelo o versión del vehículo.";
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
        if (!entry) return `No encontré precios para "${version}" en la lista de precios.`;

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

      default:
        return `Herramienta "${name}" no disponible.`;
    }
  } catch (err: any) {
    console.error(`Tool "${name}" error:`, err?.message);
    return `No pude completar "${name}": ${err?.message ?? "error desconocido"}.`;
  }
}

// ── OpenRouter helper ──────────────────────────────────────────────────────────
const PRIMARY_MODEL  = "openai/gpt-oss-120b:free";
const FALLBACK_MODEL = "meta-llama/llama-3.3-70b-instruct:free";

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
      console.warn(`OpenRouter ${PRIMARY_MODEL} error ${res.status}: ${text} — usando fallback`);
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
    return { error: { message: "Error de conexión con el modelo" } };
  }
}

// ── Main handler ───────────────────────────────────────────────────────────────
export async function POST(request: NextRequest) {
  try {
    const apiKey = process.env.OPENROUTER_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: "OPENROUTER_API_KEY no configurada." }, { status: 503 });
    }

    const body = await request.json();
    const { message, userName, userRole, userId, currentPage, history } = body;

    if (!message?.trim()) {
      return NextResponse.json({ error: "Mensaje vacío" }, { status: 400 });
    }

    const context = `Contexto: Usuario "${userName ?? "Desconocido"}", rol "${userRole ?? "Vendedor"}", ID "${userId ?? ""}", página "${currentPage ?? "/"}"`;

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

    // ── Tool calling loop (máx 6 iteraciones) ─────────────────────────────────
    let data = await callModel(apiKey, messages);

    if (data?.error) {
      return NextResponse.json({ error: data.error.message ?? "Error del modelo" }, { status: 500 });
    }

    let iterations = 0;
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

        const result = await executeTool(
          tc?.function?.name ?? "",
          toolArgs,
          userId ?? "",
          userRole ?? "Vendedor",
        );

        messages.push({ role: "tool", tool_call_id: tc.id, content: result });
      }

      data = await callModel(apiKey, messages);
      if (data?.error) {
        return NextResponse.json({ error: data.error.message ?? "Error del modelo" }, { status: 500 });
      }
      iterations++;
    }

    const reply = data?.choices?.[0]?.message?.content;
    if (!reply) {
      return NextResponse.json({ error: "El modelo no generó una respuesta." }, { status: 500 });
    }

    return NextResponse.json({ reply });
  } catch (err: any) {
    console.error("POST /api/chat error:", err?.message);
    return NextResponse.json({ error: `Error interno: ${err?.message ?? "desconocido"}` }, { status: 500 });
  }
}
