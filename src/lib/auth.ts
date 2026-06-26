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
}

const SESSION_KEY = "pompeyo_session";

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
    return JSON.parse(raw) as Session;
  } catch {
    return null;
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

