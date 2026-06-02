import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import JSZip from "jszip";
import { Resend } from "resend";

// POST /api/clients/[id]/files/send
// Body: { recipientEmail, recipientName? }
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const { recipientEmail, recipientName, fileIds, sellerEmail, sellerName } = await req.json();

    if (!recipientEmail) {
      return NextResponse.json({ error: "El correo de destinatario es requerido." }, { status: 400 });
    }

    // 1. Obtener datos del cliente
    const client = await prisma.client.findUnique({
      where: { id },
      select: { name: true, rut: true },
    });
    if (!client) return NextResponse.json({ error: "Cliente no encontrado." }, { status: 404 });

    // 2. Obtener archivos del cliente (filtrados si se especifican IDs)
    const fileWhere: any = { clientId: id };
    if (Array.isArray(fileIds) && fileIds.length > 0) fileWhere.id = { in: fileIds };
    const files = await prisma.clientFile.findMany({
      where: fileWhere,
      orderBy: { uploadedAt: "asc" },
    });

    if (files.length === 0) {
      return NextResponse.json({ error: "El cliente no tiene documentos adjuntos." }, { status: 400 });
    }

    // 3. Crear ZIP
    const zip = new JSZip();
    const folder = zip.folder(`Expediente_${client.name.replace(/[^a-zA-Z0-9]/g, "_")}`) as JSZip;

    for (const f of files) {
      try {
        const buffer = Buffer.from(f.fileData, "base64");
        // Nombre en el ZIP: nombre descriptivo + extensión original
        const ext = f.originalName ? f.originalName.split(".").pop() : "pdf";
        const safeName = `${f.name.replace(/[^a-zA-Z0-9 \-_]/g, "")}.${ext}`;
        folder.file(safeName, buffer);
      } catch {
        // Si un archivo falla, continúa con el resto
      }
    }

    const zipBuffer = await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
    const zipBase64 = zipBuffer.toString("base64");
    const zipName = `Expediente_${client.name.replace(/[^a-zA-Z0-9]/g, "_")}.zip`;

    const FROM_EMAIL = process.env.RESEND_FROM_EMAIL || "Pompeyo Empresas y Flotas <onboarding@resend.dev>";
    let fromEmailAddress = "onboarding@resend.dev";
    if (FROM_EMAIL.includes("<") && FROM_EMAIL.includes(">")) {
      const match = FROM_EMAIL.match(/<([^>]+)>/);
      if (match) {
        fromEmailAddress = match[1];
      }
    } else {
      fromEmailAddress = FROM_EMAIL.trim();
    }

    const fromSender = sellerName
      ? `${sellerName} - Pompeyo <${fromEmailAddress}>`
      : FROM_EMAIL;

    // 4. Enviar email con Resend
    const resend = new Resend(process.env.RESEND_API_KEY);
    const { error: sendError } = await resend.emails.send({
      from: fromSender,
      to: recipientEmail,
      subject: `Carpeta de Documentos — ${client.name}`,
      replyTo: sellerEmail || undefined,
      html: `
        <div style="font-family: Arial, sans-serif; color: #1e293b; max-width: 600px; margin: 0 auto;">
          <div style="background: #004de6; padding: 24px 32px; border-radius: 12px 12px 0 0;">
            <h1 style="color: white; margin: 0; font-size: 20px;">Pompeyo Empresas y Flotas</h1>
            <p style="color: #93c5fd; margin: 4px 0 0 0; font-size: 14px;">Sistema CRM Corporativo</p>
          </div>
          <div style="background: #f8fafc; padding: 32px; border: 1px solid #e2e8f0; border-radius: 0 0 12px 12px;">
            <p style="font-size: 16px; margin-top: 0;">Estimado${recipientName ? ` ${recipientName}` : ""},</p>
            <p style="color: #475569;">Se adjunta la carpeta de documentos del cliente:</p>
            <div style="background: white; border: 1px solid #e2e8f0; border-radius: 8px; padding: 16px; margin: 20px 0;">
              <p style="margin: 0; font-weight: bold; font-size: 16px;">${client.name}</p>
              ${client.rut ? `<p style="margin: 4px 0 0 0; color: #64748b; font-size: 14px;">RUT: ${client.rut}</p>` : ""}
            </div>
            <p style="color: #475569;">El archivo ZIP adjunto contiene <strong>${files.length} documento${files.length !== 1 ? "s" : ""}</strong>.</p>
            <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 24px 0;" />
            <p style="color: #94a3b8; font-size: 12px; margin-bottom: 0;">
              Este correo fue enviado automáticamente desde el sistema CRM de Pompeyo Empresas y Flotas.
            </p>
          </div>
        </div>
      `,
      attachments: [
        {
          filename: zipName,
          content: zipBase64,
        },
      ],
    });

    if (sendError) {
      console.error("Resend error:", sendError);
      return NextResponse.json({ error: "No se pudo enviar el correo. Verifica la configuración de RESEND_API_KEY." }, { status: 500 });
    }

    return NextResponse.json({ ok: true, filesCount: files.length });
  } catch (e) {
    console.error("Error send files:", e);
    return NextResponse.json({ error: "Error interno al enviar el correo." }, { status: 500 });
  }
}
