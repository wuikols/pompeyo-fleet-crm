import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// ── System prompt ────────────────────────────────────────────────────────────
const SYSTEM_PROMPT = `Eres AutonIA, el asistente digital inteligente del CRM Pompeyo Carrasco Empresas y Flotas.

Tienes acceso REAL y en tiempo real a toda la información del CRM mediante herramientas (tools). Úsalas siempre que el usuario pregunte por datos, empresas, tareas, cotizaciones o quiera realizar una acción.

**REGLAS CRÍTICAS:**
- Antes de responder sobre clientes, agenda, negocios o cotizaciones, SIEMPRE usa la herramienta correspondiente para obtener datos reales.
- Si el usuario menciona una empresa por nombre o RUT, usa search_clients primero y luego get_client_details con el ID obtenido.
- Para agendar: obtén el clientId con search_clients primero.
- Cuando ejecutes una acción (agendar, registrar), confirma al usuario con los detalles de lo que hiciste.
- Si no encuentras datos, dilo claramente en lugar de inventar.

**Módulos del CRM:**
- Clientes: directorio de empresas B2B con ficha completa
- Negocios: pipeline de oportunidades (PROSPECTO → ORDEN_COMPRA)
- Cotizaciones: proyectos COT-AAAA-NNNN (preliminar + final)
- Agenda: gestiones y tareas asignadas a ejecutivos
- Reportes: solo para Administrador y Jefatura

**Tramos de flota:** Tramo 1 (1-5 veh), Tramo 2 (6-98 veh), Tramo 3 - Grandes Cuentas (99+ veh)

**Vehículos que comercializamos:** Peugeot, Citroën, Opel, Leapmotor, RAM, Jeep, FIAT

Responde siempre en español, de forma clara y concisa.`;

// ── Tool definitions ──────────────────────────────────────────────────────────
const TOOLS = [
  {
    type: "function",
    function: {
      name: "search_clients",
      description: "Busca clientes en el CRM por nombre, RUT o industria. Devuelve lista con IDs para usar en otras herramientas.",
      parameters: {
        type: "object",
        properties: {
          query: { type: "string", description: "Nombre de empresa, RUT (con o sin puntos) o industria a buscar" },
        },
        required: ["query"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_client_details",
      description: "Obtiene datos completos de un cliente: contactos, agenda pendiente, oportunidades activas, vendedor asignado.",
      parameters: {
        type: "object",
        properties: {
          clientId: { type: "string", description: "ID único del cliente obtenido de search_clients" },
        },
        required: ["clientId"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_agenda",
      description: "Obtiene la agenda y tareas pendientes. Puede filtrar por estado o cliente específico.",
      parameters: {
        type: "object",
        properties: {
          clientId: { type: "string", description: "ID del cliente para ver su agenda específica (opcional)" },
          status:   { type: "string", description: "Estado: pendiente, completada, cancelada. Por defecto: pendiente" },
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
          stage: { type: "string", description: "Etapa: PROSPECTO, REUNION_REALIZADA, COTIZACION_ENVIADA, NEGOCIACION, ORDEN_COMPRA, FRACASADO (opcional)" },
          limit: { type: "number", description: "Máximo de resultados (por defecto 15)" },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_dashboard_summary",
      description: "Obtiene un resumen general del CRM: total clientes, tareas pendientes, negocios activos.",
      parameters: { type: "object", properties: {} },
    },
  },
  {
    type: "function",
    function: {
      name: "schedule_activity",
      description: "Agenda una llamada, reunión u otra gestión para un cliente. Usa search_clients primero si solo tienes el nombre.",
      parameters: {
        type: "object",
        properties: {
          clientId:    { type: "string", description: "ID del cliente" },
          type:        { type: "string", description: "Tipo de gestión: Llamada, Reunión en Piso, Reunión en Terreno, WhatsApp, Correo, Visita Técnica" },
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
          type:        { type: "string", description: "Tipo: Llamada, Correo, WhatsApp, Reunión, Nota" },
          description: { type: "string", description: "Descripción detallada de la interacción" },
        },
        required: ["clientId", "type", "description"],
      },
    },
  },
];

// ── Tool execution ─────────────────────────────────────────────────────────────
async function executeTool(
  name: string,
  args: Record<string, any>,
  userId: string,
  userRole: string
): Promise<string> {
  try {
    switch (name) {

      case "search_clients": {
        const q = String(args.query || "").trim();
        const normalized = q.replace(/[.\-]/g, "").toUpperCase();
        const clients = await prisma.client.findMany({
          where: {
            OR: [
              { name: { contains: q.toUpperCase() } },
              { rut: { contains: normalized } },
              { industry: { contains: q, mode: "insensitive" } },
            ],
          },
          include: { creator: { select: { name: true } } },
          take: 8,
          orderBy: { name: "asc" },
        });
        if (clients.length === 0) return `No se encontraron clientes con el criterio: "${q}"`;
        return JSON.stringify(
          clients.map((c) => ({
            id: c.id,
            nombre: c.name,
            rut: c.rut ?? "Sin RUT",
            industria: c.industry,
            tramo: c.fleetSize,
            vehiculos: c.vehicles ?? 0,
            estado: c.status,
            vendedor: c.creator?.name ?? "Sin asignar",
          }))
        );
      }

      case "get_client_details": {
        const client = await prisma.client.findUnique({
          where: { id: String(args.clientId) },
          include: {
            contacts: { orderBy: { isPrimary: "desc" } },
            creator:  { select: { name: true, email: true, phone: true } },
            scheduleItems: {
              where: { status: "pendiente" },
              orderBy: { date: "asc" },
              take: 5,
            },
            opportunities: {
              where: { stage: { not: "FRACASADO" } },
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
          emailVendedor: client.creator?.email,
          contactos: client.contacts.map((c) => ({
            nombre: c.name,
            cargo: c.role,
            email: c.email,
            telefono: c.phone,
            telefono2: c.phone2,
            principal: c.isPrimary,
          })),
          tareasPendientes: client.scheduleItems.map((s) => ({
            tipo: s.type,
            fecha: s.date,
            hora: s.time,
            descripcion: s.description,
          })),
          negocios: client.opportunities.map((o) => ({
            etapa: o.stage,
            monto: o.amount,
            probabilidad: o.probability,
            descripcion: o.description,
          })),
        });
      }

      case "get_agenda": {
        const where: Record<string, any> = {
          status: String(args.status || "pendiente"),
        };
        if (userRole === "Vendedor") where.assigneeId = userId;
        if (args.clientId) where.clientId = String(args.clientId);

        const items = await prisma.scheduleItem.findMany({
          where,
          include: { client: { select: { name: true, rut: true } } },
          orderBy: [{ date: "asc" }, { createdAt: "desc" }],
          take: Number(args.limit) || 15,
        });
        if (items.length === 0) return "No hay gestiones con ese criterio.";
        return JSON.stringify(
          items.map((i) => ({
            id: i.id,
            tipo: i.type,
            fecha: i.date,
            hora: i.time ?? "Sin hora",
            cliente: i.client.name,
            descripcion: i.description,
            estado: i.status,
          }))
        );
      }

      case "get_pipeline": {
        const where: Record<string, any> = {};
        if (args.stage) where.stage = String(args.stage);
        if (userRole === "Vendedor") where.assigneeId = userId;
        where.stage = where.stage ?? { not: "FRACASADO" };

        const opps = await prisma.opportunity.findMany({
          where,
          include: {
            client:   { select: { name: true } },
            assignee: { select: { name: true } },
          },
          orderBy: { createdAt: "desc" },
          take: Number(args.limit) || 15,
        });
        if (opps.length === 0) return "No hay oportunidades con ese criterio.";

        const STAGE_LABEL: Record<string, string> = {
          PROSPECTO: "Generación de Oportunidad",
          REUNION_REALIZADA: "Contacto y Calificación",
          COTIZACION_ENVIADA: "En Cotización",
          NEGOCIACION: "Negociación",
          ORDEN_COMPRA: "Orden de Compra",
          FRACASADO: "Fracasado",
        };
        return JSON.stringify(
          opps.map((o) => ({
            empresa: o.client?.name ?? o.companyName ?? "Sin empresa",
            etapa: STAGE_LABEL[o.stage] ?? o.stage,
            monto: o.amount > 0 ? `$${o.amount.toLocaleString("es-CL")}` : "Sin monto",
            probabilidad: `${o.probability}%`,
            descripcion: o.description ?? "",
            asignado: o.assignee?.name ?? "Sin asignar",
          }))
        );
      }

      case "get_dashboard_summary": {
        const isManager = userRole === "Administrador" || userRole === "Jefatura";
        const [totalClients, pendingTasks, activeOpps, wonOpps] = await Promise.all([
          prisma.client.count({ where: isManager ? {} : { creatorId: userId } }),
          prisma.scheduleItem.count({
            where: { status: "pendiente", ...(userRole === "Vendedor" ? { assigneeId: userId } : {}) },
          }),
          prisma.opportunity.count({
            where: { stage: { notIn: ["ORDEN_COMPRA", "FRACASADO"] }, ...(userRole === "Vendedor" ? { assigneeId: userId } : {}) },
          }),
          prisma.opportunity.count({ where: { stage: "ORDEN_COMPRA" } }),
        ]);
        return JSON.stringify({ totalClientes: totalClients, tareasPendientes: pendingTasks, negociosActivos: activeOpps, negociosCerrados: wonOpps });
      }

      case "schedule_activity": {
        const actor = await prisma.user.findUnique({
          where: { id: userId },
          select: { name: true, role: true },
        });
        const item = await prisma.scheduleItem.create({
          data: {
            clientId:      String(args.clientId),
            type:          String(args.type || "Llamada"),
            date:          String(args.date),
            time:          args.time ? String(args.time) : null,
            description:   String(args.description),
            createdBy:     actor?.name ?? "AutonIA",
            createdById:   userId,
            createdByRole: actor?.role ?? "Vendedor",
            status:        "pendiente",
          },
        });
        const client = await prisma.client.findUnique({
          where: { id: String(args.clientId) },
          select: { name: true },
        });
        return `✅ Gestión agendada: ${args.type} para **${client?.name}** el ${args.date}${args.time ? ` a las ${args.time}` : ""}. Motivo: "${args.description}". ID: ${item.id}`;
      }

      case "register_interaction": {
        const actor = await prisma.user.findUnique({
          where: { id: userId },
          select: { name: true },
        });
        const activity = await prisma.activity.create({
          data: {
            clientId:    String(args.clientId),
            userId,
            type:        String(args.type || "Nota"),
            description: String(args.description),
            date:        new Date(),
          },
        });
        const client = await prisma.client.findUnique({
          where: { id: String(args.clientId) },
          select: { name: true },
        });
        return `✅ Interacción registrada en historial de **${client?.name}**: ${args.type} — "${args.description}". ID: ${activity.id}`;
      }

      default:
        return `Herramienta "${name}" no reconocida.`;
    }
  } catch (e: any) {
    console.error(`Tool "${name}" error:`, e?.message);
    return `Error al ejecutar "${name}": ${e?.message ?? "desconocido"}`;
  }
}

// ── OpenRouter call helper ────────────────────────────────────────────────────
async function callModel(apiKey: string, messages: any[]): Promise<any> {
  const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization:  `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "HTTP-Referer": "https://pompeyo.vercel.app",
      "X-Title":      "CRM Pompeyo AutonIA",
    },
    body: JSON.stringify({
      model:      "deepseek/deepseek-chat",
      messages,
      tools:      TOOLS,
      tool_choice: "auto",
      max_tokens: 1500,
    }),
  });
  return res.json();
}

// ── Main handler ──────────────────────────────────────────────────────────────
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

    const contextNote = `[Usuario: ${userName || "Desconocido"} | Rol: ${userRole || "Vendedor"} | ID: ${userId || "?"} | Página: ${currentPage || "/"}]`;

    const messages: any[] = [
      { role: "system", content: SYSTEM_PROMPT + "\n\n" + contextNote },
    ];

    if (Array.isArray(history)) {
      for (const h of history) {
        if (h.role === "user" || h.role === "assistant") {
          messages.push({ role: h.role, content: h.content });
        }
      }
    }
    messages.push({ role: "user", content: message.trim() });

    // ── Tool calling loop (máx 6 iteraciones) ────────────────────────────────
    let data = await callModel(apiKey, messages);

    if (!data?.choices?.[0]) {
      const errMsg = data?.error?.message ?? "Error al conectar con el modelo.";
      return NextResponse.json({ error: errMsg }, { status: 500 });
    }

    let iterations = 0;
    while (data.choices[0].finish_reason === "tool_calls" && iterations < 6) {
      const assistantMsg = data.choices[0].message;
      messages.push(assistantMsg);

      const toolCalls = assistantMsg.tool_calls ?? [];
      for (const tc of toolCalls) {
        let toolArgs: Record<string, any> = {};
        try { toolArgs = JSON.parse(tc.function.arguments || "{}"); } catch {}

        const result = await executeTool(
          tc.function.name,
          toolArgs,
          userId || "",
          userRole || "Vendedor"
        );

        messages.push({
          role:         "tool",
          tool_call_id: tc.id,
          content:      result,
        });
      }

      data = await callModel(apiKey, messages);
      iterations++;
    }

    const reply = data?.choices?.[0]?.message?.content ?? "No pude generar una respuesta.";
    return NextResponse.json({ reply });
  } catch (error: any) {
    console.error("Error /api/chat:", error?.message ?? error);
    return NextResponse.json({ error: `Error: ${error?.message ?? "desconocido"}` }, { status: 500 });
  }
}
