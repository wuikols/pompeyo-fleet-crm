import { NextResponse } from "next/server";
import { Resend } from "resend";

const fmt = (v: number) =>
  new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", minimumFractionDigits: 0 }).format(v);

// Sender: configurable via env var; defaults to Resend sandbox for development
const FROM_EMAIL =
  process.env.RESEND_FROM_EMAIL ||
  "Pompeyo Empresas y Flotas <onboarding@resend.dev>";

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

    const base      = process.env.NEXT_PUBLIC_BASE_URL || "https://pompeyo.vercel.app";
    const clientUrl = quoteProjectId ? `${base}/q/${quoteProjectId}` : `${base}/clientes/${clientId}`;
    const logoUrl   = `${base}/actualizar-color-azul-a-blanco.png`;

    /* ─── Cuerpo del mensaje en HTML ─────────────────────────────────────── */
    const html = `<!DOCTYPE html>
<html lang="es" xmlns="http://www.w3.org/1999/xhtml">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Cotización ${projectName || "de Flota"} — Pompeyo Flotas</title>
</head>
<body style="margin:0;padding:0;background-color:#eef2f7;font-family:Arial,Helvetica,sans-serif;-webkit-text-size-adjust:100%;">

<table role="presentation" width="100%" cellpadding="0" cellspacing="0"
       style="background-color:#eef2f7;padding:40px 16px;">
  <tr><td align="center">

    <!-- ══ CARD ══════════════════════════════════════════════════════════ -->
    <table role="presentation" width="600" cellpadding="0" cellspacing="0"
           style="max-width:600px;width:100%;border-radius:16px;overflow:hidden;
                  box-shadow:0 8px 40px rgba(0,0,0,0.10);">

      <!-- HEADER AZUL -->
      <tr>
        <td style="background:linear-gradient(135deg,#004de6 0%,#0035a8 100%);
                   padding:32px 44px;text-align:center;">
          <img src="${logoUrl}"
               alt="Pompeyo Carrasco Empresas y Flotas"
               width="200" height="52"
               style="display:block;margin:0 auto;height:52px;width:auto;border:0;" />
          <p style="margin:14px 0 0;color:rgba(255,255,255,0.75);font-size:13px;
                    letter-spacing:0.5px;text-transform:uppercase;">
            Empresas &amp; Flotas
          </p>
        </td>
      </tr>

      <!-- BANDA NARANJA ACENTO -->
      <tr>
        <td style="background-color:#ff5c00;height:4px;font-size:0;line-height:0;">&nbsp;</td>
      </tr>

      <!-- CUERPO BLANCO -->
      <tr>
        <td style="background-color:#ffffff;padding:44px 44px 32px;">

          <!-- Saludo -->
          <h1 style="margin:0 0 6px;font-size:22px;font-weight:700;color:#0f172a;line-height:1.3;">
            Cotización de Flota
          </h1>
          <p style="margin:0 0 4px;font-size:13px;color:#94a3b8;">${today}</p>
          <p style="margin:0 0 28px;font-size:14px;font-weight:700;color:#004de6;
                    letter-spacing:0.3px;">
            Folio: ${projectName || "—"}
          </p>

          <p style="margin:0 0 8px;font-size:15px;color:#1e293b;line-height:1.6;">
            Estimado/a <strong style="color:#0f172a;">${toName || clientName || "Cliente"}</strong>,
          </p>
          <p style="margin:0 0 28px;font-size:14px;color:#475569;line-height:1.7;">
            Le hacemos llegar la cotización corporativa de flota
            <strong style="color:#1e293b;">"${projectName || "Proyecto"}"</strong>
            preparada especialmente por nuestro equipo de Flotas B2B.
            El documento PDF se adjunta a este correo para su revisión y firma.
          </p>

          <!-- BOX RESUMEN -->
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
                 style="background-color:#f0f4ff;border:1px solid #c7d7fd;
                        border-radius:12px;margin:0 0 28px;overflow:hidden;">
            <tr>
              <td style="padding:0;">
                <!-- Título box -->
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                  <tr>
                    <td style="background-color:#004de6;padding:10px 20px;">
                      <p style="margin:0;font-size:11px;font-weight:700;color:#ffffff;
                                 text-transform:uppercase;letter-spacing:0.8px;">
                        Resumen de la Cotización
                      </p>
                    </td>
                  </tr>
                </table>
                <!-- Datos -->
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
                       style="padding:16px 20px;">
                  <tr>
                    <td style="padding:7px 0 7px;border-bottom:1px solid #dbeafe;">
                      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                        <tr>
                          <td style="font-size:13px;color:#64748b;">Cliente</td>
                          <td style="font-size:13px;color:#1e293b;font-weight:600;
                                     text-align:right;">${clientName || "—"}</td>
                        </tr>
                      </table>
                    </td>
                  </tr>
                  <tr>
                    <td style="padding:7px 0 7px;border-bottom:1px solid #dbeafe;">
                      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                        <tr>
                          <td style="font-size:13px;color:#64748b;">Folio</td>
                          <td style="font-size:13px;color:#1e293b;font-weight:600;
                                     text-align:right;">${projectName || "—"}</td>
                        </tr>
                      </table>
                    </td>
                  </tr>
                  <tr>
                    <td style="padding:7px 0 7px;border-bottom:1px solid #dbeafe;">
                      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                        <tr>
                          <td style="font-size:13px;color:#64748b;">Vehículos</td>
                          <td style="font-size:13px;color:#1e293b;font-weight:600;
                                     text-align:right;">${vehicleCount} unidad${Number(vehicleCount) === 1 ? "" : "es"}</td>
                        </tr>
                      </table>
                    </td>
                  </tr>
                  <tr>
                    <td style="padding:12px 0 4px;">
                      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                        <tr>
                          <td style="font-size:15px;color:#004de6;font-weight:700;">
                            Total Bruto (c/IVA)
                          </td>
                          <td style="font-size:18px;color:#004de6;font-weight:800;
                                     text-align:right;">${fmt(totalBruto || 0)}</td>
                        </tr>
                      </table>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>

          <!-- INSTRUCCIÓN PDF -->
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
                 style="background-color:#fff7ed;border:1px solid #fed7aa;border-radius:10px;
                        margin:0 0 28px;">
            <tr>
              <td style="padding:16px 20px;">
                <p style="margin:0;font-size:13px;color:#9a3412;line-height:1.6;">
                  📎 <strong>Adjunto a este correo</strong> encontrará la cotización en formato PDF
                  lista para revisar, imprimir y firmar.
                  Si el archivo no aparece, revise la carpeta de spam o use el enlace de abajo.
                </p>
              </td>
            </tr>
          </table>

          <!-- CTA -->
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
                 style="margin:0 0 32px;">
            <tr>
              <td align="center">
                <a href="${clientUrl}"
                   style="display:inline-block;background-color:#ff5c00;color:#ffffff;
                          padding:15px 40px;border-radius:8px;font-weight:700;
                          font-size:15px;text-decoration:none;letter-spacing:0.3px;">
                  Ver Cotización en Línea →
                </a>
              </td>
            </tr>
          </table>

          <p style="margin:0;font-size:13px;color:#94a3b8;line-height:1.6;">
            Quedamos a su disposición para aclarar cualquier punto o realizar ajustes.
            No dude en contactarnos directamente.
          </p>

        </td>
      </tr>

      <!-- FOOTER VENDEDOR -->
      <tr>
        <td style="background-color:#0f172a;padding:28px 44px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
            <tr>
              <td style="vertical-align:top;">
                <p style="margin:0 0 6px;font-size:15px;font-weight:700;color:#ffffff;">
                  ${sellerName || "Ejecutivo de Flotas"}
                </p>
                ${sellerPosition
                  ? `<p style="margin:0 0 3px;font-size:12px;color:#94a3b8;">${sellerPosition}</p>`
                  : ""}
                <p style="margin:0 0 3px;font-size:12px;color:#94a3b8;font-weight:600;">
                  Pompeyo Carrasco SpA
                </p>
                ${sellerBranchAddress
                  ? `<p style="margin:4px 0 0;font-size:12px;color:#64748b;">📍 ${sellerBranchAddress}</p>`
                  : ""}
                ${sellerPhone
                  ? `<p style="margin:2px 0 0;font-size:12px;color:#64748b;">📱 ${sellerPhone}</p>`
                  : ""}
                ${sellerEmail
                  ? `<p style="margin:2px 0 0;font-size:12px;color:#64748b;">✉️ ${sellerEmail}</p>`
                  : ""}
              </td>
              <td style="vertical-align:middle;text-align:right;width:140px;padding-left:16px;">
                <img src="${logoUrl}"
                     alt="Pompeyo" width="120" height="32"
                     style="height:32px;width:auto;opacity:0.7;border:0;" />
              </td>
            </tr>
          </table>
        </td>
      </tr>

      <!-- PIE LEGAL -->
      <tr>
        <td style="background-color:#0a0f1a;padding:16px 44px;text-align:center;">
          <p style="margin:0;font-size:11px;color:#334155;line-height:1.6;">
            Pompeyo Carrasco SpA · RUT 81.318.700-0 · Av. Irarrázaval 965, Ñuñoa, Santiago
            · 600 006 1300<br />
            Este mensaje y sus adjuntos son confidenciales y están dirigidos exclusivamente
            al destinatario indicado.
          </p>
        </td>
      </tr>

    </table>
    <!-- ══ FIN CARD ═══════════════════════════════════════════════════════ -->

  </td></tr>
</table>
</body>
</html>`;

    const subject = `Cotización Corporativa ${projectName ? `N° ${projectName}` : "de Flota"} — Pompeyo Carrasco Empresas y Flotas`;

    const resend    = new Resend(process.env.RESEND_API_KEY);
    const sendOpts: Parameters<typeof resend.emails.send>[0] = {
      from:    FROM_EMAIL,
      to,
      subject,
      html,
    };
    if (sellerEmail) sendOpts.replyTo = sellerEmail;
    if (pdfBase64) {
      sendOpts.attachments = [{
        filename: pdfFilename || "Cotizacion.pdf",
        content:  pdfBase64,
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
