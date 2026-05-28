import PusherServer from "pusher";
import PusherClient from "pusher-js";

// ── Server-side (API routes) — solo si están las variables ───────────────────
export const pusherServer: PusherServer | null = process.env.PUSHER_APP_ID
  ? new PusherServer({
      appId:   process.env.PUSHER_APP_ID,
      key:     process.env.NEXT_PUBLIC_PUSHER_KEY!,
      secret:  process.env.PUSHER_SECRET!,
      cluster: process.env.NEXT_PUBLIC_PUSHER_CLUSTER || "us2",
      useTLS:  true,
    })
  : null;

// ── Client-side singleton ─────────────────────────────────────────────────────
let pusherClientInstance: PusherClient | null = null;

export function getPusherClient(): PusherClient | null {
  if (!process.env.NEXT_PUBLIC_PUSHER_KEY) return null;
  if (!pusherClientInstance) {
    pusherClientInstance = new PusherClient(
      process.env.NEXT_PUBLIC_PUSHER_KEY,
      { cluster: process.env.NEXT_PUBLIC_PUSHER_CLUSTER || "us2" }
    );
  }
  return pusherClientInstance;
}

// Canal por sesión
export const chatChannel = (sessionId: string) => `chat-${sessionId}`;
// Canal por cliente (para listar nuevos mensajes en el sidebar)
export const clientChannel = (clientId: string) => `client-${clientId}`;
