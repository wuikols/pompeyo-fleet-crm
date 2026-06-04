"use client";

import React, { useEffect } from "react";
import { useRouter, usePathname } from "next/navigation";
import { Sidebar } from "@/components/Sidebar";
import { Header } from "@/components/Header";
import { useTheme } from "@/components/ThemeProvider";
import { useAuth } from "@/context/AuthContext";
import LocalStorageCleanup from "@/components/LocalStorageCleanup";
import ChatBotWidget from "@/components/ChatBotWidget";
import { PermissionsProvider } from "@/context/PermissionsContext";

export function LayoutWrapper({ children }: { children: React.ReactNode }) {
  const { isSidebarCollapsed } = useTheme();
  const { user, isLoading, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  const isPublicRoute = pathname === "/login" || pathname.startsWith("/q/");

  // Auto-logout after 10 minutes of inactivity
  useEffect(() => {
    if (!user || isPublicRoute) return;

    const INACTIVITY_TIMEOUT = 10 * 60 * 1000; // 10 minutos
    let timeoutId: NodeJS.Timeout;

    const resetTimer = () => {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(handleLogout, INACTIVITY_TIMEOUT);
    };

    const handleLogout = () => {
      console.log("Sesión expirada por inactividad.");
      logout();
      router.replace("/login");
    };

    const events = ["mousedown", "mousemove", "keypress", "scroll", "touchstart", "click"];
    
    events.forEach(event => {
      window.addEventListener(event, resetTimer);
    });

    // Start initial timer
    resetTimer();

    return () => {
      clearTimeout(timeoutId);
      events.forEach(event => {
        window.removeEventListener(event, resetTimer);
      });
    };
  }, [user, isPublicRoute, logout, router]);

  useEffect(() => {
    if (!isLoading && !user && !isPublicRoute) {
      router.replace("/login");
    }
  }, [user, isLoading, pathname, router, isPublicRoute]);

  // Public pages render without sidebar/header
  if (isPublicRoute) {
    return <>{children}</>;
  }

  // Loading state
  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen w-full">
        <div className="w-8 h-8 border-4 border-t-transparent rounded-full animate-spin" style={{ borderColor: '#004DE6', borderTopColor: 'transparent' }} />
      </div>
    );
  }

  // Not authenticated — redirect is in progress, render nothing
  if (!user) return null;

  return (
    <PermissionsProvider>
      <LocalStorageCleanup />
      <Sidebar />
      <main
        className={`flex-1 min-h-screen overflow-x-hidden flex flex-col transition-all duration-300 print:ml-0 print:bg-white ml-0 ${
          isSidebarCollapsed ? "lg:ml-20" : "lg:ml-64"
        }`}
        style={{ background: 'var(--background)' }}
      >
        <Header />
        <div className="p-4 md:p-6 lg:p-8 flex-1">
          {children}
        </div>
      </main>
      <ChatBotWidget />
    </PermissionsProvider>
  );
}
