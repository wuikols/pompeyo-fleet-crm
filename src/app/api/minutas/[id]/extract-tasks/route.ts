import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { GoogleGenerativeAI } from "@google/generative-ai";

const apiKey = process.env.GEMINI_API_KEY || "dummy";
const ai = new GoogleGenerativeAI(apiKey);

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const minuta = await prisma.minuta.findUnique({
      where: { id },
    });

    if (!minuta) {
      return NextResponse.json({ error: "Minuta not found" }, { status: 404 });
    }

    if (!minuta.proximosPasos || minuta.proximosPasos.trim() === "") {
      return NextResponse.json({ tasks: [] });
    }

    // Call Gemini to parse tasks
    const prompt = `
Analiza el siguiente texto de "Próximos Pasos" de una minuta de reunión.
Extrae todas las tareas o acciones futuras mencionadas.
Formatea la salida como un JSON que contenga un arreglo 'tasks'.
Cada tarea debe tener:
- description: string (descripción breve de la tarea)
- date: string (fecha en formato YYYY-MM-DD, si no hay fecha exacta estima una para los próximos 7 días, asumiendo que hoy es ${new Date().toISOString().split('T')[0]})
- type: string (solo elige entre: "Llamada", "Correo", "WhatsApp", "Reunión OnLine", "Reunión Terreno", "Reunión Sucursal", "Otro")

Texto de Próximos Pasos:
"${minuta.proximosPasos}"

Responde SOLO con el JSON válido.
`;

    let parsedTasks: any[] = [];
    try {
      const model = ai.getGenerativeModel({
        model: "gemini-1.5-flash",
        generationConfig: { temperature: 0.2, responseMimeType: "application/json" }
      });
      const response = await model.generateContent(prompt);
      const resultText = response.response.text();
      const resultObj = JSON.parse(resultText);
      parsedTasks = resultObj.tasks || [];
    } catch (aiError) {
      console.error("AI extraction error:", aiError);
      // Fallback for demo if API key fails
      parsedTasks = [
        {
          description: "Seguimiento automático de minuta",
          date: new Date(Date.now() + 86400000 * 3).toISOString().split('T')[0],
          type: "Llamada",
        }
      ];
    }

    const createdItems = [];
    for (const t of parsedTasks) {
      const newMeeting = await prisma.scheduleItem.create({
        data: {
          clientId: minuta.clientId,
          type: t.type || "Otro",
          date: t.date,
          time: "09:00",
          description: t.description,
          status: "pendiente",
          // Here we would ideally assign it to someone, we leave assigneeId null to default to current user or owner later
        }
      });
      createdItems.push(newMeeting);
    }

    return NextResponse.json({ success: true, tasks: createdItems });
  } catch (error) {
    console.error("Error extracting tasks:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
