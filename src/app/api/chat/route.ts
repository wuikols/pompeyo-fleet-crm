import { NextRequest, NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";

const SYSTEM_PROMPT = `Eres el asistente de ayuda del CRM Pompeyo Carrasco Empresas y Flotas. Tu función es guiar a los usuarios del sistema en el uso de la plataforma.

El CRM tiene los siguientes módulos:
- **Panel de Control (Dashboard)**: Resumen de métricas, forecast vs real, próximas actividades y renovaciones de flota.
- **Negocios**: Pipeline de oportunidades comerciales. Aquí se crean y gestionan los leads y oportunidades de venta.
- **Clientes**: Directorio completo de empresas B2B. Cada empresa tiene su ficha con datos comerciales, directorio de contactos, cotizaciones, agenda, minutas, órdenes de compra y notas de venta.
- **Cotizaciones**: Módulo para crear y gestionar cotizaciones preliminares y finales. Formato de folio: COTAAAAMMnnn (ej: COT202605001).
- **Agenda**: Tareas y actividades asignadas a vendedores. Los managers pueden asignar tareas a cualquier ejecutivo.
- **Reportes**: Informes de desempeño comercial y de flota.
- **Configuración**: Gestión de usuarios, carteras, vehículos SII y solicitudes pendientes. Solo accesible para Administradores y Jefatura.

Reglas del sistema:
- Cada empresa tiene un RUT único. No se puede crear una empresa con un RUT ya registrado.
- Los nombres de empresas y contactos se guardan en MAYÚSCULAS automáticamente.
- Los tramos de flota se calculan según la cantidad de vehículos: Tramo 1 (1-5), Tramo 2 (6-99), Tramo 3 - Grandes Cuentas (100+).
- Las solicitudes de modificación de datos de clientes deben ser aprobadas por Jefatura o Administrador en Configuración > Solicitudes.

Responde siempre en español, de forma clara y concisa. Si el usuario tiene una duda técnica del sistema, guíalo paso a paso. Si la pregunta no está relacionada con el CRM, indícalo amablemente y redirige la conversación al uso del sistema.`;

export async function POST(request: NextRequest) {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "GEMINI_API_KEY no configurada. Contacta al administrador del sistema." },
        { status: 503 }
      );
    }

    const body = await request.json();
    const { message, userName, userRole, currentPage, history } = body;

    if (!message?.trim()) {
      return NextResponse.json({ error: "Mensaje vacío" }, { status: 400 });
    }

    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({
      model: "gemini-2.0-flash-lite",
      systemInstruction: SYSTEM_PROMPT,
    });

    // Construir historial para contexto multi-turno
    // Gemini requiere que el historial empiece con role "user" (no "model")
    const rawHistory: { role: "user" | "model"; parts: { text: string }[] }[] = [];
    if (Array.isArray(history)) {
      for (const h of history) {
        if (h.role === "user" || h.role === "assistant") {
          rawHistory.push({
            role: h.role === "assistant" ? "model" : "user",
            parts: [{ text: h.content }],
          });
        }
      }
    }
    // Descartar mensajes iniciales de "model" hasta encontrar el primer "user"
    const firstUserIdx = rawHistory.findIndex((m) => m.role === "user");
    const chatHistory = firstUserIdx >= 0 ? rawHistory.slice(firstUserIdx) : [];

    const contextNote = `[Contexto: Usuario "${userName || "Desconocido"}" con rol "${userRole || "Vendedor"}", en la página "${currentPage || "/"}"]`;

    const chat = model.startChat({ history: chatHistory });
    const result = await chat.sendMessage(`${contextNote}\n\n${message.trim()}`);
    const reply = result.response.text();

    return NextResponse.json({ reply });
  } catch (error: any) {
    console.error("Error en /api/chat:", error?.message ?? error);
    const detail = error?.message ?? "Error desconocido";
    return NextResponse.json(
      { error: `Error al procesar el mensaje: ${detail}` },
      { status: 500 }
    );
  }
}
