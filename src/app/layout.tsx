import type { Metadata } from "next";
import "./globals.css";
import { ThemeProvider } from "@/components/ThemeProvider";
import { AuthProvider } from "@/context/AuthContext";
import { LayoutWrapper } from "@/components/LayoutWrapper";
import { SessionGuard } from "@/components/SessionGuard";
import { VersionGuard } from "@/components/VersionGuard";

export const metadata: Metadata = {
  title: "Pompeyo Enterprise | CRM B2B Automotriz",
  description: "Plataforma integral de gestión B2B y flotas",
  icons: {
    icon: "/favicon-azul.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <body className="font-sans antialiased min-h-screen flex transition-colors duration-300" style={{ background: 'var(--background)', color: 'var(--foreground)' }}>
        <ThemeProvider>
          <AuthProvider>
            <SessionGuard />
            <VersionGuard />
            <LayoutWrapper>{children}</LayoutWrapper>
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}

