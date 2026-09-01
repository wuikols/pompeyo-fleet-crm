import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";
import { Resend } from "resend";

export async function POST(request: NextRequest) {
  try {
    const { email } = await request.json();

    if (!email) {
      return NextResponse.json({ error: "El correo es requerido." }, { status: 400 });
    }

    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase() },
    });

    if (!user) {
      // Para evitar enumeración de correos, simulamos éxito aunque no exista
      return NextResponse.json({ success: true });
    }

    // Generar contraseña provisional aleatoria (8 caracteres)
    const chars = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    let tempPassword = "";
    for (let i = 0; i < 8; i++) {
      tempPassword += chars.charAt(Math.floor(Math.random() * chars.length));
    }

    // Encriptar
    const hashedPassword = await bcrypt.hash(tempPassword, 10);

    // Actualizar en BD
    await prisma.user.update({
      where: { id: user.id },
      data: { password: hashedPassword },
    });

    // Enviar correo
    const htmlContent = `
      <div style="font-family: Arial, sans-serif; color: #333; max-width: 600px; margin: 0 auto; border: 1px solid #e5e7eb; border-radius: 8px; overflow: hidden;">
        <div style="background-color: #004de6; padding: 20px; text-align: center;">
          <h1 style="color: white; margin: 0;">Pompeyo Empresas y Flotas</h1>
        </div>
        <div style="padding: 30px;">
          <h2 style="color: #004de6; margin-top: 0;">Recuperación de Contraseña</h2>
          <p>Hola <strong>${user.name || "Usuario"}</strong>,</p>
          <p>Se ha solicitado un restablecimiento de contraseña para tu cuenta (${user.email}).</p>
          <p>Tu nueva contraseña provisional es:</p>
          <div style="background-color: #f3f4f6; padding: 15px; text-align: center; font-size: 24px; font-weight: bold; letter-spacing: 2px; border-radius: 4px; margin: 20px 0;">
            ${tempPassword}
          </div>
          <p>Por seguridad, te recomendamos iniciar sesión y cambiar tu contraseña inmediatamente desde la sección de <strong>Configuración</strong> de tu perfil.</p>
          <br/>
          <p>Si no solicitaste este cambio, por favor contacta al administrador del sistema.</p>
          <br/>
          <p>Saludos cordiales,<br/>El equipo de Pompeyo Empresas y Flotas</p>
        </div>
        <div style="background-color: #f3f4f6; padding: 15px; text-align: center; font-size: 12px; color: #6b7280;">
          © ${new Date().getFullYear()} Pompeyo Carrasco. Todos los derechos reservados.
        </div>
      </div>
    `;

    const resend = new Resend(process.env.RESEND_API_KEY);
    await resend.emails.send({
      from: "Notificaciones Pompeyo <onboarding@resend.dev>",
      to: [user.email],
      subject: "Recuperación de Contraseña - Pompeyo CRM",
      html: htmlContent,
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error en forgot-password:", error);
    return NextResponse.json({ error: "Error interno del servidor." }, { status: 500 });
  }
}
