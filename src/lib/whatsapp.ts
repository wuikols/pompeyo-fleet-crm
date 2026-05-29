/**
 * Gateway de WhatsApp basado en whatsapp-web.js (sin proveedores externos).
 *
 * ⚠️ Requiere un PROCESO NODE PERSISTENTE (Puppeteer + sesión en disco vía LocalAuth).
 *    NO funciona en entornos serverless (Vercel). Usar en `next dev` o en un host
 *    persistente (VPS / Render / Railway). Ver DEPLOY.md.
 *
 * Una sola conexión compartida para todo el sistema: cualquier usuario puede vincular o
 * desvincular, y el estado resultante es visible para todos.
 */

import { prisma } from "@/lib/prisma";
import { ingestClientMessage } from "@/lib/chatIngest";

// El cliente de whatsapp-web.js solo existe en runtime Node (no Edge).
type WAStatus = "disconnected" | "qr" | "connected";

type WAState = {
  client: any | null;
  status: WAStatus;
  qrDataUrl: string | null;
  phoneNumber: string | null;
  starting: boolean;
};

const g = globalThis as unknown as { __waState?: WAState };

function state(): WAState {
  if (!g.__waState) {
    g.__waState = { client: null, status: "disconnected", qrDataUrl: null, phoneNumber: null, starting: false };
  }
  return g.__waState;
}

async function persist(patch: { status?: WAStatus; phoneNumber?: string | null; linkedById?: string | null; linkedByName?: string | null }) {
  const existing = await prisma.whatsAppConnection.findFirst();
  if (existing) {
    await prisma.whatsAppConnection.update({ where: { id: existing.id }, data: patch });
  } else {
    await prisma.whatsAppConnection.create({ data: { status: patch.status ?? "disconnected", ...patch } });
  }
}

/** Normaliza un número de WhatsApp (ej "56912345678@c.us") a dígitos para comparar con Contact.phone. */
function digits(s: string): string {
  return (s || "").replace(/\D/g, "");
}

/** Busca el contacto cuyo teléfono coincide con el número entrante (match por sufijo de dígitos). */
async function findContactByPhone(waNumber: string) {
  const d = digits(waNumber);
  if (!d) return null;
  const contacts = await prisma.contact.findMany({
    where: { phone: { not: null } },
    select: { id: true, name: true, clientId: true, phone: true },
  });
  return contacts.find((c) => {
    const cd = digits(c.phone || "");
    return cd.length >= 8 && (cd.endsWith(d.slice(-8)) || d.endsWith(cd.slice(-8)));
  }) ?? null;
}

/** Maneja un mensaje entrante de WhatsApp: lo mapea a un contacto/sesión y lo ingresa al chat. */
async function handleIncoming(from: string, body: string) {
  if (!body?.trim()) return;
  const contact = await findContactByPhone(from);
  if (!contact) return; // número no asociado a ningún contacto del CRM

  const session = await prisma.chatSession.upsert({
    where: { clientId_contactId: { clientId: contact.clientId, contactId: contact.id } },
    create: { clientId: contact.clientId, contactId: contact.id, controlMode: "auto" },
    update: {},
    select: { id: true },
  });

  await ingestClientMessage({ sessionId: session.id, content: body, senderName: contact.name });
}

/** Inicializa el cliente de WhatsApp y registra los eventos. Idempotente. */
export async function startWhatsApp(linkedBy?: { id?: string; name?: string }) {
  const s = state();
  if (s.client || s.starting) return getStatus();
  s.starting = true;

  // Import dinámico para evitar que el bundler lo incluya en runtimes no-Node.
  const { Client, LocalAuth } = await import("whatsapp-web.js");
  const QRCode = (await import("qrcode")).default;

  const client = new Client({
    authStrategy: new LocalAuth({ clientId: "pompeyo-crm" }),
    puppeteer: { headless: true, args: ["--no-sandbox", "--disable-setuid-sandbox"] },
  });

  client.on("qr", async (qr: string) => {
    s.status = "qr";
    s.qrDataUrl = await QRCode.toDataURL(qr);
    await persist({ status: "qr", linkedById: linkedBy?.id ?? null, linkedByName: linkedBy?.name ?? null });
  });

  client.on("ready", async () => {
    s.status = "connected";
    s.qrDataUrl = null;
    s.phoneNumber = client.info?.wid?.user ? `+${client.info.wid.user}` : null;
    await persist({ status: "connected", phoneNumber: s.phoneNumber, linkedById: linkedBy?.id ?? null, linkedByName: linkedBy?.name ?? null });
  });

  client.on("disconnected", async () => {
    s.status = "disconnected";
    s.qrDataUrl = null;
    s.phoneNumber = null;
    s.client = null;
    await persist({ status: "disconnected", phoneNumber: null });
  });

  client.on("message", async (msg: any) => {
    try {
      if (msg.fromMe) return;
      await handleIncoming(msg.from, msg.body);
    } catch (e) {
      console.error("WhatsApp incoming error:", e);
    }
  });

  s.client = client;
  client.initialize().catch((e: unknown) => {
    console.error("WhatsApp init error:", e);
    s.client = null;
    s.status = "disconnected";
  });
  s.starting = false;
  return getStatus();
}

/** Desvincula y limpia la sesión. */
export async function stopWhatsApp() {
  const s = state();
  try {
    if (s.client) await s.client.logout().catch(() => s.client?.destroy?.());
  } catch (e) {
    console.error("WhatsApp logout error:", e);
  }
  s.client = null;
  s.status = "disconnected";
  s.qrDataUrl = null;
  s.phoneNumber = null;
  await persist({ status: "disconnected", phoneNumber: null, linkedById: null, linkedByName: null });
  return getStatus();
}

/** Estado en memoria del proceso actual. */
export function getStatus() {
  const s = state();
  return { status: s.status, qr: s.qrDataUrl, phoneNumber: s.phoneNumber };
}
