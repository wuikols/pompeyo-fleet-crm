/**
 * WhatsApp Gateway — servidor Express independiente para Railway.
 *
 * Expone:
 *   GET  /status       → estado de la conexión (disconnected | qr | connected)
 *   POST /connect      → inicia el cliente y emite QR
 *   POST /disconnect   → cierra sesión
 *   GET  /health       → healthcheck para Railway
 *
 * Variables de entorno requeridas:
 *   DATABASE_URL       → Neon PostgreSQL (misma que el CRM)
 *   DIRECT_URL         → Neon direct connection (misma que el CRM)
 *   OPENROUTER_API_KEY → para respuestas IA (opcional pero recomendado)
 *   GATEWAY_SECRET     → clave secreta para proteger los endpoints (recomendado)
 *   PORT               → Railway lo inyecta automáticamente
 */

const express   = require("express");
const cors      = require("cors");
const QRCode    = require("qrcode");
const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();
const app    = express();
app.use(express.json());
app.use(cors());

// ── Auth middleware simple ────────────────────────────────────────────────────
// Si se define GATEWAY_SECRET, todas las rutas lo requieren en el header X-Gateway-Secret
app.use((req, res, next) => {
  const secret = process.env.GATEWAY_SECRET;
  if (!secret) return next(); // sin secret = abierto (solo para dev)
  if (req.path === "/health") return next();
  if (req.headers["x-gateway-secret"] !== secret) {
    return res.status(401).json({ error: "No autorizado" });
  }
  next();
});

// ── Estado en memoria ─────────────────────────────────────────────────────────
let waClient    = null;
let waStatus    = "disconnected"; // "disconnected" | "qr" | "connected"
let waQr        = null;           // data URL del QR
let waPhone     = null;           // número conectado
let starting    = false;

// ── Helpers de festivos y horario (equivalente a businessHours.ts) ────────────
const CHILE_HOLIDAYS = [
  "2026-01-01","2026-04-03","2026-04-04","2026-05-01","2026-05-21",
  "2026-06-20","2026-06-29","2026-07-16","2026-08-15","2026-09-18",
  "2026-09-19","2026-10-12","2026-10-31","2026-11-01","2026-12-08","2026-12-25",
];

function shouldIaRespond() {
  const chileOffset = -3 * 60;
  const utcMs = Date.now() + (new Date().getTimezoneOffset()) * 60_000;
  const d = new Date(utcMs + chileOffset * 60_000);
  const iso = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
  if (CHILE_HOLIDAYS.includes(iso)) return true;
  const day = d.getDay();
  if (day === 0 || day === 6) return true;
  const hhmm = d.getHours() * 60 + d.getMinutes();
  const end = day === 5 ? 18 * 60 : 18 * 60 + 30;
  return !(hhmm >= 9 * 60 && hhmm < end);
}

// ── Persistir estado en BD ────────────────────────────────────────────────────
async function persistState(patch) {
  const existing = await prisma.whatsAppConnection.findFirst();
  if (existing) {
    await prisma.whatsAppConnection.update({ where: { id: existing.id }, data: patch });
  } else {
    await prisma.whatsAppConnection.create({ data: { status: "disconnected", ...patch } });
  }
}

// ── Mapeo número WhatsApp → Contact en BD ────────────────────────────────────
function digits(s) { return (s || "").replace(/\D/g, ""); }

async function findContactByPhone(waNumber) {
  const d = digits(waNumber);
  if (!d) return null;
  const contacts = await prisma.contact.findMany({
    where: { phone: { not: null } },
    select: { id: true, name: true, clientId: true, phone: true },
  });
  return contacts.find(c => {
    const cd = digits(c.phone || "");
    return cd.length >= 8 && (cd.endsWith(d.slice(-8)) || d.endsWith(cd.slice(-8)));
  }) ?? null;
}

// ── Respuesta IA via OpenRouter ───────────────────────────────────────────────
async function triggerIaReply(sessionId, clientName) {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) return;
  const config = await prisma.aiChatConfig.findFirst();
  if (!config?.autoReply) return;

  const history = await prisma.chatMessage.findMany({
    where: { sessionId },
    orderBy: { createdAt: "desc" },
    take: 20,
  });
  history.reverse();

  const systemPrompt = config.systemPrompt || "Eres el asistente virtual de Pompeyo Carrasco Flotas. Responde de forma concisa y profesional.";
  const extra = [
    config.techSheets   ? `\n\nFichas técnicas:\n${config.techSheets}` : "",
    config.extraContext ? `\n\n${config.extraContext}` : "",
    `\n\nEmpresa: ${clientName ?? ""}`,
  ].join("");

  const messages = [
    { role: "system", content: systemPrompt + extra },
    ...history.map(m => ({ role: m.role === "client" ? "user" : "assistant", content: m.content })),
  ];

  const res  = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: { "Authorization": `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model: "deepseek/deepseek-r1-0528:free", messages, max_tokens: 512 }),
  });
  const data = await res.json();
  const reply = data.choices?.[0]?.message?.content?.trim();
  if (!reply) return;

  const session = await prisma.chatSession.findUnique({ where: { id: sessionId } });
  if (!session) return;

  await prisma.chatMessage.create({
    data: { sessionId, role: "ia", senderName: "Asistente IA", content: reply, status: "sent" },
  });
  await prisma.chatSession.update({ where: { id: sessionId }, data: { updatedAt: new Date() } });

  // Notificar al CRM via Pusher si está configurado
  const pusherConfigured = process.env.PUSHER_APP_ID && process.env.NEXT_PUBLIC_PUSHER_KEY;
  if (pusherConfigured) {
    try {
      const Pusher = require("pusher");
      const pusherServer = new Pusher({
        appId:   process.env.PUSHER_APP_ID,
        key:     process.env.NEXT_PUBLIC_PUSHER_KEY,
        secret:  process.env.PUSHER_SECRET,
        cluster: process.env.NEXT_PUBLIC_PUSHER_CLUSTER || "us2",
        useTLS:  true,
      });
      const iaMsg = { sessionId, role: "ia", senderName: "Asistente IA", content: reply };
      await pusherServer.trigger(`chat-${sessionId}`, "new-message", iaMsg);
      await pusherServer.trigger(`client-${session.clientId}`, "session-updated", { sessionId, lastMessage: iaMsg });
    } catch (e) {
      console.error("Pusher error:", e.message);
    }
  }
}

// ── Procesar mensaje entrante del cliente ─────────────────────────────────────
async function handleIncomingMessage(from, body) {
  if (!body?.trim()) return;
  const contact = await findContactByPhone(from);
  if (!contact) {
    console.log(`[WA] Número ${from} sin contacto en CRM`);
    return;
  }

  const session = await prisma.chatSession.upsert({
    where: { clientId_contactId: { clientId: contact.clientId, contactId: contact.id } },
    create: { clientId: contact.clientId, contactId: contact.id, controlMode: "auto" },
    update: {},
    include: { client: { select: { name: true } } },
  });

  const message = await prisma.chatMessage.create({
    data: { sessionId: session.id, role: "client", senderName: contact.name, content: body.trim(), status: "sent" },
  });
  await prisma.chatSession.update({ where: { id: session.id }, data: { updatedAt: new Date() } });

  // Notificar al CRM vía Pusher
  const pusherConfigured = process.env.PUSHER_APP_ID && process.env.NEXT_PUBLIC_PUSHER_KEY;
  if (pusherConfigured) {
    try {
      const Pusher = require("pusher");
      const pusherServer = new Pusher({
        appId:   process.env.PUSHER_APP_ID,
        key:     process.env.NEXT_PUBLIC_PUSHER_KEY,
        secret:  process.env.PUSHER_SECRET,
        cluster: process.env.NEXT_PUBLIC_PUSHER_CLUSTER || "us2",
        useTLS:  true,
      });
      await pusherServer.trigger(`chat-${session.id}`, "new-message", message);
      await pusherServer.trigger(`client-${contact.clientId}`, "session-updated", { sessionId: session.id, lastMessage: message });
    } catch (e) {
      console.error("Pusher error:", e.message);
    }
  }

  // Disparar IA si corresponde
  if (session.controlMode !== "human") {
    const iaActive = session.controlMode === "ia" || shouldIaRespond();
    if (iaActive) {
      triggerIaReply(session.id, session.client?.name).catch(console.error);
    }
  }
}

// ── Iniciar cliente WhatsApp ───────────────────────────────────────────────────
async function startClient(linkedById, linkedByName) {
  if (waClient || starting) return getStatusPayload();
  starting = true;

  const { Client, LocalAuth } = require("whatsapp-web.js");

  // En Railway (nixpacks) Chromium se instala en el sistema; PUPPETEER_EXECUTABLE_PATH
  // apunta a él. Si no está definida, Puppeteer usa su Chromium bundled (local/dev).
  const chromiumPath = process.env.PUPPETEER_EXECUTABLE_PATH || undefined;
  console.log("[WA] Chromium path:", chromiumPath ?? "(bundled)");

  const client = new Client({
    authStrategy: new LocalAuth({ clientId: "pompeyo-crm" }),
    puppeteer: {
      headless: true,
      executablePath: chromiumPath,
      args: [
        "--no-sandbox", "--disable-setuid-sandbox",
        "--disable-dev-shm-usage", "--disable-gpu",
        "--disable-extensions", "--disable-software-rasterizer",
        "--single-process",
      ],
    },
  });

  client.on("qr", async (qr) => {
    waStatus = "qr";
    waQr = await QRCode.toDataURL(qr);
    console.log("[WA] QR generado");
    await persistState({ status: "qr", linkedById: linkedById ?? null, linkedByName: linkedByName ?? null }).catch(console.error);
  });

  client.on("ready", async () => {
    waStatus = "connected";
    waQr = null;
    waPhone = client.info?.wid?.user ? `+${client.info.wid.user}` : null;
    console.log(`[WA] Conectado como ${waPhone}`);
    await persistState({ status: "connected", phoneNumber: waPhone, linkedById: linkedById ?? null, linkedByName: linkedByName ?? null }).catch(console.error);
  });

  client.on("disconnected", async () => {
    console.log("[WA] Desconectado");
    waStatus = "disconnected";
    waQr = null;
    waPhone = null;
    waClient = null;
    await persistState({ status: "disconnected", phoneNumber: null }).catch(console.error);
  });

  client.on("message", async (msg) => {
    if (msg.fromMe) return;
    console.log(`[WA] Mensaje de ${msg.from}: ${msg.body?.slice(0, 60)}`);
    handleIncomingMessage(msg.from, msg.body).catch(console.error);
  });

  waClient = client;
  client.initialize().catch((e) => {
    console.error("[WA] Error al inicializar:", e.message);
    waClient = null;
    waStatus = "disconnected";
  });
  starting = false;
  return getStatusPayload();
}

function getStatusPayload() {
  return { status: waStatus, qr: waQr, phoneNumber: waPhone };
}

// ── Rutas ─────────────────────────────────────────────────────────────────────

app.get("/health", (_, res) => res.json({ ok: true }));

app.get("/status", async (_, res) => {
  try {
    const row = await prisma.whatsAppConnection.findFirst();
    res.json({
      status:      waStatus !== "disconnected" ? waStatus : (row?.status ?? "disconnected"),
      qr:          waQr,
      phoneNumber: waPhone ?? row?.phoneNumber ?? null,
      linkedByName: row?.linkedByName ?? null,
    });
  } catch (e) {
    res.status(500).json({ error: "Error interno" });
  }
});

app.post("/connect", async (req, res) => {
  try {
    const { userId, userName } = req.body ?? {};
    const payload = await startClient(userId, userName);
    res.json(payload);
  } catch (e) {
    console.error("[WA] /connect error:", e.message);
    res.status(500).json({ error: "No se pudo iniciar la conexión" });
  }
});

app.post("/disconnect", async (_, res) => {
  try {
    if (waClient) {
      await waClient.logout().catch(() => waClient?.destroy?.());
      waClient = null;
    }
    waStatus = "disconnected"; waQr = null; waPhone = null;
    await persistState({ status: "disconnected", phoneNumber: null, linkedById: null, linkedByName: null });
    res.json(getStatusPayload());
  } catch (e) {
    console.error("[WA] /disconnect error:", e.message);
    res.status(500).json({ error: "No se pudo desvincular" });
  }
});

// Endpoint interno: el CRM llama aquí para forzar respuesta IA (botón "Consultar IA")
app.post("/ia-assist/:sessionId", async (req, res) => {
  try {
    const { sessionId } = req.params;
    const session = await prisma.chatSession.findUnique({
      where: { id: sessionId },
      include: { client: { select: { name: true } } },
    });
    if (!session) return res.status(404).json({ error: "Sesión no encontrada" });
    triggerIaReply(sessionId, session.client?.name).catch(console.error);
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: "Error interno" });
  }
});

// ── Arranque ──────────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`[Gateway] Escuchando en puerto ${PORT}`);
  // Si había una sesión previa guardada como "connected", reconectar automáticamente
  prisma.whatsAppConnection.findFirst().then(row => {
    if (row?.status === "connected" || row?.status === "qr") {
      console.log("[Gateway] Reconectando sesión previa...");
      startClient(row.linkedById, row.linkedByName).catch(console.error);
    }
  }).catch(console.error);
});
