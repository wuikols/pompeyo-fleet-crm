import { NextResponse } from "next/server";
import { Resend } from "resend";

const FROM_EMAIL =
  process.env.RESEND_FROM_EMAIL ||
  "Pompeyo Empresas y Flotas <onboarding@resend.dev>";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const {
      to,
      toName,
      clientName,
      minutaFolio,
      quoteProjectFolio,
      fecha,
      motivo,
      resumen,
      proximosPasos,
      acuerdos = [],
      participantesPompeyo = [],
      participantesCliente = [],
      sellerName,
      sellerEmail,
      sellerPhone,
      sellerPosition,
      sellerBranchAddress,
      pdfBase64,
      pdfFilename,
      clientId,
      minutaId,
    } = body;

    if (!to) {
      return NextResponse.json(
        { error: "El correo de destinatario es requerido." },
        { status: 400 }
      );
    }

    const base = process.env.NEXT_PUBLIC_BASE_URL || "https://pompeyo.vercel.app";
    const logoUrl = `${base}/logo-empresas-flotas-blanca.png`;

    const pompeyoStr = (participantesPompeyo as string[]).filter(Boolean).join(", ") || "-";
    const clienteStr = (participantesCliente as string[]).filter(Boolean).join(", ") || "-";

    /* ── Tabla de acuerdos ──────────────────────────────────────────────── */
    const acuerdosRows = (acuerdos as any[]).length > 0
      ? (acuerdos as any[]).map((a: any, i: number) => {
          const bg = i % 2 === 0 ? "#ffffff" : "#f8fafc";
          return `<tr style="background-color:${bg};">
            <td style="padding:7px 12px;font-size:12px;color:#1e293b;font-weight:600;">${a.acuerdo || "-"}</td>
            <td style="padding:7px 12px;font-size:12px;color:#334155;">${a.responsable || "-"}</td>
            <td style="padding:7px 12px;font-size:12px;color:#334155;">${a.fechaLimite ? new Date(a.fechaLimite).toLocaleDateString("es-CL") : "-"}</td>
          </tr>`;
        }).join("")
      : "";

    const acuerdosTable = (acuerdos as any[]).length > 0 ? `
      <p style="margin:0 0 10px;font-size:10px;font-weight:700;color:#94a3b8;text-transform:uppercase;letter-spacing:0.8px;">
        Acuerdos y Compromisos
      </p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
             style="border-collapse:collapse;border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;font-size:12px;margin-bottom:24px;">
        <thead>
          <tr style="background-color:#f1f5f9;">
            <th style="padding:8px 12px;font-size:10px;color:#64748b;text-transform:uppercase;letter-spacing:0.5px;text-align:left;">Acuerdo</th>
            <th style="padding:8px 12px;font-size:10px;color:#64748b;text-transform:uppercase;letter-spacing:0.5px;text-align:left;">Responsable</th>
            <th style="padding:8px 12px;font-size:10px;color:#64748b;text-transform:uppercase;letter-spacing:0.5px;text-align:left;">Fecha Límite</th>
          </tr>
        </thead>
        <tbody>${acuerdosRows}</tbody>
      </table>` : "";

    /* ── HTML del email ─────────────────────────────────────────────────── */
    const html = `<!DOCTYPE html>
<html lang="es" xmlns="http://www.w3.org/1999/xhtml">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Minuta de Reunión ${minutaFolio || ""} — Pompeyo Flotas</title>
</head>
<body style="margin:0;padding:0;background-color:#eef2f7;font-family:Arial,Helvetica,sans-serif;-webkit-text-size-adjust:100%;">

<table role="presentation" width="100%" cellpadding="0" cellspacing="0"
       style="background-color:#eef2f7;padding:40px 16px;">
  <tr><td align="center">

    <!-- CARD -->
    <table role="presentation" width="680" cellpadding="0" cellspacing="0"
           style="max-width:680px;width:100%;border-radius:16px;overflow:hidden;
                  box-shadow:0 8px 40px rgba(0,0,0,0.10);">

      <!-- HEADER AZUL -->
      <tr>
        <td style="background:linear-gradient(135deg,#004de6 0%,#0035a8 100%);
                   padding:32px 44px;text-align:center;">
          <img src="${logoUrl}"
               alt="Pompeyo Carrasco Empresas y Flotas"
               width="220" height="58"
               style="display:block;margin:0 auto;height:58px;width:auto;border:0;" />
        </td>
      </tr>

      <!-- BANDA NARANJA -->
      <tr>
        <td style="background-color:#ff5c00;height:4px;font-size:0;line-height:0;">&nbsp;</td>
      </tr>

      <!-- CUERPO BLANCO -->
      <tr>
        <td style="background-color:#ffffff;padding:44px 44px 32px;">

          <h1 style="margin:0 0 6px;font-size:22px;font-weight:700;color:#0f172a;line-height:1.3;">
            Minuta de Reunión
          </h1>
          ${minutaFolio ? `<p style="margin:0 0 4px;font-size:13px;font-weight:700;color:#004de6;letter-spacing:0.3px;">Folio: ${minutaFolio}</p>` : ""}
          ${quoteProjectFolio ? `<p style="margin:0 0 4px;font-size:13px;color:#475569;">Ref. Cotización: <strong style="color:#1e293b;">${quoteProjectFolio}</strong></p>` : ""}
          <p style="margin:0 0 28px;font-size:13px;color:#94a3b8;">${fecha || ""}</p>

          <p style="margin:0 0 8px;font-size:15px;color:#1e293b;line-height:1.6;">
            Estimado/a <strong style="color:#0f172a;">${toName || clientName || "Cliente"}</strong>,
          </p>
          <p style="margin:0 0 28px;font-size:14px;color:#475569;line-height:1.7;">
            Le hacemos llegar la <strong style="color:#1e293b;">Minuta de Reunión ${minutaFolio ? `"${minutaFolio}"` : ""}</strong>
            correspondiente a la reunión sostenida con nuestro equipo de Flotas B2B.
            ${quoteProjectFolio ? `Esta reunión se enmarca en la cotización <strong style="color:#1e293b;">${quoteProjectFolio}</strong>.` : ""}
            El documento PDF se adjunta a este correo para su registro.
          </p>

          <!-- RESUMEN DATOS REUNIÓN -->
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
                 style="background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;margin:0 0 28px;">
            <tr>
              <td style="padding:18px 20px;">
                <p style="margin:0 0 12px;font-size:10px;font-weight:700;color:#94a3b8;text-transform:uppercase;letter-spacing:0.8px;">
                  Datos de la Reunión
                </p>
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                  <tr>
                    <td style="padding:3px 0;font-size:12px;color:#64748b;font-weight:700;width:160px;vertical-align:top;">Fecha:</td>
                    <td style="padding:3px 0;font-size:12px;color:#1e293b;">${fecha || "-"}</td>
                  </tr>
                  <tr>
                    <td style="padding:3px 0;font-size:12px;color:#64748b;font-weight:700;vertical-align:top;">Motivo:</td>
                    <td style="padding:3px 0;font-size:12px;color:#1e293b;">${motivo || "-"}</td>
                  </tr>
                  <tr>
                    <td style="padding:3px 0;font-size:12px;color:#64748b;font-weight:700;vertical-align:top;">Participantes Pompeyo:</td>
                    <td style="padding:3px 0;font-size:12px;color:#1e293b;">${pompeyoStr}</td>
                  </tr>
                  <tr>
                    <td style="padding:3px 0;font-size:12px;color:#64748b;font-weight:700;vertical-align:top;">Participantes Cliente:</td>
                    <td style="padding:3px 0;font-size:12px;color:#1e293b;">${clienteStr}</td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>

          <!-- RESUMEN -->
          ${resumen ? `
          <p style="margin:0 0 10px;font-size:10px;font-weight:700;color:#94a3b8;text-transform:uppercase;letter-spacing:0.8px;">
            Resumen de lo conversado
          </p>
          <p style="margin:0 0 28px;font-size:13px;color:#334155;line-height:1.7;white-space:pre-wrap;">${resumen}</p>
          ` : ""}

          <!-- PRÓXIMOS PASOS -->
          ${proximosPasos ? `
          <p style="margin:0 0 10px;font-size:10px;font-weight:700;color:#94a3b8;text-transform:uppercase;letter-spacing:0.8px;">
            Próximos Pasos
          </p>
          <p style="margin:0 0 28px;font-size:13px;color:#334155;line-height:1.7;white-space:pre-wrap;">${proximosPasos}</p>
          ` : ""}

          <!-- ACUERDOS -->
          ${acuerdosTable}

          <!-- AVISO ADJUNTO PDF -->
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
                 style="background-color:#fff7ed;border:1px solid #fed7aa;border-radius:10px;margin:0 0 28px;">
            <tr>
              <td style="padding:14px 18px;">
                <p style="margin:0;font-size:13px;color:#9a3412;line-height:1.6;">
                  <strong>Adjunto:</strong> El PDF de la minuta va adjunto a este correo.
                  Si no aparece en la bandeja, revise la carpeta de spam.
                </p>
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
        <td style="background-color:#1e293b;padding:28px 44px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
            <tr>
              <td style="vertical-align:top;">
                <p style="margin:0 0 5px;font-size:15px;font-weight:700;color:#ffffff;">
                  ${sellerName || "Ejecutivo de Flotas"}
                </p>
                ${sellerPosition
                  ? `<p style="margin:0 0 3px;font-size:12px;color:#94a3b8;">${sellerPosition}</p>`
                  : ""}
                <p style="margin:0 0 3px;font-size:12px;color:#cbd5e1;font-weight:600;">
                  Pompeyo Carrasco SpA
                </p>
                ${sellerBranchAddress
                  ? `<p style="margin:4px 0 0;font-size:12px;color:#94a3b8;"><span style="color:#64748b;font-weight:700;">Dir:</span> ${sellerBranchAddress}</p>`
                  : ""}
                ${sellerPhone
                  ? `<p style="margin:2px 0 0;font-size:12px;color:#94a3b8;"><span style="color:#64748b;font-weight:700;">Tel:</span> ${sellerPhone}</p>`
                  : ""}
                ${sellerEmail
                  ? `<p style="margin:2px 0 0;font-size:12px;color:#94a3b8;"><span style="color:#64748b;font-weight:700;">Email:</span> ${sellerEmail}</p>`
                  : ""}
              </td>
              <td style="vertical-align:middle;text-align:right;width:140px;padding-left:16px;">
                <img src="${logoUrl}"
                     alt="Pompeyo" width="120" height="32"
                     style="height:32px;width:auto;opacity:0.8;border:0;" />
              </td>
            </tr>
          </table>
        </td>
      </tr>

      <!-- PIE LEGAL -->
      <tr>
        <td style="background-color:#334155;padding:14px 44px;text-align:center;">
          <p style="margin:0;font-size:11px;color:#cbd5e1;line-height:1.7;">
            Pompeyo Carrasco SpA · RUT 81.318.700-0 · Av. Irarrázaval 965, Ñuñoa, Santiago · 600 006 1300<br />
            Este mensaje y sus adjuntos son confidenciales y están dirigidos exclusivamente al destinatario indicado.
          </p>
        </td>
      </tr>

    </table>

  </td></tr>
</table>
</body>
</html>`;

    const subject = `Minuta de Reunión${minutaFolio ? ` ${minutaFolio}` : ""}${quoteProjectFolio ? ` — Ref. ${quoteProjectFolio}` : ""} — Pompeyo Carrasco Empresas y Flotas`;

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

    const resend = new Resend(process.env.RESEND_API_KEY);
    const sendOpts: Parameters<typeof resend.emails.send>[0] = {
      from: fromSender,
      to,
      subject,
      html,
    };
    if (sellerEmail) {
      sendOpts.replyTo = sellerEmail;
      // CC solo cuando hay dominio verificado y no es el sandbox de Resend
      if (process.env.RESEND_FROM_EMAIL && !fromEmailAddress.includes("resend.dev")) {
        sendOpts.cc = [sellerEmail];
      }
    }
    if (pdfBase64) {
      sendOpts.attachments = [{
        filename: pdfFilename || "Minuta.pdf",
        content: pdfBase64,
      }];
    }

    const { error: sendError } = await resend.emails.send(sendOpts);
    if (sendError) {
      console.error("Resend error:", sendError);
      return NextResponse.json({ error: "No se pudo enviar el correo." }, { status: 500 });
    }

    // Log activity
    if (clientId) {
      try {
        const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";
        await fetch(`${baseUrl}/api/activities`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type: "Email",
            description: `Minuta ${minutaFolio || minutaId || ""} enviada por correo a ${to}`,
            clientId,
            userId: null,
          }),
        });
      } catch (logErr) {
        console.warn("No se pudo registrar actividad de email:", logErr);
      }
    }

    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("Error send minuta email:", e);
    return NextResponse.json({ error: "Error interno." }, { status: 500 });
  }
}
