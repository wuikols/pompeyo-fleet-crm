export interface User {
  id: string;
  rut?: string;
  name: string;
  email: string;
  role: "Administrador" | "Jefatura" | "Vendedor";
  position: string;
  branch: string;
  costCenter?: string;
  phone?: string;
  canReassignPortfolios?: boolean;
  canApproveDeletions?: boolean;
  canExportData?: boolean;
  canManageUsers?: boolean;
  photoUrl?: string;
}


export interface Session {
  user: User;
  loginAt: string;
  /** Epoch ms — sincronizado con la expiración del JWT del servidor */
  expiresAt?: number;
}

const SESSION_KEY = "pompeyo_session";
// Debe coincidir con JWT_EXPIRES_IN del servidor (fallback para sesiones antiguas sin expiresAt)
const SESSION_MAX_AGE_MS = 8 * 60 * 60 * 1000;

export async function login(email: string, password: string): Promise<{ success: boolean; error?: string }> {
  if (!email.toLowerCase().endsWith("@pompeyo.cl")) {
    return { success: false, error: "Solo se permiten correos con dominio @pompeyo.cl" };
  }
  
  try {
    const response = await fetch("/api/auth/login", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ email, password }),
    });

    if (response.ok) {
      const data = await response.json();
      const session: Session = {
        user: data.user,
        loginAt: new Date().toISOString(),
        expiresAt: typeof data.expiresAt === "number" ? data.expiresAt : Date.now() + SESSION_MAX_AGE_MS,
      };
      localStorage.setItem(SESSION_KEY, JSON.stringify(session));
      return { success: true };
    } else {
      const err = await response.json();
      return { success: false, error: err.error || "Correo o contraseña incorrectos" };
    }
  } catch (error) {
    console.error("Error al iniciar sesión:", error);
    return { success: false, error: "Error al conectar con el servidor" };
  }
}

export async function logout(): Promise<void> {
  // Limpiar cookie HttpOnly desde el servidor
  try {
    await fetch("/api/auth/logout", { method: "POST" });
  } catch {
    // Si falla la red, continuar igual
  }
  if (typeof window !== "undefined") {
    localStorage.removeItem(SESSION_KEY);
  }
}

export function getSession(): Session | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const session = JSON.parse(raw) as Session;
    // Sesiones antiguas sin expiresAt: derivarlo del loginAt
    const expiresAt =
      session.expiresAt ??
      (session.loginAt ? new Date(session.loginAt).getTime() + SESSION_MAX_AGE_MS : 0);
    if (Date.now() > expiresAt) {
      localStorage.removeItem(SESSION_KEY);
      return null;
    }
    return session;
  } catch {
    return null;
  }
}

/** Extiende la expiración local — llamado cuando el servidor renueva el token (sesión deslizante) */
export function touchSession(expiresAt: number): void {
  if (typeof window === "undefined") return;
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return;
    const session = JSON.parse(raw) as Session;
    if (!session.expiresAt || expiresAt > session.expiresAt) {
      session.expiresAt = expiresAt;
      localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    }
  } catch {
    // Ignorar — la sesión se revalidará en el próximo fetch
  }
}

export function updateSessionUser(updatedUser: Partial<User>): void {
  if (typeof window !== "undefined") {
    const session = getSession();
    if (session) {
      session.user = { ...session.user, ...updatedUser };
      localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    }
  }
}

