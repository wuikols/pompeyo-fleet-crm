import { NextResponse } from "next/server";

export async function POST(req: Request) {
  try {
    const { originalMsg, contactName, quoteDetails, sellerName } = await req.json();

    if (!process.env.OPENROUTER_API_KEY) {
      return NextResponse.json({ error: "No OpenRouter key configured" }, { status: 500 });
    }

    const prompt = `Eres un ejecutivo de ventas corporativas experto en venta de flotas de vehículos en Pompeyo Carrasco.
Tu objetivo es mejorar el siguiente mensaje de WhatsApp para que suene más cálido, profesional y persuasivo, sin perder los datos esenciales (vehículos y número de cotización).
El mensaje va dirigido a: ${contactName || 'un cliente'}
El vendedor es: ${sellerName || 'un ejecutivo'}
Cotización info: ${JSON.stringify(quoteDetails)}

Mensaje original:
${originalMsg}

Reescribe el mensaje con un tono amable y un llamado a la acción al final. Debe ser conciso y fácil de leer en WhatsApp.
MUY IMPORTANTE:
1. NO uses emojis bajo ninguna circunstancia (solo texto plano). 
2. NO agregues ni menciones un "Total Neto", ya que se ha decidido omitirlo.
3. DEBES resaltar en *negrita* (usando asteriscos) los datos más importantes: el *nombre del cliente*, los *modelos de los vehículos* y el *precio final*.
Retorna SOLO el texto final del mensaje, sin comillas extra ni explicaciones.`;

    const apiKey = process.env.NVIDIA_API_KEY || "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";

    const res = await fetch("https://integrate.api.nvidia.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "nvidia/nemotron-3-ultra-550b-a55b",
        messages: [{ role: "user", content: prompt }],
        temperature: 1,
        top_p: 0.95,
        max_tokens: 16384,
        reasoning_budget: 16384,
        chat_template_kwargs: { "enable_thinking": true }
      })
    });

    const data = await res.json();
    if (!res.ok) throw new Error(data.error?.message || "Error from Nvidia NIM API");

    const text = data.choices[0].message.content;
    return NextResponse.json({ enhancedMsg: text.trim() });
  } catch (error: any) {
    console.error("Error AI enhancement:", error);
    return NextResponse.json({ error: error.message || "Failed to enhance message" }, { status: 500 });
  }
}
