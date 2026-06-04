// Builder único de la minuta. Devuelve HTML con estilos inline (NO depende de
// Tailwind JIT) para que renderice idéntico en:
//  - preview on-screen (dangerouslySetInnerHTML)
//  - PDF server-side (Playwright page.setContent)
//
// Las dos tablas usan table-layout: fixed con anchos explícitos para que el
// texto de los headers y las celdas quede perfectamente alineado a la izquierda
// dentro de su columna.

export type MinutaForRender = {
  folio?: string | null;
  fecha?: string | null;
  horaInicio?: string | null;
  horaFin?: string | null;
  modalidad?: string | null;
  motivo?: string | null;
  resumen?: string | null;
  proximosPasos?: string | null;
  participantesPompeyo?: string[] | null;
  participantesCliente?: string[] | null;
  vehiculosDiscutidos?: Array<{ marca?: string; modelo?: string; version?: string; cantidad?: number }> | null;
  acuerdos?: Array<{ acuerdo?: string; responsable?: string; fechaLimite?: string | null }> | null;
  quoteProjectFolio?: string | null;
};

export type BuildMinutaOpts = {
  minuta: MinutaForRender;
  clientName: string;
  widthPx: number;
  outerPaddingPx: number;
  // En el cliente se usa window.location.origin para el logo; en el server se
  // pasa un data URI base64 (logoSrc). Pasar cualquiera.
  logoSrc: string;
};

export function buildMinutaInlineHtml(opts: BuildMinutaOpts): string {
  const { minuta, clientName, widthPx, outerPaddingPx, logoSrc } = opts;
  const folioDisplay = minuta.folio || "MIN-BORRADOR";
  const pompeyoNames = (minuta.participantesPompeyo || []).filter(Boolean).join(", ") || "-";
  const clienteNames = (minuta.participantesCliente || []).filter(Boolean).join(", ") || "-";

  const rowTdLeft = "padding:7px 12px;border-bottom:1px solid #f1f5f9;vertical-align:middle;line-height:1.4;text-align:left;";
  const rowTdCenter = "padding:7px 12px;border-bottom:1px solid #f1f5f9;vertical-align:middle;line-height:1.4;text-align:center;";

  const vehiculosRows = (minuta.vehiculosDiscutidos || []).length > 0
    ? (minuta.vehiculosDiscutidos || []).map((v) => `<tr><td style="${rowTdLeft}font-weight:600;color:#1e293b;">${[v.marca, v.modelo].filter(Boolean).join(" ") || "-"}</td><td style="${rowTdLeft}color:#475569;">${v.version || "-"}</td><td style="${rowTdCenter}font-weight:600;color:#1e293b;">${v.cantidad || 1}</td></tr>`).join("")
    : '<tr><td colspan="3" style="padding:10px 12px;color:#94a3b8;font-style:italic;text-align:center;vertical-align:middle;">No se registraron vehículos.</td></tr>';

  const acuerdosRows = (minuta.acuerdos || []).length > 0
    ? (minuta.acuerdos || []).map((a) => `<tr><td style="${rowTdLeft}font-weight:600;color:#1e293b;">${a.acuerdo || "-"}</td><td style="${rowTdLeft}color:#334155;">${a.responsable || "-"}</td><td style="${rowTdLeft}color:#334155;">${a.fechaLimite ? new Date(a.fechaLimite).toLocaleDateString('es-CL') : '-'}</td></tr>`).join("")
    : '<tr><td colspan="3" style="padding:10px 12px;color:#94a3b8;font-style:italic;text-align:center;vertical-align:middle;">No se registraron acuerdos.</td></tr>';

  const sectionLabel = (text: string) => `<div style="font-size:9px;font-weight:500;color:#94a3b8;text-transform:uppercase;letter-spacing:0.05em;margin-bottom:8px;">${text}</div>`;
  const thLeft = 'padding:6px 12px;font-weight:500;color:#64748b;text-transform:uppercase;letter-spacing:0.05em;font-size:10px;text-align:left;vertical-align:middle;line-height:1.4;';
  const thCenter = 'padding:6px 12px;font-weight:500;color:#64748b;text-transform:uppercase;letter-spacing:0.05em;font-size:10px;text-align:center;vertical-align:middle;line-height:1.4;';
  const cardBoxedSm = "border:1px solid #e2e8f0;border-radius:12px;font-size:10px;color:#334155;padding:10px 12px;white-space:pre-wrap;line-height:1.5;box-shadow:0 1px 2px rgba(15,23,42,0.04);";

  return `
  <div style="width:${widthPx}px;padding:${outerPaddingPx}px;font-family:'Inter',ui-sans-serif,system-ui,-apple-system,sans-serif;font-size:12px;line-height:1.5;color:#0f172a;background:#ffffff;box-sizing:border-box;min-height:1122px;display:flex;flex-direction:column;">
    <!-- CONTENIDO (flex:1 para empujar footer al fondo) -->
    <div style="flex:1 1 auto;">

    <!-- HEADER -->
    <div style="display:flex;justify-content:space-between;align-items:flex-start;padding-bottom:16px;border-bottom:2px solid #f1f5f9;margin-bottom:24px;gap:16px;">
      <div style="flex:1 1 auto;min-width:0;">
        <img src="${logoSrc}" style="height:48px;width:auto;object-fit:contain;margin-bottom:8px;display:block;" alt="Pompeyo Carrasco Flotas Logo" onerror="this.style.display='none'" />
        <div style="font-size:10px;color:#64748b;line-height:1.6;max-width:320px;">
          <strong>Pompeyo Carrasco SpA</strong><br/>
          RUT: 81.318.700-0<br/>
          Casa Matriz: Avenida Irarrázaval 965, Ñuñoa, Santiago<br/>
          Sucursal Flotas: Avda Salvador 2288, Ñuñoa<br/>
          Mesa Central: 600 006 1300 | flotastellantis@pompeyo.cl
        </div>
      </div>
      <div style="flex:0 0 auto;">
        <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:12px;text-align:left;min-width:220px;">
          <div style="font-size:9px;font-weight:500;color:#94a3b8;text-transform:uppercase;letter-spacing:0.05em;margin-bottom:2px;">Minuta Corporativa</div>
          <div style="font-size:16px;font-weight:600;color:#1e293b;letter-spacing:-0.015em;margin-bottom:6px;">FOLIO: ${folioDisplay}</div>
          <table style="width:100%;font-size:10px;color:#475569;border-collapse:collapse;">
            <tr><td style="padding:1px 0;vertical-align:middle;">Fecha Emisión:</td><td style="padding:1px 0;text-align:right;font-weight:700;color:#1e293b;vertical-align:middle;">${minuta.fecha || '-'}</td></tr>
            <tr><td style="padding:1px 0;vertical-align:middle;">Horario:</td><td style="padding:1px 0;text-align:right;font-weight:700;color:#1e293b;vertical-align:middle;">${minuta.horaInicio || '-'} - ${minuta.horaFin || '-'}</td></tr>
            <tr><td style="padding:1px 0;vertical-align:middle;">Modalidad:</td><td style="padding:1px 0;text-align:right;font-weight:700;color:#2563eb;vertical-align:middle;text-transform:capitalize;">${minuta.modalidad || '-'}</td></tr>
            ${minuta.quoteProjectFolio ? `<tr><td style="padding:1px 0;vertical-align:middle;">Ref. Cotización:</td><td style="padding:1px 0;text-align:right;font-weight:700;color:#2563eb;vertical-align:middle;">${minuta.quoteProjectFolio}</td></tr>` : ''}
          </table>
        </div>
      </div>
    </div>

    <!-- CLIENTE + PARTICIPANTES -->
    <div style="background:rgba(248,250,252,0.5);border-radius:12px;padding:16px;border:1px solid #f1f5f9;margin-bottom:24px;">
      <table style="width:100%;border-collapse:collapse;font-size:10px;table-layout:fixed;">
        <tr>
          <td style="width:40%;vertical-align:middle;padding-right:16px;border-right:1px solid #f1f5f9;">
            <div style="font-size:9px;font-weight:500;color:#94a3b8;text-transform:uppercase;letter-spacing:0.05em;margin-bottom:4px;">Datos del Cliente y Reunión</div>
            <div style="font-weight:600;font-size:12px;color:#1e293b;margin-bottom:2px;line-height:1.3;">${clientName || "Cliente"}</div>
            <div style="font-size:10px;color:#475569;"><span style="font-weight:500;color:#94a3b8;">Motivo:</span> ${minuta.motivo || '-'}</div>
          </td>
          <td style="width:60%;vertical-align:middle;padding-left:16px;">
            <div style="font-size:9px;font-weight:500;color:#94a3b8;text-transform:uppercase;letter-spacing:0.05em;margin-bottom:4px;">Participantes</div>
            <table style="width:100%;border-collapse:collapse;font-size:10px;color:#475569;table-layout:fixed;">
              <tr><td style="font-weight:500;color:#94a3b8;padding:1px 0;white-space:nowrap;vertical-align:top;width:90px;">Pompeyo:</td><td style="padding:1px 0;vertical-align:top;color:#334155;">${pompeyoNames}</td></tr>
              <tr><td style="font-weight:500;color:#94a3b8;padding:1px 0;white-space:nowrap;vertical-align:top;width:90px;">Cliente:</td><td style="padding:1px 0;vertical-align:top;color:#334155;">${clienteNames}</td></tr>
            </table>
          </td>
        </tr>
      </table>
    </div>

    <!-- RESUMEN -->
    <div style="margin-bottom:24px;">
      ${sectionLabel("Resumen y Temas Tratados")}
      <div style="${cardBoxedSm}">${minuta.resumen || "Sin resumen."}</div>
    </div>

    <!-- VEHÍCULOS -->
    <div style="margin-bottom:24px;">
      ${sectionLabel("Vehículos de Interés Discutidos")}
      <div style="border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;box-shadow:0 1px 2px rgba(15,23,42,0.04);">
        <table style="width:100%;font-size:10px;border-collapse:collapse;table-layout:fixed;">
          <colgroup><col style="width:55%;"/><col style="width:32%;"/><col style="width:13%;"/></colgroup>
          <thead><tr style="background:#f8fafc;border-bottom:1px solid #e2e8f0;"><th style="${thLeft}">Descripción del Vehículo</th><th style="${thLeft}">Versión</th><th style="${thCenter}">Cant</th></tr></thead>
          <tbody>${vehiculosRows}</tbody>
        </table>
      </div>
    </div>

    <!-- ACUERDOS -->
    <div style="margin-bottom:24px;">
      ${sectionLabel("Acuerdos y Compromisos")}
      <div style="border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;box-shadow:0 1px 2px rgba(15,23,42,0.04);">
        <table style="width:100%;font-size:10px;border-collapse:collapse;table-layout:fixed;">
          <colgroup><col style="width:50%;"/><col style="width:30%;"/><col style="width:20%;"/></colgroup>
          <thead><tr style="background:#f8fafc;border-bottom:1px solid #e2e8f0;"><th style="${thLeft}">Acuerdo</th><th style="${thLeft}">Responsable</th><th style="${thLeft}">Fecha Límite</th></tr></thead>
          <tbody>${acuerdosRows}</tbody>
        </table>
      </div>
    </div>

    <!-- PRÓXIMOS PASOS -->
    <div style="margin-bottom:16px;">
      ${sectionLabel("Próximos Pasos")}
      <div style="${cardBoxedSm}">${minuta.proximosPasos || "-"}</div>
    </div>

    </div><!-- /CONTENIDO -->

    <!-- FOOTER siempre al pie -->
    <div style="padding-top:10px;border-top:1px solid #e2e8f0;margin-top:24px;text-align:center;font-size:9px;color:#94a3b8;line-height:1.4;flex-shrink:0;">
      Este documento constituye un registro formal de la reunión generada por Pompeyo Fleet CRM.
    </div>
  </div>`;
}

// Documento HTML completo para server-side (Playwright). Envuelve el fragmento
// del builder con <!doctype html>, fuente Inter via Google Fonts, y @page A4.
export function buildMinutaHtmlDocument(opts: {
  minuta: MinutaForRender;
  clientName: string;
  logoSrc: string;
}): string {
  const fragment = buildMinutaInlineHtml({
    minuta: opts.minuta,
    clientName: opts.clientName,
    logoSrc: opts.logoSrc,
    widthPx: 760,
    outerPaddingPx: 0,
  });
  return `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <title>Minuta ${opts.minuta.folio || "MIN-BORRADOR"}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
  <style>
    @page { size: A4; margin: 12mm; }
    html, body { margin: 0; padding: 0; background: #ffffff; }
    body { font-family: 'Inter', ui-sans-serif, system-ui, -apple-system, sans-serif; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  </style>
</head>
<body>
${fragment}
</body>
</html>`;
}
