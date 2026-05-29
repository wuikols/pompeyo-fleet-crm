import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// ── System prompt — SIN markdown para que el modelo no use símbolos ───────────
const SYSTEM_PROMPT = `Eres AutonIA, el asistente digital del CRM Pompeyo Carrasco Empresas y Flotas.

FORMA DE RESPONDER: Responde siempre en texto plano y natural, como si conversaras con la persona. Nunca uses símbolos como asteriscos, numerales, guiones con formato, corchetes, ni ningún otro elemento de markdown. Sé directo, amable y conciso.

ACCESO A DATOS: Tienes herramientas para consultar y actuar en tiempo real sobre la base de datos del CRM. Úsalas siempre que el usuario pregunte por clientes, agenda, negocios o quiera realizar una acción. Nunca inventes datos.

FLUJO OBLIGATORIO: Si el usuario menciona una empresa por nombre o RUT, primero busca con search_clients para obtener el ID real, luego usa ese ID en otras herramientas. Para agendar, siempre obtén el clientId antes.

DESPUÉS DE ACTUAR: Cuando completes una acción como agendar o registrar, confirma brevemente qué hiciste con los datos reales (empresa, fecha, tipo de gestión).

Información del sistema:
- Tramos de flota: Tramo 1 (1 a 5 vehículos), Tramo 2 (6 a 98 vehículos), Tramo 3 - Grandes Cuentas (99 o más).
- Vehículos que comercializamos: Peugeot, Citroën, Opel, Leapmotor, RAM, Jeep, FIAT.
- Etapas de negocio: Generación de Oportunidad, Contacto y Calificación, En Cotización, Negociación, Orden de Compra.

Responde siempre en español.`;

// ── Tool definitions ───────────────────────────────────────────────────────────
const TOOLS = [
  {
    type: "function",
    function: {
      name: "search_clients",
      description: "Busca clientes en el CRM por nombre, RUT o industria. Devuelve lista con IDs.",
      parameters: {
        type: "object",
        properties: {
          query: { type: "string", description: "Nombre de empresa, RUT (con o sin puntos) o industria" },
        },
        required: ["query"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_client_details",
      description: "Obtiene datos completos de un cliente: contactos, agenda pendiente, oportunidades activas.",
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
      name: "get_agenda",
      description: "Obtiene la agenda y tareas pendientes del usuario o de un cliente.",
      parameters: {
        type: "object",
        properties: {
          clientId: { type: "string", description: "ID del cliente (opcional)" },
          status:   { type: "string", description: "pendiente, completada o cancelada. Por defecto: pendiente" },
          limit:    { type: "number", description: "Máximo de resultados (por defecto 15)" },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_pipeline",
      description: "Obtiene oportunidades de negocios del pipeline comercial.",
      parameters: {
        type: "object",
        properties: {
          stage: { type: "string", description: "Etapa opcional: PROSPECTO, REUNION_REALIZADA, COTIZACION_ENVIADA, NEGOCIACION, ORDEN_COMPRA" },
          limit: { type: "number", description: "Máximo de resultados (por defecto 15)" },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_dashboard_summary",
      description: "Obtiene resumen general: total clientes, tareas pendientes, negocios activos.",
      parameters: { type: "object", properties: {} },
    },
  },
  {
    type: "function",
    function: {
      name: "schedule_activity",
      description: "Agenda una llamada, reunión u otra gestión para un cliente. Obtén el clientId con search_clients primero.",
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
      description: "Registra en el historial del cliente una interacción ya realizada.",
      parameters: {
        type: "object",
        properties: {
          clientId:    { type: "string", description: "ID del cliente" },
          type:        { type: "string", description: "Llamada, Correo, WhatsApp, Reunión, Nota" },
          description: { type: "string", description: "Descripción de la interacción" },
        },
        required: ["clientId", "type", "description"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "search_price_list",
      description: "Busca el precio de un vehículo en la lista de precios del CRM por modelo/versión y opcionalmente por marca. Usa esto cuando pregunten por el precio, valor, costo o tarifa de un vehículo.",
      parameters: {
        type: "object",
        properties: {
          version: { type: "string", description: "Nombre del modelo o versión del vehículo (ej: 'Berlingo', 'C3 AIRCROSS', 'Jumpy')" },
          marca:   { type: "string", description: "Marca del vehículo (ej: 'Citroen', 'Peugeot', 'Opel'). Opcional." },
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
            region: true, status: true, address: true,
            creator: { select: { name: true, email: true, phone: true } },
            contacts: {
              select: { name: true, role: true, email: true, phone: true, phone2: true, isPrimary: true },
              orderBy: { isPrimary: "desc" },
            },
            scheduleItems: {
              where: { status: "pendiente" },
              select: { type: true, date: true, time: true, description: true },
              orderBy: { date: "asc" },
              take: 5,
            },
            opportunities: {
              where: { stage: { notIn: ["FRACASADO"] } },
              select: { stage: true, amount: true, probability: true, description: true },
              orderBy: { createdAt: "desc" },
              take: 5,
            },
          },
        });
        if (!client) return "Cliente no encontrado.";
        return JSON.stringify({
          id: client.id,
          nombre: client.name,
          rut: client.rut,
          industria: client.industry,
          tamano: client.size,
          tramo: client.fleetSize,
          vehiculos: client.vehicles,
          region: client.region,
          estado: client.status,
          vendedor: client.creator?.name,
          contactos: client.contacts.map(c => ({
            nombre: c.name, cargo: c.role,
            email: c.email, telefono: c.phone,
            telefono2: c.phone2, principal: c.isPrimary,
          })),
          tareasPendientes: client.scheduleItems.map(s => ({
            tipo: s.type, fecha: s.date, hora: s.time, descripcion: s.description,
          })),
          negocios: client.opportunities.map(o => ({
            etapa: o.stage, monto: o.amount,
            probabilidad: `${o.probability}%`, descripcion: o.description,
          })),
        });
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
            description: true, status: true,
            client: { select: { name: true } },
          },
          orderBy: [{ date: "asc" }, { createdAt: "desc" }],
          take: Number(args.limit) || 15,
        });
        if (!items.length) return "No hay gestiones con ese criterio.";
        return JSON.stringify(items.map(i => ({
          tipo: i.type,
          fecha: i.date,
          hora: i.time ?? "Sin hora",
          cliente: i.client?.name ?? "Sin cliente",
          descripcion: i.description,
          estado: i.status,
        })));
      }

      case "get_pipeline": {
        const where: Record<string, any> = {
          stage: args.stage ? String(args.stage) : { notIn: ["FRACASADO", "ORDEN_COMPRA"] },
        };
        if (userRole === "Vendedor" && userId) where.assigneeId = userId;

        const opps = await prisma.opportunity.findMany({
          where,
          select: {
            stage: true, amount: true, probability: true,
            description: true, companyName: true,
            client:   { select: { name: true } },
            assignee: { select: { name: true } },
          },
          orderBy: { createdAt: "desc" },
          take: Number(args.limit) || 15,
        });
        if (!opps.length) return "No hay oportunidades con ese criterio.";

        const STAGE: Record<string, string> = {
          PROSPECTO: "Generación de Oportunidad",
          REUNION_REALIZADA: "Contacto y Calificación",
          COTIZACION_ENVIADA: "En Cotización",
          NEGOCIACION: "Negociación",
          ORDEN_COMPRA: "Orden de Compra",
        };
        return JSON.stringify(opps.map(o => ({
          empresa: o.client?.name ?? o.companyName ?? "Sin empresa",
          etapa: STAGE[o.stage] ?? o.stage,
          monto: o.amount > 0 ? `$${o.amount.toLocaleString("es-CL")}` : "Sin monto",
          probabilidad: `${o.probability}%`,
          descripcion: o.description ?? "",
          asignado: o.assignee?.name ?? "Sin asignar",
        })));
      }

      case "get_dashboard_summary": {
        const isManager = userRole === "Administrador" || userRole === "Jefatura";
        const [totalClients, pendingTasks, activeOpps, wonOpps] = await Promise.all([
          prisma.client.count({ where: isManager ? {} : { creatorId: userId } }),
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
        ]);
        return JSON.stringify({
          totalClientes: totalClients,
          tareasPendientes: pendingTasks,
          negociosActivos: activeOpps,
          negociosCerrados: wonOpps,
        });
      }

      case "schedule_activity": {
        const clientId    = String(args.clientId ?? "").trim();
        const type        = String(args.type ?? "Llamada");
        const date        = String(args.date ?? "").trim();
        const description = String(args.description ?? "").trim();
        if (!clientId || !date || !description) return "Faltan datos para agendar: clientId, fecha y descripción son requeridos.";

        const [actor, client] = await Promise.all([
          prisma.user.findUnique({ where: { id: userId }, select: { name: true, role: true } }),
          prisma.client.findUnique({ where: { id: clientId }, select: { name: true } }),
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
            status:        "pendiente",
          },
        });
        return `Listo. Agendé una ${type} para ${client.name} el ${date}${args.time ? ` a las ${args.time}` : ""}. Descripción: ${description}.`;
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

        // 1. Coincidencia exacta
        let entry = await prisma.vehiclePriceList.findFirst({
          where: { version: { equals: version, mode: "insensitive" }, ...marcaFilter },
          orderBy,
        });

        // 2. Coincidencia parcial (contains)
        if (!entry) {
          entry = await prisma.vehiclePriceList.findFirst({
            where: { version: { contains: version, mode: "insensitive" }, ...marcaFilter },
            orderBy,
          });
        }

        // 3. Por tokens (palabras clave de 4+ caracteres)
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

        return JSON.stringify({
          marca:        entry.marca,
          version:      entry.version,
          precioConIva: fmt(entry.precioConIva),
          precioSinIva: fmt(entry.precioSinIva),
          tramo1:       `${entry.tramo1Pct}%`,
          tramo2:       `${entry.tramo2Pct}%`,
          grandesCuentas: `${entry.gcPct}%`,
          vigencia:     `${entry.mes}/${entry.anio}`,
        });
      }

      default:
        return `Herramienta "${name}" no disponible.`;
    }
  } catch (err: any) {
    console.error(`Tool "${name}" error:`, err?.message);
    return `No pude completar la operación "${name}": ${err?.message ?? "error desconocido"}.`;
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
      max_tokens:  1200,
      temperature: 0.4,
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

    // ── Tool calling loop (máx 5 iteraciones) ─────────────────────────────────
    let data = await callModel(apiKey, messages);

    if (data?.error) {
      return NextResponse.json({ error: data.error.message ?? "Error del modelo" }, { status: 500 });
    }

    let iterations = 0;
    while (
      data?.choices?.[0]?.finish_reason === "tool_calls" &&
      Array.isArray(data.choices[0].message?.tool_calls) &&
      data.choices[0].message.tool_calls.length > 0 &&
      iterations < 5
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
