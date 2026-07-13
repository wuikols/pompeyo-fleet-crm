import { NextResponse } from "next/server";
import { Resend } from "resend";
import { prisma } from "@/lib/prisma";

const fmt = (v: number) =>
  new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", minimumFractionDigits: 0 }).format(v);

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
      calculatedVehicles = [],
      calculatedAccessories = [],
      conditions = {},
    } = body;

    if (!to) {
      return NextResponse.json({ error: "El correo de destinatario es requerido." }, { status: 400 });
    }

    const today = new Date().toLocaleDateString("es-CL", {
      day: "2-digit",
      month: "long",
      year: "numeric",
    });

    const base        = process.env.NEXT_PUBLIC_BASE_URL || "https://pompeyo.vercel.app";
    const logoUrl     = `${base}/logo-empresas-flotas-blanca.png`;  // letras blancas para fondo azul y oscuro

    // Totales
    const neto = Math.round((totalBruto || 0) / 1.19);
    const iva  = (totalBruto || 0) - neto;

    /* ── Filas de vehículos ─────────────────────────────────────────────── */
    const vehicleRows = (calculatedVehicles as any[]).map((v, i) => {
      const listaNet  = v.precioLista || 0;
      const descNet   = v.descuentoTotal$ || 0;
      const bonoNet   = v.bonoFinanciamiento || 0;
      const unitNet   = v.valorUniNeto || Math.max(0, listaNet - descNet - bonoNet);
      const unitBruto = Math.round(unitNet * 1.19);
      const totalNet  = v.totalLineaNeto || unitNet * (v.cantidad || 1);
      const totalBru  = v.totalLineaBruto || Math.round(totalNet * 1.19);
      const bg        = i % 2 === 0 ? "#ffffff" : "#f8fafc";
      const desc      = [v.marca, v.modelo || v.tipoVehiculo, v.anio].filter(Boolean).join(" · ");
      return `
        <tr style="background-color:${bg};">
          <td style="padding:7px 8px;font-size:12px;color:#1e293b;font-weight:700;text-align:center;">${v.cantidad}</td>
          <td style="padding:7px 8px;font-size:12px;color:#1e293b;">${desc || "—"}</td>
          <td style="padding:7px 8px;font-size:12px;color:#475569;text-align:right;">${fmt(listaNet)}</td>
          <td style="padding:7px 8px;font-size:12px;color:${descNet > 0 ? "#dc2626" : "#475569"};text-align:right;">${descNet > 0 ? `-${fmt(descNet)}` : "—"}</td>
          <td style="padding:7px 8px;font-size:12px;color:${bonoNet > 0 ? "#dc2626" : "#475569"};text-align:right;">${bonoNet > 0 ? `-${fmt(bonoNet)}` : "—"}</td>
          <td style="padding:7px 8px;font-size:12px;color:#1e293b;font-weight:600;text-align:right;">${fmt(unitNet)}</td>
          <td style="padding:7px 8px;font-size:12px;color:#1e293b;font-weight:600;text-align:right;">${fmt(unitBruto)}</td>
          <td style="padding:7px 8px;font-size:12px;color:#1e293b;font-weight:600;text-align:right;">${fmt(totalNet)}</td>
          <td style="padding:7px 8px;font-size:13px;color:#004de6;font-weight:700;text-align:right;">${fmt(totalBru)}</td>
        </tr>`;
    }).join("");

    const accessoryRows = (calculatedAccessories as any[]).map((a, i) => {
      const accNet    = a.precioUniNeto || 0;
      const accTotNet = a.totalNeto || accNet * (a.cantidad || 1);
      const accTotBru = Math.round(accTotNet * 1.19);
      const bg        = i % 2 === 0 ? "#f0f4ff" : "#e8eeff";
      return `
        <tr style="background-color:${bg};">
          <td style="padding:7px 8px;font-size:12px;color:#475569;text-align:center;">${a.cantidad}</td>
          <td style="padding:7px 8px;font-size:12px;color:#475569;">${a.descripcion || "Accesorio"}</td>
          <td colspan="6" style="padding:7px 8px;font-size:12px;color:#64748b;text-align:right;">Accesorio adicional</td>
          <td style="padding:7px 8px;font-size:13px;color:#004de6;font-weight:700;text-align:right;">${fmt(accTotBru)}</td>
        </tr>`;
    }).join("");

    /* ── Tabla de vehículos HTML ────────────────────────────────────────── */
    const vehicleTable = calculatedVehicles.length > 0 ? `
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
             style="border-collapse:collapse;border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;font-size:12px;margin-bottom:24px;">
        <thead>
          <tr style="background-color:#f1f5f9;">
            <th style="padding:8px;font-size:10px;color:#64748b;text-transform:uppercase;letter-spacing:0.5px;text-align:center;">Cant</th>
            <th style="padding:8px;font-size:10px;color:#64748b;text-transform:uppercase;letter-spacing:0.5px;text-align:left;">Descripción</th>
            <th style="padding:8px;font-size:10px;color:#64748b;text-transform:uppercase;letter-spacing:0.5px;text-align:right;">P. Lista</th>
            <th style="padding:8px;font-size:10px;color:#64748b;text-transform:uppercase;letter-spacing:0.5px;text-align:right;">Descuento</th>
            <th style="padding:8px;font-size:10px;color:#64748b;text-transform:uppercase;letter-spacing:0.5px;text-align:right;">Bono F&amp;I</th>
            <th style="padding:8px;font-size:10px;color:#64748b;text-transform:uppercase;letter-spacing:0.5px;text-align:right;">Unit. Neto</th>
            <th style="padding:8px;font-size:10px;color:#64748b;text-transform:uppercase;letter-spacing:0.5px;text-align:right;">Unit. Bruto</th>
            <th style="padding:8px;font-size:10px;color:#64748b;text-transform:uppercase;letter-spacing:0.5px;text-align:right;">Tot. Neto</th>
            <th style="padding:8px;font-size:10px;color:#64748b;text-transform:uppercase;letter-spacing:0.5px;text-align:right;">Tot. Bruto</th>
          </tr>
        </thead>
        <tbody>
          ${vehicleRows}
          ${accessoryRows}
        </tbody>
        <tfoot>
          <tr style="background-color:#f0f4ff;border-top:2px solid #c7d7fd;">
            <td colspan="7" style="padding:10px 8px;"></td>
            <td style="padding:10px 8px;font-size:12px;color:#334155;font-weight:700;text-align:right;">TOTAL NETO:</td>
            <td style="padding:10px 8px;font-size:13px;color:#1e293b;font-weight:700;text-align:right;">${fmt(neto)}</td>
          </tr>
          <tr style="background-color:#e8eeff;">
            <td colspan="7" style="padding:8px;"></td>
            <td style="padding:8px;font-size:13px;color:#004de6;font-weight:800;text-align:right;">TOTAL BRUTO:</td>
            <td style="padding:8px;font-size:15px;color:#004de6;font-weight:800;text-align:right;">${fmt(totalBruto || 0)}</td>
          </tr>
        </tfoot>
      </table>` : "";

    /* ── Condiciones ────────────────────────────────────────────────────── */
    const condRows = [
      ["Plazo de Entrega", conditions?.plazoEntrega || "Inmediata a la confirmación de orden de compra."],
      ["Lugar de Entrega", conditions?.lugarEntrega || "Avda Salvador 2288, Ñuñoa (Flotas Pompeyo)."],
      ["Garantía Oficial", conditions?.garantia    || "3 años o 100.000 km (lo que ocurra primero)."],
      ["Forma de Pago",    "Crédito Directo Pompeyo Carrasco / Leasing Financiero."],
    ].map(([label, value]) => `
      <tr>
        <td style="padding:5px 0;font-size:12px;color:#475569;font-weight:700;width:150px;vertical-align:top;">${label}:</td>
        <td style="padding:5px 0;font-size:12px;color:#475569;">${value}</td>
      </tr>`).join("");

    /* ─── Cuerpo del mensaje en HTML ────────────────────────────────────── */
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

    <!-- ══ CARD ═══════════════════════════════════════════════════════════ -->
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

          <!-- Encabezado -->
          <h1 style="margin:0 0 6px;font-size:22px;font-weight:700;color:#0f172a;line-height:1.3;">
            Cotización de Flota
          </h1>
          <p style="margin:0 0 4px;font-size:13px;color:#94a3b8;">${today}</p>
          <p style="margin:0 0 28px;font-size:14px;font-weight:700;color:#004de6;letter-spacing:0.3px;">
            Folio: ${projectName || "—"}
          </p>

          <p style="margin:0 0 8px;font-size:15px;color:#1e293b;line-height:1.6;">
            Estimado/a <strong style="color:#0f172a;">${toName || clientName || "Cliente"}</strong>,
          </p>
          <p style="margin:0 0 28px;font-size:14px;color:#475569;line-height:1.7;">
            Le hacemos llegar la cotización corporativa de flota
            <strong style="color:#1e293b;">"${projectName || "Proyecto"}"</strong>
            preparada especialmente por nuestro equipo de Flotas B2B.
            El detalle completo se encuentra a continuación y el documento PDF se adjunta a este correo.
          </p>

          <!-- AVISO ADJUNTO PDF -->
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
                 style="background-color:#fff7ed;border:1px solid #fed7aa;border-radius:10px;margin:0 0 28px;">
            <tr>
              <td style="padding:14px 18px;">
                <p style="margin:0;font-size:13px;color:#9a3412;line-height:1.6;">
                  📎 <strong>El PDF de la cotización va adjunto a este correo</strong> listo para revisar, imprimir y firmar.
                  Si no aparece en la bandeja, revise la carpeta de spam.
                </p>
              </td>
            </tr>
          </table>

          <!-- TABLA DE VEHÍCULOS -->
          ${vehicleTable}

          <!-- CONDICIONES + TOTALES -->
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
                 style="margin:0 0 28px;">
            <tr>
              <!-- Condiciones -->
              <td style="vertical-align:top;padding-right:20px;">
                <p style="margin:0 0 10px;font-size:10px;font-weight:700;color:#94a3b8;
                           text-transform:uppercase;letter-spacing:0.8px;">
                  Condiciones Generales
                </p>
                <table role="presentation" cellpadding="0" cellspacing="0">
                  ${condRows}
                  <tr>
                    <td colspan="2" style="padding-top:10px;font-size:11px;color:#94a3b8;font-style:italic;">
                      * ${conditions?.comentario || "Precios válidos según disponibilidad de inventario o hasta la fecha de vigencia."}
                    </td>
                  </tr>
                </table>
              </td>
              <!-- Totales -->
              <td style="vertical-align:bottom;width:220px;">
                <table role="presentation" width="220" cellpadding="0" cellspacing="0"
                       style="background-color:#f0f4ff;border:1px solid #c7d7fd;border-radius:10px;overflow:hidden;">
                  <tr>
                    <td style="padding:6px 14px;font-size:12px;color:#475569;">Subtotal Neto:</td>
                    <td style="padding:6px 14px;font-size:12px;color:#1e293b;font-weight:700;text-align:right;">${fmt(neto)}</td>
                  </tr>
                  <tr>
                    <td style="padding:6px 14px;font-size:12px;color:#475569;">IVA (19%):</td>
                    <td style="padding:6px 14px;font-size:12px;color:#1e293b;font-weight:700;text-align:right;">${fmt(iva)}</td>
                  </tr>
                  <tr style="border-top:1px solid #c7d7fd;">
                    <td style="padding:8px 14px;font-size:12px;color:#334155;font-weight:700;">TOTAL NETO:</td>
                    <td style="padding:8px 14px;font-size:12px;color:#1e293b;font-weight:700;text-align:right;">${fmt(neto)}</td>
                  </tr>
                  <tr style="background-color:#004de6;">
                    <td style="padding:10px 14px;font-size:13px;color:#ffffff;font-weight:800;">TOTAL BRUTO:</td>
                    <td style="padding:10px 14px;font-size:15px;color:#ffffff;font-weight:800;text-align:right;">${fmt(totalBruto || 0)}</td>
                  </tr>
                </table>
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
    <!-- ══ FIN CARD ════════════════════════════════════════════════════════ -->

  </td></tr>
</table>
</body>
</html>`;

    const subject = `Cotización Corporativa ${projectName ? `N° ${projectName}` : "de Flota"} — Pompeyo Carrasco Empresas y Flotas`;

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

    const resend    = new Resend(process.env.RESEND_API_KEY);
    const sendOpts: Parameters<typeof resend.emails.send>[0] = {
      from:    fromSender,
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
        filename: pdfFilename || "Cotizacion.pdf",
        content:  pdfBase64,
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
            description: `Cotización ${projectName || ""} enviada por correo a ${to}`,
            clientId,
            userId: null,
          }),
        });
      } catch (logErr) {
        console.warn("No se pudo registrar actividad de email:", logErr);
      }
    }

    if (projectName) {
      try {
        const currentQuote = await prisma.quote.findUnique({ where: { id: projectName } });
        if (currentQuote && (currentQuote.status === "borrador" || currentQuote.status === "vigente")) {
          await prisma.quote.update({
            where: { id: projectName },
            data: { sentAt: new Date(), status: "enviada" }
          });
        } else if (currentQuote) {
          await prisma.quote.update({
            where: { id: projectName },
            data: { sentAt: new Date() }
          });
        }

        if (quoteProjectId) {
          await prisma.quoteProject.update({
            where: { id: quoteProjectId },
            data: { salesStage: "Cotización Enviada" }
          });
        }
      } catch (prismaErr) {
        console.warn("No se pudo actualizar estado de la cotización en DB:", prismaErr);
      }
    }

    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("Error send quote email:", e);
    return NextResponse.json({ error: "Error interno." }, { status: 500 });
  }
}
