"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { Eye, EyeOff, LogIn, AlertCircle, KeyRound, Clock } from "lucide-react";
import { login } from "@/lib/auth";
import { useAuth } from "@/context/AuthContext";

export default function LoginPage() {
  const router = useRouter();
  const { refresh } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [forgotSent, setForgotSent] = useState(false);
  const [sessionExpired, setSessionExpired] = useState(false);

  // Leído de window en vez de useSearchParams para no requerir <Suspense>
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("expired") === "1") setSessionExpired(true);
  }, []);

  const handleForgotPassword = async () => {
    if (!email) { setError("Ingresa tu correo para recuperar la contraseña."); return; }
    
    setIsLoading(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email })
      });
      
      if (!res.ok) {
        const data = await res.json();
        setError(data.error || "Ocurrió un error al procesar la solicitud.");
        return;
      }
      
      setForgotSent(true);
      setTimeout(() => setForgotSent(false), 5000);
    } catch (err) {
      setError("Error de red al intentar recuperar la contraseña.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSessionExpired(false);

    if (!email) { setError("Ingresa tu correo corporativo."); return; }
    if (!email.toLowerCase().endsWith("@pompeyo.cl")) {
      setError("Solo se permiten correos con dominio @pompeyo.cl");
      return;
    }
    if (!password) { setError("Ingresa tu contraseña."); return; }

    setIsLoading(true);
    await new Promise(r => setTimeout(r, 600)); // Simulated network delay
    const result = await login(email, password);
    setIsLoading(false);

    if (!result.success) {
      setError(result.error ?? "Error al iniciar sesión.");
      return;
    }

    refresh();
    router.replace("/");
  };

  return (
    <div
      // `light-theme` aquí garantiza que las CSS vars del card/inputs
      // hereden los valores de modo día aunque la sesión esté en modo noche
      // o sea un dominio nuevo sin preferencia guardada (ej: túnel Cloudflare).
      className="light-theme min-h-screen w-full flex items-center justify-center p-4 relative overflow-hidden bg-slate-950"
    >
      {/* Background Image with corporate blue overlay */}
      <div 
        className="absolute inset-0 z-0 bg-cover bg-center bg-no-repeat pointer-events-none"
        style={{ backgroundImage: "url('/FondoLogin.png')" }}
      />
      <div 
        className="absolute inset-0 z-0 opacity-85 pointer-events-none"
        style={{ background: 'linear-gradient(135deg, rgba(0, 32, 96, 0.9), rgba(0, 77, 230, 0.8))' }}
      />

      {/* Background decoration */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none z-0">
        <div className="absolute -top-40 -right-40 w-96 h-96 rounded-full opacity-10" style={{ background: 'radial-gradient(circle, #004DE6, transparent)' }} />
        <div className="absolute -bottom-40 -left-40 w-96 h-96 rounded-full opacity-10" style={{ background: 'radial-gradient(circle, #FF5C00, transparent)' }} />
      </div>

      <div className="w-full max-w-md relative z-10">
        {/* Card */}
        <div
          className="rounded-3xl p-8 shadow-2xl"
          style={{
            background: 'var(--card-bg)',
            border: '1px solid var(--card-border)',
          }}
        >
          {/* Logo */}
          <div className="flex flex-col items-center mb-8">
            <div className="relative w-56 h-16 mb-5">
              <Image
                src="/logo-empresas-flotas-azul.png"
                alt="Empresas y Flotas"
                fill
                className="object-contain object-center"
                priority
              />
            </div>
            <h1 className="text-2xl font-semibold tracking-tight" style={{ color: 'var(--heading-text)' }}>
              Acceder al CRM
            </h1>
            <p className="text-sm mt-1 font-medium" style={{ color: 'var(--muted-text)' }}>
              Ingresa con tu cuenta corporativa Pompeyo
            </p>
          </div>

          {/* Aviso de sesión expirada */}
          {sessionExpired && (
            <div className="flex items-center gap-2 p-3 mb-5 rounded-xl bg-amber-500/10 border border-amber-500/30 animate-in fade-in duration-200">
              <Clock className="w-4 h-4 text-amber-500 shrink-0" />
              <p className="text-sm text-amber-600 font-medium">
                Tu sesión expiró. Vuelve a iniciar sesión para continuar.
              </p>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Email */}
            <div className="space-y-1.5">
              <label
                htmlFor="email"
                className="text-xs font-medium uppercase tracking-wider"
                style={{ color: 'var(--muted-text)' }}
              >
                Correo Corporativo
              </label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={e => { setEmail(e.target.value); setError(""); }}
                placeholder="nombre@pompeyo.cl"
                className="w-full rounded-xl px-4 py-3 text-sm outline-none transition-all"
                style={{
                  background: 'var(--input-bg, var(--card-bg))',
                  border: '1px solid var(--card-border)',
                  color: 'var(--heading-text)',
                }}
                onFocus={e => { e.currentTarget.style.borderColor = '#004DE6'; e.currentTarget.style.boxShadow = '0 0 0 3px rgba(0,77,230,0.15)'; }}
                onBlur={e => { e.currentTarget.style.borderColor = 'var(--card-border)'; e.currentTarget.style.boxShadow = 'none'; }}
              />
            </div>

            {/* Password */}
            <div className="space-y-1.5">
              <label
                htmlFor="password"
                className="text-xs font-medium uppercase tracking-wider"
                style={{ color: 'var(--muted-text)' }}
              >
                Contraseña
              </label>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={e => { setPassword(e.target.value); setError(""); }}
                  placeholder="••••••••"
                  className="w-full rounded-xl px-4 py-3 pr-12 text-sm outline-none transition-all"
                  style={{
                    background: 'var(--input-bg, var(--card-bg))',
                    border: '1px solid var(--card-border)',
                    color: 'var(--heading-text)',
                  }}
                  onFocus={e => { e.currentTarget.style.borderColor = '#004DE6'; e.currentTarget.style.boxShadow = '0 0 0 3px rgba(0,77,230,0.15)'; }}
                  onBlur={e => { e.currentTarget.style.borderColor = 'var(--card-border)'; e.currentTarget.style.boxShadow = 'none'; }}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-lg transition-colors"
                  style={{ color: 'var(--muted-text)' }}
                  onMouseEnter={e => { e.currentTarget.style.color = 'var(--heading-text)'; }}
                  onMouseLeave={e => { e.currentTarget.style.color = 'var(--muted-text)'; }}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Error */}
            {error && (
              <div className="flex items-center gap-2 p-3 rounded-xl bg-red-500/10 border border-red-500/20 animate-in fade-in duration-200">
                <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
                <p className="text-sm text-red-400 font-medium">{error}</p>
              </div>
            )}

            {/* Submit */}
            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-3.5 rounded-xl font-semibold text-sm uppercase tracking-widest transition-all flex items-center justify-center gap-2.5 disabled:opacity-60 disabled:cursor-not-allowed"
              style={{
                background: '#004DE6',
                color: '#ffffff',
                boxShadow: '0 4px 24px rgba(0,77,230,0.45)',
                letterSpacing: '0.08em',
              }}
              onMouseEnter={e => { if (!isLoading) (e.currentTarget as HTMLButtonElement).style.background = '#0041c7'; }}
              onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = '#004DE6'; }}
            >
              {isLoading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Verificando...
                </>
              ) : (
                <>
                  <LogIn className="w-4 h-4" />
                  Iniciar Sesión
                </>
              )}
            </button>

            {/* Recordar contraseña */}
            <div className="text-center">
              {forgotSent ? (
                <p className="text-xs font-semibold text-emerald-500 animate-in fade-in duration-300">
                  Solicitud enviada. Contacta con el administrador del sistema.
                </p>
              ) : (
                <button
                  type="button"
                  onClick={handleForgotPassword}
                  className="text-xs font-semibold transition-colors"
                  style={{ color: 'var(--muted-text)' }}
                  onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.color = '#004DE6'; }}
                  onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.color = 'var(--muted-text)'; }}
                >
                  <KeyRound className="w-3 h-3 inline mr-1 -mt-0.5" />
                  ¿Olvidaste tu contraseña?
                </button>
              )}
            </div>
          </form>

        </div>

        <p className="text-center text-xs mt-6 font-medium text-white/70">
          © 2026 Pompeyo Carrasco Automóviles · Uso interno
        </p>
      </div>
    </div>
  );
}
