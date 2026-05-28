import { NextResponse } from "next/server";
import { Resend } from "resend";

const fmt = (v: number) =>
  new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP" }).format(v);

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const {
      to,
      toName,
      projectName,
      vehicleCount,
      totalBruto,
      clientName,
      clientId,
      quoteId,
      quoteProjectId,
      sellerName,
      sellerEmail,
      sellerPhone,
      sellerPosition,
      sellerBranchAddress,
      pdfBase64,
      pdfFilename,
    } = body;

    if (!to) {
      return NextResponse.json({ error: "El correo de destinatario es requerido." }, { status: 400 });
    }

    const today = new Date().toLocaleDateString("es-CL", {
      day: "2-digit",
      month: "long",
      year: "numeric",
    });

    const base = process.env.NEXT_PUBLIC_BASE_URL || "https://pompeyo.vercel.app";
    // URL pública sin login — abre la cotización y activa descarga/impresión PDF
    const clientUrl = quoteProjectId ? `${base}/q/${quoteProjectId}` : `${base}/clientes/${clientId}`;

    const html = `<!DOCTYPE html>
<html lang="es">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="margin:0;padding:0;background-color:#f4f7fc;font-family:Arial,Helvetica,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background-color:#f4f7fc;padding:32px 0;">
  <tr><td align="center">
    <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;border-radius:12px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.08);">

      <!-- HEADER -->
      <tr>
        <td style="background-color:#004de6;padding:28px 40px;text-align:center;">
          <img src="https://pompeyo.vercel.app/actualizar-color-azul-a-blanco.png"
               alt="Pompeyo Carrasco Empresas y Flotas"
               style="height:52px;display:block;margin:0 auto;" />
        </td>
      </tr>

      <!-- BODY -->
      <tr>
        <td style="background-color:#ffffff;padding:40px;">
          <h1 style="color:#004de6;font-size:22px;font-weight:700;margin:0 0 6px;">
            Cotización — ${projectName || "Proyecto de Flota"}
          </h1>
          <p style="color:#64748b;font-size:13px;margin:0 0 28px;">${today}</p>

          <p style="color:#1e293b;font-size:14px;line-height:1.7;margin:0 0 16px;">
            Estimado/a <strong>${toName || clientName || "Cliente"}</strong>,
          </p>
          <p style="color:#1e293b;font-size:14px;line-height:1.7;margin:0 0 28px;">
            Le hacemos llegar la cotización correspondiente al proyecto
            <strong>"${projectName || "Flota"}"</strong> según lo conversado con nuestro ejecutivo.
          </p>

          <!-- SUMMARY BOX -->
          <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#f0f4ff;border:1px solid #dbeafe;border-radius:10px;margin:0 0 28px;">
            <tr>
              <td style="padding:20px;">
                <table width="100%" cellpadding="0" cellspacing="0">
                  <tr>
                    <td style="padding:6px 0;font-size:14px;color:#64748b;font-weight:bold;">Proyecto</td>
                    <td style="padding:6px 0;font-size:14px;color:#1e293b;text-align:right;">${projectName || "—"}</td>
                  </tr>
                  <tr>
                    <td style="padding:6px 0;font-size:14px;color:#64748b;font-weight:bold;">Vehículos</td>
                    <td style="padding:6px 0;font-size:14px;color:#1e293b;text-align:right;">${vehicleCount} unidades</td>
                  </tr>
                  <tr style="border-top:1px solid #dbeafe;">
                    <td style="padding:12px 0 6px;font-size:16px;color:#004de6;font-weight:bold;">Total</td>
                    <td style="padding:12px 0 6px;font-size:16px;color:#004de6;font-weight:bold;text-align:right;">${fmt(totalBruto || 0)}</td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>

          <p style="color:#1e293b;font-size:14px;line-height:1.7;margin:0 0 28px;">
            Puede revisar el detalle completo y descargar la cotización en PDF desde el siguiente enlace:
          </p>

          <!-- CTA BUTTON -->
          <table width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 28px;">
            <tr>
              <td align="center">
                <a href="${clientUrl}"
                   style="display:inline-block;background-color:#ff5c00;color:#ffffff;padding:14px 36px;border-radius:8px;font-weight:bold;font-size:14px;text-decoration:none;">
                  ⬇ Descargar / Ver Cotización PDF
                </a>
              </td>
            </tr>
          </table>

          <p style="color:#64748b;font-size:13px;line-height:1.6;margin:0;">
            Quedamos atentos a cualquier consulta o modificación que requiera.
          </p>
        </td>
      </tr>

      <!-- FOOTER FIRMA -->
      <tr>
        <td style="background-color:#0f172a;padding:28px 40px;">
          <table width="100%" cellpadding="0" cellspacing="0">
            <tr>
              <td style="vertical-align:top;">
                <!-- Datos vendedor -->
                <p style="margin:0 0 4px;color:#ffffff;font-weight:bold;font-size:14px;">${sellerName || "Ejecutivo Comercial"}</p>
                ${sellerPosition ? `<p style="margin:0 0 4px;color:#94a3b8;font-size:12px;">${sellerPosition}</p>` : ""}
                ${sellerBranchAddress ? `<p style="margin:0 0 4px;color:#94a3b8;font-size:12px;">📍 ${sellerBranchAddress}</p>` : ""}
                ${sellerPhone ? `<p style="margin:0 0 4px;color:#94a3b8;font-size:12px;">📱 ${sellerPhone}</p>` : ""}
                ${sellerEmail ? `<p style="margin:0;color:#94a3b8;font-size:12px;">✉️ ${sellerEmail}</p>` : ""}
              </td>
              <td style="vertical-align:middle;text-align:right;width:160px;">
                <img src="https://pompeyo.vercel.app/actualizar-color-azul-a-blanco.png"
                     alt="Pompeyo Carrasco"
                     style="height:36px;opacity:0.85;" />
              </td>
            </tr>
          </table>
        </td>
      </tr>

    </table>
  </td></tr>
</table>
</body>
</html>`;

    const subject = `Cotización ${projectName ? `"${projectName}"` : "de Flota"} — Pompeyo Carrasco Empresas y Flotas`;

    const resend = new Resend(process.env.RESEND_API_KEY);
    const sendOpts: any = {
      from: "Pompeyo Empresas y Flotas <onboarding@resend.dev>",
      to,
      subject,
      html,
    };
    if (sellerEmail) sendOpts.reply_to = sellerEmail;
    if (pdfBase64) {
      sendOpts.attachments = [{
        filename: pdfFilename || "Cotizacion.pdf",
        content: pdfBase64,
      }];
    }
    const { error: sendError } = await resend.emails.send(sendOpts);

    if (sendError) {
      console.error("Resend error:", sendError);
      return NextResponse.json({ error: "No se pudo enviar el correo." }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("Error send quote email:", e);
    return NextResponse.json({ error: "Error interno." }, { status: 500 });
  }
}
