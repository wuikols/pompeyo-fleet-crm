"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
import { getSession, logout as authLogout } from "@/lib/auth";
import type { User } from "@/lib/auth";

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  logout: () => Promise<void>;
  refresh: () => void;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  isLoading: true,
  logout: async () => {},
  refresh: () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const load = () => {
    const session = getSession();
    setUser(session?.user ?? null);
    setIsLoading(false);
  };

  useEffect(() => { load(); }, []);

  // Revalidar al volver a la pestaña: si la sesión local expiró mientras
  // estaba en segundo plano, redirigir a login antes de mostrar pantallas vacías
  useEffect(() => {
    const revalidate = () => {
      if (document.visibilityState === "hidden") return;
      if (user && !getSession() && !window.location.pathname.startsWith("/login")) {
        setUser(null);
        window.location.replace("/login?expired=1");
      }
    };
    window.addEventListener("focus", revalidate);
    document.addEventListener("visibilitychange", revalidate);
    return () => {
      window.removeEventListener("focus", revalidate);
      document.removeEventListener("visibilitychange", revalidate);
    };
  }, [user]);

  const logout = async () => {
    await authLogout();
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, isLoading, logout, refresh: load }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
