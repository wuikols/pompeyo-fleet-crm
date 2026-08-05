"use client";

import React from "react";
import {
  Document,
  Page,
  View,
  Text,
  Image,
  StyleSheet,
} from "@react-pdf/renderer";

// ─── Colores corporativos ───────────────────────────────────────────────────
const C = {
  blue:     "#004de6",
  blueDark: "#003bb3",
  orange:   "#ff5c00",
  s900:     "#0f172a",
  s800:     "#1e293b",
  s700:     "#334155",
  s600:     "#475569",
  s500:     "#64748b",
  s400:     "#94a3b8",
  s300:     "#cbd5e1",
  s200:     "#e2e8f0",
  s100:     "#f1f5f9",
  s50:      "#f8fafc",
  red:      "#dc2626",
  blue700:  "#1d4ed8",
  white:    "#ffffff",
};

// ─── Estilos ────────────────────────────────────────────────────────────────
const S = StyleSheet.create({
  // Página — flujo normal; el footer se posiciona con wrap={false} + spacer
  page: {
    fontFamily: "Helvetica",
    fontSize: 9,
    color: C.s900,
    backgroundColor: C.white,
    paddingTop: 34,
    paddingBottom: 50,
    paddingLeft: 28,
    paddingRight: 28,
    flexDirection: "column",
  },

  // ── Cabecera de continuación — fija en páginas 2+, empuja el contenido hacia abajo
  contHeaderWrap: {
    marginBottom: 10,
  },
  contHeaderLabel: {
    fontSize: 6.5,
    color: C.s400,
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 4,
  },

  // ── Espaciador: empuja el footer al fondo cuando el contenido es corto (1 pág.)
  spacer: { flexGrow: 1, minHeight: 16 },

  // ── Footer completo — nunca se parte (usar wrap={false} en la View) ──────────
  footerWrap: {
    paddingTop: 12,
    // Sin borde superior: el separador lo aporta `grid2` (justo encima de las
    // condiciones/totales). Tener ambos dibujaba una doble línea redundante.
  },

  // ── Encabezado ──────────────────────────────────────────────────────────
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    paddingBottom: 12,
    marginBottom: 12,
    borderBottomWidth: 2,
    borderBottomColor: C.s100,
    borderBottomStyle: "solid",
  },
  logo: { width: 130, height: 34, objectFit: "contain", objectPositionX: 0 },
  companyBlock: { marginTop: 6 },
  companyText: { fontSize: 7.5, color: C.s500, lineHeight: 1.6 },
  companyBold: { fontFamily: "Helvetica-Bold", color: C.s700 },

  // Folio box
  folioBox: {
    backgroundColor: C.s50,
    borderWidth: 1,
    borderColor: C.s200,
    borderRadius: 6,
    padding: 10,
    minWidth: 170,
    alignSelf: "flex-start",
  },
  folioLabel: {
    fontSize: 7,
    color: C.s400,
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 3,
  },
  folioNumber: {
    fontSize: 15,
    fontFamily: "Helvetica-Bold",
    color: C.s800,
    marginBottom: 7,
    letterSpacing: -0.3,
  },
  folioMeta: { flexDirection: "row", justifyContent: "space-between", marginBottom: 2 },
  folioMetaLabel: { fontSize: 7.5, color: C.s500 },
  folioMetaValue: { fontSize: 7.5, fontFamily: "Helvetica-Bold", color: C.s700 },
  folioStatus: { fontSize: 7.5, fontFamily: "Helvetica-Bold", color: C.blue },

  // ── Grid 3 columnas ─────────────────────────────────────────────────────
  grid3: {
    flexDirection: "row",
    backgroundColor: C.s50,
    borderWidth: 1,
    borderColor: C.s100,
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
    alignItems: "center",
  },
  g3colLeft: {
    flex: 1,
    borderRightWidth: 1,
    borderRightColor: C.s100,
    paddingRight: 10,
    marginRight: 2,
  },
  g3colMid: { flex: 1, paddingHorizontal: 10 },
  g3colRight: {
    flex: 1,
    borderLeftWidth: 1,
    borderLeftColor: C.s100,
    paddingLeft: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  sectionLabel: {
    fontSize: 7,
    color: C.s400,
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 5,
  },
  clientName: {
    fontSize: 12,
    fontFamily: "Helvetica-Bold",
    color: C.s800,
    marginBottom: 4,
    lineHeight: 1.2,
  },
  infoRow: { flexDirection: "row", marginBottom: 2 },
  infoLabel: { fontSize: 7.5, fontFamily: "Helvetica-Bold", color: C.s400, marginRight: 3, flexShrink: 0 },
  infoValue: { fontSize: 7.5, color: C.s600, flex: 1 },
  contactLine: { marginBottom: 3 },
  contactLabel: { fontSize: 7.5, fontFamily: "Helvetica-Bold", color: C.s400 },
  contactValue: { fontSize: 7.5, color: C.s600 },
  qrImg: { width: 65, height: 65 },
  contactBtn: {
    backgroundColor: C.blue,
    color: C.white,
    fontSize: 7,
    fontFamily: "Helvetica-Bold",
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 3,
    marginTop: 5,
    textTransform: "uppercase",
    letterSpacing: 0.3,
    textAlign: "center",
  },

  // ── Tabla de vehículos ──────────────────────────────────────────────────
  tableSection: { marginBottom: 12 },
  tableLabel: {
    fontSize: 7,
    color: C.s400,
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 5,
  },
  tableWrapper: {
    borderWidth: 1,
    borderColor: C.s200,
    borderRadius: 8,
    // El redondeo requiere que la cabecera (thead) redondee sus esquinas superiores
    // y la última fila las inferiores; si no, su fondo cuadrado asoma por el arco.
  },
  thead: {
    flexDirection: "row",
    backgroundColor: C.s50,
    borderBottomWidth: 1,
    borderBottomColor: C.s200,
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8,
    paddingVertical: 5,
    paddingHorizontal: 3,
  },
  // Última fila de la tabla: sin borde inferior y con esquinas inferiores redondeadas
  // para que calce con el wrapper redondeado (evita el fondo gris cuadrado asomando).
  trowLast: {
    borderBottomWidth: 0,
    borderBottomLeftRadius: 8,
    borderBottomRightRadius: 8,
  },
  // Indicador de continuación — aparece al pie del área de tabla en páginas intermedias
  continuaWrap: {
    position: "absolute",
    bottom: 114,          // justo encima del footerWrap (~100pt) + margen
    left: 28,
    right: 28,
    alignItems: "flex-end",
  },
  continuaText: {
    fontSize: 7,
    color: C.s400,
    fontFamily: "Helvetica-Oblique",
    // Sin fondo/borde/radio: un Text vacío (página única) no debe dibujar un recuadro
    // blanco ("globo") sobre la tabla. Cuando hay texto, sale como nota simple.
    paddingVertical: 3,
    paddingHorizontal: 8,
  },
  // Cabecera de continuación en página 2+ — con bordes redondeados arriba
  contTheadWrap: {
    borderWidth: 1,
    borderColor: C.s200,
    marginBottom: 0,
  },
  contThead: {
    flexDirection: "row",
    backgroundColor: C.s100,
    paddingVertical: 5,
    paddingHorizontal: 3,
  },
  th: {
    fontSize: 7,
    fontFamily: "Helvetica-Bold",
    color: C.s500,
    textTransform: "uppercase",
    letterSpacing: 0.2,
    paddingHorizontal: 3,
  },
  trow: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: C.s100,
    paddingVertical: 5,
    paddingHorizontal: 3,
    alignItems: "center",
  },
  trowAlt: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: C.s100,
    paddingVertical: 4,
    paddingHorizontal: 3,
    alignItems: "center",
    backgroundColor: "#f8fafc",
  },
  td: { fontSize: 8, color: C.s700, paddingHorizontal: 3, lineHeight: 1.3 },
  tdB: { fontSize: 8, fontFamily: "Helvetica-Bold", color: C.s800, paddingHorizontal: 3 },
  tdBB: { fontSize: 8, fontFamily: "Helvetica-Bold", color: C.s900, paddingHorizontal: 3 },
  tdRed: { fontSize: 8, color: C.red, paddingHorizontal: 3 },
  tdDescMarca: { fontSize: 8, fontFamily: "Helvetica-Bold", color: C.s800, lineHeight: 1.4 },
  tdDescModelo: { fontSize: 8, color: C.s700, lineHeight: 1.4 },
  tdDescAnio: { fontSize: 7.5, color: C.s400, marginTop: 1, lineHeight: 1.3 },
  tdEmpty: { fontSize: 8, color: C.s400, fontFamily: "Helvetica-Oblique" },

  // Columnas de la tabla (% del ancho de contenido)
  cCant:    { width: "5%" },
  cDesc:    { width: "22%" },
  cLista:   { width: "10%" },
  cDesc2:   { width: "9%" },
  cBono:    { width: "9%" },
  cUniNet:  { width: "11%" },
  cUniBru:  { width: "11%" },
  cTotNet:  { width: "11%" },
  cTotBru:  { width: "12%" },

  // ── Bloque inferior ─────────────────────────────────────────────────────
  bottomSection: { marginTop: 10 },
  grid2: {
    flexDirection: "row",
    gap: 14,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: C.s100,
    marginBottom: 12,
  },
  g2left: { flex: 1 },
  g2right: { alignItems: "flex-end", justifyContent: "flex-end" },

  // Condiciones
  condTitle: {
    fontSize: 7,
    color: C.s400,
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 7,
  },
  condRow: { flexDirection: "row", marginBottom: 5 },
  condLabel: {
    fontSize: 8,
    fontFamily: "Helvetica-Bold",
    color: C.s600,
    width: 85,
    flexShrink: 0,
  },
  condValue: { fontSize: 8, color: C.s600, flex: 1, lineHeight: 1.4 },
  condNote: {
    fontSize: 7.5,
    color: C.s500,
    fontFamily: "Helvetica-Oblique",
    marginTop: 7,
    paddingTop: 7,
    borderTopWidth: 1,
    borderTopColor: C.s100,
    lineHeight: 1.5,
  },

  // Totales
  totalsBox: {
    backgroundColor: C.s50,
    borderWidth: 1,
    borderColor: C.s200,
    borderRadius: 8,
    padding: 10,
    minWidth: 190,
  },
  totRow: { flexDirection: "row", justifyContent: "space-between", marginBottom: 4 },
  totLabel: { fontSize: 8, color: C.s500 },
  totValue: { fontSize: 8, fontFamily: "Helvetica-Bold", color: C.s800 },
  totDivider: { borderTopWidth: 1, borderTopColor: C.s200, marginVertical: 4 },
  totNetLabel: { fontSize: 8, fontFamily: "Helvetica-Bold", color: C.s700 },
  totNetValue: { fontSize: 8, fontFamily: "Helvetica-Bold", color: C.s800 },
  totBrutoLabel: { fontSize: 11, fontFamily: "Helvetica-Bold", color: C.blue700 },
  totBrutoValue: { fontSize: 13, fontFamily: "Helvetica-Bold", color: C.blue },

  // ── Firmas — posición absoluta en el pie de la página ─────────────────
  // A4: 841.89pt altura. Márgenes: top 34, bottom 34 → contenido: 773pt
  // Firmas ocupa ~110pt + footer ~30pt + gap = reservamos ~160pt desde el fondo
  sigAbsoluteBlock: {
    position: "absolute",
    bottom: 58,          // 34 (margin) + 24 (footer)
    left: 28,
    right: 28,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: C.s200,
    backgroundColor: C.white,
  },
  sigGrid: { flexDirection: "row", gap: 16 },
  sigCol: { flex: 1, alignItems: "center" },
  sigLine: {
    width: 160,
    borderBottomWidth: 1,
    borderBottomColor: C.s300,
    height: 58,           // ~20 mm — espacio cómodo para firma
    marginBottom: 6,
  },
  sigName: { fontSize: 8, fontFamily: "Helvetica-Bold", color: C.s700, textAlign: "center" },
  sigRole: { fontSize: 7.5, color: C.s400, textAlign: "center", marginTop: 1 },

  // Footer — posición absoluta en el borde inferior
  footerAbsolute: {
    position: "absolute",
    bottom: 34,           // coincide con paddingBottom de la página
    left: 28,
    right: 28,
    borderTopWidth: 1,
    borderTopColor: C.s100,
    paddingTop: 5,
    fontSize: 7,
    color: C.s400,
    textAlign: "center",
    lineHeight: 1.5,
    backgroundColor: C.white,
  },
});

// ─── Helpers ────────────────────────────────────────────────────────────────
const fmt = (v: number) =>
  new Intl.NumberFormat("es-CL", {
    style: "currency",
    currency: "CLP",
    minimumFractionDigits: 0,
  }).format(v);

// ─── Props ───────────────────────────────────────────────────────────────────
import { FnIPDFPage } from "./FnIPDF";

export interface QuotePDFDocumentProps {
  quote: {
    id: string;
    client: string;
    date: string;
    amount: string;
    vehicles: number;
    status: string;
    validity: string;
  };
  calculatedVehicles?: any[];
  calculatedAccessories?: any[];
  conditions?: any;
  sellerName?: string;
  sellerPosition?: string;
  sellerEmail?: string;
  sellerPhone?: string;
  client?: any;
  logoDataUrl?: string;
  qrDataUrl?: string;
  fniSimulations?: any[];
}

export function TramitesPDFPage({ vehicles, logoDataUrl }: { vehicles: any[], logoDataUrl?: string }) {
  if (!vehicles || vehicles.length === 0) return null;

  return (
    <Page size="LETTER" style={S.page}>
      <View style={S.headerRow}>
        <View>
          {logoDataUrl ? (
            <Image src={logoDataUrl} style={S.logo} />
          ) : (
            <Text style={{ fontSize: 16, fontFamily: "Helvetica-Bold", color: C.blue }}>
              POMPEYO FLOTAS
            </Text>
          )}
        </View>
        <View style={S.folioBox}>
          <Text style={S.folioLabel}>Anexo de Cotización</Text>
          <Text style={S.folioNumber}>Detalle de Trámites</Text>
        </View>
      </View>
      <View style={{ marginBottom: 12 }}>
        <Text style={{ fontSize: 12, fontFamily: "Helvetica-Bold", color: C.s800, marginBottom: 8 }}>
          Resumen de Trámites e Impuestos por Vehículo
        </Text>
        {vehicles.map((v, i) => {
          const t = v.calcConfig?.tramites;
          if (!t) return null;
          return (
            <View key={i} style={{ marginBottom: 10, borderWidth: 1, borderColor: C.s200, borderRadius: 8, padding: 10, backgroundColor: C.s50 }}>
              <Text style={{ fontSize: 10, fontFamily: "Helvetica-Bold", color: C.s800, marginBottom: 6 }}>
                {v.cantidad}x {v.marca} {v.modelo} {v.version || ""}
              </Text>
              <View style={{ flexDirection: "row", gap: 20, fontSize: 8, color: C.s600 }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontFamily: "Helvetica-Bold", marginBottom: 3, color: C.s700, borderBottomWidth: 1, borderBottomColor: C.s200, paddingBottom: 2 }}>Impuestos (TMDP)</Text>
                  <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 2 }}>
                    <Text>Permiso de Circulación</Text>
                    <Text>{fmt(t.permisoFinal)}</Text>
                  </View>
                  <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 2 }}>
                    <Text>Impuesto Verde</Text>
                    <Text>{fmt(t.impVerdeFinal)}</Text>
                  </View>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontFamily: "Helvetica-Bold", marginBottom: 3, color: C.s700, borderBottomWidth: 1, borderBottomColor: C.s200, paddingBottom: 2 }}>Trámites Operacionales</Text>
                  <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 2 }}>
                    <Text>Contrato TAG</Text>
                    <Text>{fmt(t.contratoTag)}</Text>
                  </View>
                  <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 2 }}>
                    <Text>Inscripción RNVM</Text>
                    <Text>{fmt(t.inscripcion)}</Text>
                  </View>
                  <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 2 }}>
                    <Text>Seguro Obligatorio (SOAP)</Text>
                    <Text>{fmt(t.soap)}</Text>
                  </View>
                  <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 2 }}>
                    <Text>Gestión Administrativa</Text>
                    <Text>{fmt(t.tramites)}</Text>
                  </View>
                </View>
              </View>
              <View style={{ marginTop: 8, paddingTop: 6, borderTopWidth: 1, borderTopColor: C.s200, flexDirection: "row", justifyContent: "space-between" }}>
                <Text style={{ fontSize: 9, fontFamily: "Helvetica-Bold", color: C.s700 }}>Total Trámites por Unidad:</Text>
                <Text style={{ fontSize: 11, fontFamily: "Helvetica-Bold", color: C.blue }}>{fmt(t.total)}</Text>
              </View>
            </View>
          );
        })}
      </View>
    </Page>
  );
}

// ─── Componente principal ───────────────────────────────────────────────────
export function QuotePDFDocument({
  quote,
  calculatedVehicles,
  calculatedAccessories,
  conditions,
  sellerName,
  sellerPosition,
  sellerEmail,
  sellerPhone,
  client,
  logoDataUrl,
  qrDataUrl,
  fniSimulations = [],
}: QuotePDFDocumentProps) {
  const total   = typeof quote.amount === "string"
    ? parseFloat(quote.amount.replace(/[^0-9]/g, ""))
    : parseFloat(String(quote.amount));
  const neto    = Math.round(total / 1.19);
  const iva     = total - neto;

  // Cabecera de tabla para página 1 (fondo s50)
  const TableHeaders = () => (
    <View style={S.thead}>
      <Text style={[S.th, S.cCant]}>Cant</Text>
      <Text style={[S.th, S.cDesc]}>Descripción</Text>
      <Text style={[S.th, S.cLista]}>P. Lista</Text>
      <Text style={[S.th, S.cDesc2]}>Dscto.</Text>
      <Text style={[S.th, S.cBono]}>Bono F&I</Text>
      <Text style={[S.th, S.cUniNet]}>Unit. Neto</Text>
      <Text style={[S.th, S.cUniBru]}>Unit. Bruto</Text>
      <Text style={[S.th, S.cTotNet]}>Total Neto</Text>
      <Text style={[S.th, S.cTotBru]}>Total Bruto</Text>
    </View>
  );

  // Cabecera de tabla para páginas 2+ (fondo s100 más oscuro para diferenciar continuación)
  const ContTableHeaders = () => (
    <View style={S.contThead}>
      <Text style={[S.th, S.cCant]}>Cant</Text>
      <Text style={[S.th, S.cDesc]}>Descripción</Text>
      <Text style={[S.th, S.cLista]}>P. Lista</Text>
      <Text style={[S.th, S.cDesc2]}>Dscto.</Text>
      <Text style={[S.th, S.cBono]}>Bono F&I</Text>
      <Text style={[S.th, S.cUniNet]}>Unit. Neto</Text>
      <Text style={[S.th, S.cUniBru]}>Unit. Bruto</Text>
      <Text style={[S.th, S.cTotNet]}>Total Neto</Text>
      <Text style={[S.th, S.cTotBru]}>Total Bruto</Text>
    </View>
  );

  return (
    <Document
      title={`Cotización ${quote.id}`}
      author="Pompeyo Carrasco SpA"
      subject="Cotización Corporativa de Flota"
      creator="Pompeyo Flotas CRM"
    >
      <Page size="LETTER" style={S.page}>

        {/* ══ ENCABEZADO (fijo en todas las páginas, adaptativo) ══════════════════════ */}
        <View fixed render={({ pageNumber }) => {
          if (pageNumber === 1) {
            return (
              <View style={S.headerRow}>
                <View>
                  {logoDataUrl ? (
                    <Image src={logoDataUrl} style={S.logo} />
                  ) : (
                    <Text style={{ fontSize: 16, fontFamily: "Helvetica-Bold", color: C.blue }}>
                      POMPEYO FLOTAS
                    </Text>
                  )}
                  <View style={S.companyBlock}>
                    <Text style={S.companyText}>
                      <Text style={S.companyBold}>Pompeyo Carrasco SpA</Text>
                      {"  ·  RUT: 81.318.700-0\n"}
                      {"Casa Matriz: Av. Irarrázaval 965, Ñuñoa, Santiago\n"}
                      {"Sucursal Flotas: Avda Salvador 2288, Ñuñoa\n"}
                      {"600 006 1300  ·  flotaspro@pompeyo.cl"}
                    </Text>
                  </View>
                </View>

                <View style={S.folioBox}>
                  <Text style={S.folioLabel}>Cotización Corporativa</Text>
                  <Text style={S.folioNumber}>FOLIO: {quote.id}</Text>
                  <View style={S.folioMeta}>
                    <Text style={S.folioMetaLabel}>Fecha Emisión:</Text>
                    <Text style={S.folioMetaValue}>{quote.date}</Text>
                  </View>
                  <View style={S.folioMeta}>
                    <Text style={S.folioMetaLabel}>Fecha Validez:</Text>
                    <Text style={S.folioMetaValue}>{quote.validity}</Text>
                  </View>
                </View>
              </View>
            );
          }
          // Header simplificado para páginas 2+
          return (
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 15, paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: C.s100 }}>
              {logoDataUrl ? (
                <Image src={logoDataUrl} style={{ width: 100, height: 26, objectFit: "contain", objectPositionX: 0 }} />
              ) : (
                <Text style={{ fontSize: 14, fontFamily: "Helvetica-Bold", color: C.blue }}>POMPEYO FLOTAS</Text>
              )}
              <View style={{ alignItems: "flex-end" }}>
                <Text style={{ fontSize: 7, color: C.s400, textTransform: "uppercase" }}>Cotización Corporativa — Continuación</Text>
                <Text style={{ fontSize: 10, fontFamily: "Helvetica-Bold", color: C.s800 }}>FOLIO: {quote.id}</Text>
              </View>
            </View>
          );
        }} />

        {/* ══ CLIENTE / CONTACTO / QR ═════════════════════════════════════ */}
        <View style={S.grid3}>
          <View style={S.g3colLeft}>
            <Text style={S.sectionLabel}>Datos del Cliente</Text>
            <Text style={S.clientName}>{quote.client}</Text>
            <View style={S.infoRow}>
              <Text style={S.infoLabel}>RUT:</Text>
              <Text style={S.infoValue}>{client?.rut || "N/A"}</Text>
            </View>
            <View style={S.infoRow}>
              <Text style={S.infoLabel}>Dirección:</Text>
              <Text style={S.infoValue}>{client?.address || "N/A"}</Text>
            </View>
            <View style={S.infoRow}>
              <Text style={S.infoLabel}>Comuna:</Text>
              <Text style={S.infoValue}>{client?.comuna || "N/A"}</Text>
            </View>
            <View style={S.infoRow}>
              <Text style={S.infoLabel}>Región:</Text>
              <Text style={S.infoValue}>{client?.region || "N/A"}</Text>
            </View>
          </View>

          <View style={S.g3colMid}>
            <Text style={S.sectionLabel}>Contacto Comercial</Text>
            <View style={S.contactLine}>
              <Text style={S.contactLabel}>Ejecutivo: <Text style={S.contactValue}>{sellerName}</Text></Text>
            </View>
            <View style={S.contactLine}>
              <Text style={S.contactLabel}>Cargo: <Text style={S.contactValue}>{sellerPosition}</Text></Text>
            </View>
            <View style={S.contactLine}>
              <Text style={S.contactLabel}>Email: <Text style={S.contactValue}>{sellerEmail}</Text></Text>
            </View>
            <View style={S.contactLine}>
              <Text style={S.contactLabel}>Celular: <Text style={S.contactValue}>{sellerPhone}</Text></Text>
            </View>
          </View>

          <View style={S.g3colRight}>
            {qrDataUrl && <Image src={qrDataUrl} style={S.qrImg} />}
            <Text style={S.contactBtn}>Contacta a tu Vendedor</Text>
          </View>
        </View>

        {/* ══ TABLA DE VEHÍCULOS ══════════════════════════════════════════ */}
        <View style={S.tableSection}>
          <Text style={S.tableLabel}>Detalle de Flota Cotizada</Text>

          {/* Un único wrapper — encabezado + todas las filas.
              borderRadius:8 sin overflow:hidden → esquinas redondeadas
              en el inicio real (pág.1) y el fin real (última pág.) */}
          <View style={S.tableWrapper}>

            {/* Cabecera pág. 1 */}
            <TableHeaders />

            {/* Vehículos */}
            {calculatedVehicles && calculatedVehicles.length > 0 ? (
              calculatedVehicles.map((v: any, i: number) => {
                const listaNet  = v.precioLista || 0;
                const descNet   = v.descuentoTotal$ || 0;
                const bonoNet   = v.bonoFinanciamiento || 0;
                const unitNet   = v.valorUniNeto || Math.max(0, listaNet - descNet - bonoNet);
                const unitBruto = Math.round(unitNet * 1.19);
                const totalNet  = v.totalLineaNeto || unitNet * (v.cantidad || 1);
                const totalBru  = v.totalLineaBruto || Math.round(totalNet * 1.19);
                const marca     = v.marca || "";
                const modelo    = v.modelo || "—";
                const anio      = v.anio ? String(v.anio) : "";
                const tipo      = v.tipoVehiculo || "";
                const condicion = v.condicion || "Nuevo";
                // Última fila de la tabla (no hay accesorios después) → esquinas inferiores redondeadas.
                const isLastRow = i === calculatedVehicles.length - 1 && !(calculatedAccessories && calculatedAccessories.length > 0);
                return (
                  <View key={i} style={isLastRow ? [S.trow, S.trowLast] : S.trow} wrap={false}>
                    <Text style={[S.tdB, S.cCant]}>{v.cantidad}</Text>
                    <View style={[S.cDesc, { paddingHorizontal: 3 }]}>
                      {marca ? <Text style={S.tdDescMarca}>Marca: {marca}</Text> : null}
                      <Text style={S.tdDescModelo}>Modelo: {modelo}</Text>
                      {anio ? <Text style={S.tdDescAnio}>Año: {anio}</Text> : null}
                      <Text style={S.tdDescAnio}>Tipo: {tipo || "—"}</Text>
                      <Text style={S.tdDescAnio}>Condición: {condicion}</Text>
                    </View>
                    <Text style={[S.td, S.cLista]}>{fmt(listaNet)}</Text>
                    <Text style={[descNet > 0 ? S.tdRed : S.td, S.cDesc2]}>
                      {descNet > 0 ? `-${fmt(descNet)}` : "—"}
                    </Text>
                    <Text style={[bonoNet > 0 ? S.tdRed : S.td, S.cBono]}>
                      {bonoNet > 0 ? `-${fmt(bonoNet)}` : "—"}
                    </Text>
                    <Text style={[S.tdB, S.cUniNet]}>{fmt(unitNet)}</Text>
                    <Text style={[S.tdB, S.cUniBru]}>{fmt(unitBruto)}</Text>
                    <Text style={[S.tdB, S.cTotNet]}>{fmt(totalNet)}</Text>
                    <Text style={[S.tdBB, S.cTotBru]}>{fmt(totalBru)}</Text>
                  </View>
                );
              })
            ) : (
              <View style={S.trow}>
                <Text style={[S.tdEmpty, { paddingHorizontal: 3 }]}>Sin vehículos cotizados</Text>
              </View>
            )}

            {/* Accesorios */}
            {calculatedAccessories && calculatedAccessories.map((a: any, i: number) => {
              const accNet     = a.precioUniNeto || 0;
              const accBruto   = Math.round(accNet * 1.19);
              const accTotNet  = a.totalNeto || accNet * (a.cantidad || 1);
              const accTotBru  = Math.round(accTotNet * 1.19);
              const isLastAcc = i === calculatedAccessories.length - 1;
              return (
                <View key={`acc-${i}`} style={isLastAcc ? [S.trowAlt, S.trowLast] : S.trowAlt} wrap={false}>
                  <Text style={[S.td, S.cCant]}>{a.cantidad}</Text>
                  <View style={S.cDesc}>
                    <Text style={[S.td, { paddingHorizontal: 3 }]}>{a.descripcion || "Accesorio"}</Text>
                  </View>
                  <Text style={[S.td, S.cLista]}>{fmt(accNet)}</Text>
                  <Text style={[S.td, S.cDesc2]}>—</Text>
                  <Text style={[S.td, S.cBono]}>—</Text>
                  <Text style={[S.td, S.cUniNet]}>{fmt(accNet)}</Text>
                  <Text style={[S.td, S.cUniBru]}>{fmt(accBruto)}</Text>
                  <Text style={[S.td, S.cTotNet]}>{fmt(accTotNet)}</Text>
                  <Text style={[S.td, S.cTotBru]}>{fmt(accTotBru)}</Text>
                </View>
              );
            })}

          </View>{/* fin tableWrapper */}

          {/* Cabecera de continuación fija — aparece en páginas 2+ encima de la tabla */}
          <View
            fixed
            render={({ pageNumber }) =>
              pageNumber > 1 ? (
                <View style={[S.contTheadWrap, { marginTop: 6 }]}>
                  <ContTableHeaders />
                </View>
              ) : null
            }
          />


        </View>{/* fin tableSection */}

        {/* Espaciador: empuja el footer al fondo cuando cabe todo en 1 página */}
        <View style={S.spacer} />

        {/* ══ FOOTER COMPLETO — nunca se parte entre páginas ══════════════
            Contiene: condiciones · totales · firmas · disclaimer           */}
        <View wrap={false} style={S.footerWrap}>

          {/* Condiciones + Totales */}
          <View style={S.grid2}>
            <View style={S.g2left}>
              <Text style={S.condTitle}>Condiciones Generales</Text>
              <View style={S.condRow}>
                <Text style={S.condLabel}>Plazo de Entrega:</Text>
                <Text style={S.condValue}>
                  {conditions?.plazoEntrega || "Inmediata a la confirmación de orden de compra."}
                </Text>
              </View>
              <View style={S.condRow}>
                <Text style={S.condLabel}>Lugar de Entrega:</Text>
                <Text style={S.condValue}>
                  {conditions?.lugarEntrega || "Avda Salvador 2288, Ñuñoa (Flotas Pompeyo)."}
                </Text>
              </View>
              <View style={S.condRow}>
                <Text style={S.condLabel}>Garantía Oficial:</Text>
                <Text style={S.condValue}>
                  {conditions?.garantia || "3 años o 100.000 km (lo que ocurra primero)."}
                </Text>
              </View>
              <View style={S.condRow}>
                <Text style={S.condLabel}>Forma de Pago:</Text>
                <Text style={S.condValue}>{conditions?.formaPago || "Por definir"}</Text>
              </View>
              <Text style={S.condNote}>
                * {conditions?.comentario || "Precios válidos según disponibilidad de inventario o hasta la fecha de vigencia."}
              </Text>
            </View>

            <View style={S.g2right}>
              <View style={S.totalsBox}>
                <View style={S.totRow}>
                  <Text style={S.totLabel}>Subtotal Neto:</Text>
                  <Text style={S.totValue}>{fmt(neto)}</Text>
                </View>
                <View style={S.totRow}>
                  <Text style={S.totLabel}>IVA (19%):</Text>
                  <Text style={S.totValue}>{fmt(iva)}</Text>
                </View>
                <View style={S.totDivider} />
                <View style={S.totRow}>
                  <Text style={S.totNetLabel}>TOTAL NETO:</Text>
                  <Text style={S.totNetValue}>{fmt(neto)}</Text>
                </View>
                <View style={[S.totRow, { borderTopWidth: 1, borderTopColor: C.s200, paddingTop: 4, marginTop: 2 }]}>
                  <Text style={S.totBrutoLabel}>TOTAL BRUTO:</Text>
                  <Text style={S.totBrutoValue}>{fmt(total)}</Text>
                </View>
              </View>
            </View>
          </View>

          {/* Firmas */}
          <View style={[S.sigGrid, { marginTop: 18, paddingTop: 14, borderTopWidth: 1, borderTopColor: C.s200 }]}>
            <View style={S.sigCol}>
              <View style={S.sigLine} />
              <Text style={S.sigName}>{sellerName}</Text>
              <Text style={S.sigRole}>{sellerPosition}</Text>
              <Text style={S.sigRole}>Pompeyo Carrasco SpA</Text>
            </View>
            <View style={S.sigCol}>
              <View style={S.sigLine} />
              <Text style={S.sigName}>Aceptación de Cliente</Text>
              <Text style={S.sigRole}>Firma y RUT del Representante</Text>
              <Text style={S.sigRole}>{quote.client}</Text>
            </View>
          </View>

          {/* Disclaimer */}
          <Text style={{ fontSize: 7, color: C.s400, textAlign: "center", marginTop: 10, paddingTop: 6, borderTopWidth: 1, borderTopColor: C.s100, lineHeight: 1.5 }}>
            {"Este documento constituye una propuesta técnica y comercial formal emitida por Pompeyo Carrasco SpA.\n"}
            {"Para concretar su orden de compra, remítalo firmado digitalmente o en físico junto a su orden de compra respectiva."}
            <Text
              render={({ pageNumber, totalPages }) =>
                totalPages > 1 ? `   ·   Pág. ${pageNumber} / ${totalPages}` : ""
              }
            />
          </Text>

        </View>

      </Page>
      {fniSimulations.map((sim, index) => (
        <FnIPDFPage
          key={index}
          sim={sim}
          client={client}
          sellerName={sellerName || ""}
          sellerPosition={sellerPosition || ""}
          logoDataUrl={logoDataUrl}
        />
      ))}
      {calculatedVehicles && calculatedVehicles.some(v => v.calcConfig?.tramites?.total > 0) && (
        <TramitesPDFPage 
          vehicles={calculatedVehicles.filter(v => v.calcConfig?.tramites?.total > 0)} 
          logoDataUrl={logoDataUrl} 
        />
      )}
    </Document>
  );
}
