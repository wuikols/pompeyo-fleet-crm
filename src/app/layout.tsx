import type { Metadata } from "next";
import { Outfit, Caveat } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/ThemeProvider";
import { AuthProvider } from "@/context/AuthContext";
import { ToastProvider } from "@/context/ToastContext";
import { LayoutWrapper } from "@/components/LayoutWrapper";
import { SessionGuard } from "@/components/SessionGuard";
import { VersionGuard } from "@/components/VersionGuard";

const outfit = Outfit({ subsets: ["latin"], variable: "--font-outfit" });
const caveat = Caveat({ subsets: ["latin"], variable: "--font-caveat" });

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
      <body className={`font-sans antialiased min-h-screen overflow-x-hidden transition-colors duration-300 ${outfit.variable} ${caveat.variable}`} style={{ background: 'var(--background)', color: 'var(--foreground)' }}>
        <ThemeProvider>
          <ToastProvider>
            <AuthProvider>
              <SessionGuard />
              <VersionGuard />
              <LayoutWrapper>{children}</LayoutWrapper>
            </AuthProvider>
          </ToastProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}

