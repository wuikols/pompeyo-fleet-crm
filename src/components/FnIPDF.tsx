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

// ─── Colores corporativos (mismos que QuotePDF) ─────────────────────────────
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
  green:    "#16a34a",
  amber:    "#d97706",
  blue700:  "#1d4ed8",
  white:    "#ffffff",
};

// ─── Estilos (mismo sistema visual que QuotePDF) ────────────────────────────
const S = StyleSheet.create({
  page: {
    fontFamily: "Helvetica",
    fontSize: 9,
    color: C.s900,
    backgroundColor: C.white,
    paddingTop: 34,
    paddingBottom: 34,
    paddingLeft: 28,
    paddingRight: 28,
    flexDirection: "column",
  },
  spacer: { flexGrow: 1, minHeight: 0 },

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

  // ── Grid 3 columnas (cliente / vehículo / contacto) ─────────────────────
  grid3: {
    flexDirection: "row",
    backgroundColor: C.s50,
    borderWidth: 1,
    borderColor: C.s100,
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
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
  infoLabel: { fontSize: 7.5, fontFamily: "Helvetica-Bold", color: C.s400, marginRight: 3 },
  infoValue: { fontSize: 7.5, color: C.s600, flexShrink: 1 },

  // ── Tabla de condiciones del crédito ────────────────────────────────────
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
  trowLast: {
    borderBottomWidth: 0,
    borderBottomLeftRadius: 8,
    borderBottomRightRadius: 8,
  },
  td: { fontSize: 8, color: C.s700, paddingHorizontal: 3, lineHeight: 1.3 },
  tdB: { fontSize: 8, fontFamily: "Helvetica-Bold", color: C.s800, paddingHorizontal: 3 },
  tdRed: { fontSize: 8, color: C.red, paddingHorizontal: 3 },

  // Columnas de la tabla de montos
  cConcepto: { width: "40%" },
  cValor:    { width: "30%" },
  cDetalle:  { width: "30%" },

  // ── Bloque inferior: condiciones + caja de cuota ────────────────────────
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
    width: 95,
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

  totalsBox: {
    backgroundColor: C.s50,
    borderWidth: 1,
    borderColor: C.s200,
    borderRadius: 8,
    padding: 10,
    minWidth: 200,
  },
  totRow: { flexDirection: "row", justifyContent: "space-between", marginBottom: 4 },
  totLabel: { fontSize: 8, color: C.s500 },
  totValue: { fontSize: 8, fontFamily: "Helvetica-Bold", color: C.s800 },
  totDivider: { borderTopWidth: 1, borderTopColor: C.s200, marginVertical: 4 },
  totCuotaLabel: { fontSize: 11, fontFamily: "Helvetica-Bold", color: C.blue700 },
  totCuotaValue: { fontSize: 13, fontFamily: "Helvetica-Bold", color: C.blue },
  totCuotaPlazo: { fontSize: 7.5, color: C.s500, textAlign: "right", marginTop: 2 },

  // ── Firmas y pie ────────────────────────────────────────────────────────
  footerWrap: { paddingTop: 12 },
  sigGrid: { flexDirection: "row", gap: 16 },
  sigCol: { flex: 1, alignItems: "center" },
  sigLine: {
    width: 160,
    borderBottomWidth: 1,
    borderBottomColor: C.s300,
    height: 40,
    marginBottom: 6,
  },
  sigName: { fontSize: 8, fontFamily: "Helvetica-Bold", color: C.s700, textAlign: "center" },
  sigRole: { fontSize: 7.5, color: C.s400, textAlign: "center", marginTop: 1 },
});

// ─── Helpers ────────────────────────────────────────────────────────────────
const fmt = (v: number) =>
  new Intl.NumberFormat("es-CL", {
    style: "currency",
    currency: "CLP",
    minimumFractionDigits: 0,
  }).format(v || 0);

const fmtDate = (iso?: string | null) => {
  if (!iso) return "Por definir";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "Por definir";
  // UTC: la fecha se guarda a medianoche UTC; usar zona local restaría un día en Chile
  return d.toLocaleDateString("es-CL", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" });
};

const estadoColor = (estado: string) => {
  switch (estado) {
    case "Aprobado":
    case "Aprobación Instantánea":
    case "Cursado":
      return C.green;
    case "Rechazado":
    case "Caducado":
      return C.red;
    default:
      return C.amber;
  }
};

// ─── Props ──────────────────────────────────────────────────────────────────
interface FnIPDFProps {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  sim: any; // CreditSimulation con quoteVehicle.quote.project incluido
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  client?: any;
  sellerName?: string;
  sellerPosition?: string;
  sellerEmail?: string;
  sellerPhone?: string;
  logoDataUrl?: string;
}

// ─── Componente principal ───────────────────────────────────────────────────
export function FnIPDFDocument({
  sim,
  client,
  sellerName = "Ejecutivo de Flotas",
  sellerPosition = "Jefe de Flotas B2B",
  sellerEmail = "flotaspro@pompeyo.cl",
  sellerPhone = "+56 9 8877 6655",
  logoDataUrl,
}: FnIPDFProps) {
  const vehicle   = sim.quoteVehicle || {};
  const folio     = vehicle.quote?.folio || "—";
  const proyecto  = vehicle.quote?.project?.name || "—";
  const vehiculoDesc = [vehicle.marca, vehicle.modelo].filter(Boolean).join(" ") || "—";

  const montoVehiculo = sim.montoSolicitado || 0;
  const adicionales   = sim.adicionales || 0;
  const totalBase     = montoVehiculo + adicionales;
  const pie           = sim.pie || 0;
  const piePct        = totalBase > 0 ? ((pie / totalBase) * 100).toFixed(1) : "0";
  const fechaEmision  = new Date().toLocaleDateString("es-CL", { day: "2-digit", month: "2-digit", year: "numeric" });

  return (
    <Document
      title={`Cotización de Crédito F&I — ${vehiculoDesc}`}
      author="Pompeyo Carrasco SpA"
      subject="Cotización de Crédito Automotriz F&I"
      creator="Pompeyo Flotas CRM"
    >
      <Page size="A4" style={S.page}>

        {/* ══ ENCABEZADO ══════════════════════════════════════════════════ */}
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
            <Text style={S.folioLabel}>Cotización de Crédito F&I</Text>
            <Text style={S.folioNumber}>FOLIO: {folio}</Text>
            <View style={S.folioMeta}>
              <Text style={S.folioMetaLabel}>Fecha Emisión:</Text>
              <Text style={S.folioMetaValue}>{fechaEmision}</Text>
            </View>
            <View style={S.folioMeta}>
              <Text style={S.folioMetaLabel}>Estado:</Text>
              <Text style={[S.folioMetaValue, { color: estadoColor(sim.estadoAprobacion) }]}>
                {sim.estadoAprobacion}
              </Text>
            </View>
          </View>
        </View>

        {/* ══ CLIENTE / VEHÍCULO / CONTACTO ═══════════════════════════════ */}
        <View style={S.grid3}>
          <View style={S.g3colLeft}>
            <Text style={S.sectionLabel}>Datos del Cliente</Text>
            <Text style={S.clientName}>{client?.name || "—"}</Text>
            <View style={S.infoRow}>
              <Text style={S.infoLabel}>RUT:</Text>
              <Text style={S.infoValue}>{client?.rut || "N/A"}</Text>
            </View>
            {sim.compraParaNombre ? (
              <>
                <View style={S.infoRow}>
                  <Text style={S.infoLabel}>Compra Para:</Text>
                  <Text style={S.infoValue}>{sim.compraParaNombre}</Text>
                </View>
                <View style={S.infoRow}>
                  <Text style={S.infoLabel}>RUT Tercero:</Text>
                  <Text style={S.infoValue}>{sim.compraParaRut || "N/A"}</Text>
                </View>
              </>
            ) : null}
          </View>

          <View style={S.g3colMid}>
            <Text style={S.sectionLabel}>Vehículo a Financiar</Text>
            <Text style={S.clientName}>{vehiculoDesc}</Text>
            <View style={S.infoRow}>
              <Text style={S.infoLabel}>Proyecto:</Text>
              <Text style={S.infoValue}>{proyecto}</Text>
            </View>
            <View style={S.infoRow}>
              <Text style={S.infoLabel}>Financiera:</Text>
              <Text style={S.infoValue}>{sim.financiera}</Text>
            </View>
            <View style={S.infoRow}>
              <Text style={S.infoLabel}>Tipo Crédito:</Text>
              <Text style={S.infoValue}>{sim.tipoCredito}</Text>
            </View>
          </View>

          <View style={S.g3colRight}>
            <Text style={S.sectionLabel}>Contacto Comercial</Text>
            <View style={S.infoRow}>
              <Text style={S.infoLabel}>Ejecutivo:</Text>
              <Text style={S.infoValue}>{sellerName}</Text>
            </View>
            <View style={S.infoRow}>
              <Text style={S.infoLabel}>Cargo:</Text>
              <Text style={S.infoValue}>{sellerPosition}</Text>
            </View>
            <View style={S.infoRow}>
              <Text style={S.infoLabel}>Email:</Text>
              <Text style={S.infoValue}>{sellerEmail}</Text>
            </View>
            <View style={S.infoRow}>
              <Text style={S.infoLabel}>Celular:</Text>
              <Text style={S.infoValue}>{sellerPhone}</Text>
            </View>
            {sim.ejecutivoFi ? (
              <View style={S.infoRow}>
                <Text style={S.infoLabel}>Ejecutivo F&I:</Text>
                <Text style={S.infoValue}>{sim.ejecutivoFi}</Text>
              </View>
            ) : null}
          </View>
        </View>

        {/* ══ ESTRUCTURA DEL FINANCIAMIENTO ═══════════════════════════════ */}
        <View style={S.tableSection}>
          <Text style={S.tableLabel}>Estructura del Financiamiento</Text>
          <View style={S.tableWrapper}>
            <View style={S.thead}>
              <Text style={[S.th, S.cConcepto]}>Concepto</Text>
              <Text style={[S.th, S.cValor]}>Valor</Text>
              <Text style={[S.th, S.cDetalle]}>Detalle</Text>
            </View>
            <View style={S.trow}>
              <Text style={[S.tdB, S.cConcepto]}>Valor Vehículo</Text>
              <Text style={[S.td, S.cValor]}>{fmt(montoVehiculo)}</Text>
              <Text style={[S.td, S.cDetalle]}>Precio bruto (IVA incluido)</Text>
            </View>
            <View style={S.trow}>
              <Text style={[S.tdB, S.cConcepto]}>Adicionales</Text>
              <Text style={[S.td, S.cValor]}>{adicionales > 0 ? fmt(adicionales) : "—"}</Text>
              <Text style={[S.td, S.cDetalle]}>Accesorios y otros cargos</Text>
            </View>
            <View style={S.trow}>
              <Text style={[S.tdB, S.cConcepto]}>Pie</Text>
              <Text style={[S.tdRed, S.cValor]}>{pie > 0 ? `-${fmt(pie)}` : "—"}</Text>
              <Text style={[S.td, S.cDetalle]}>{piePct}% del total</Text>
            </View>
            <View style={S.trow}>
              <Text style={[S.tdB, S.cConcepto]}>Monto a Financiar</Text>
              <Text style={[S.tdB, S.cValor]}>{fmt(sim.montoAFinanciar)}</Text>
              <Text style={[S.td, S.cDetalle]}>Capital solicitado</Text>
            </View>
            {sim.montoAprobado > 0 ? (
              <View style={S.trow}>
                <Text style={[S.tdB, S.cConcepto]}>Monto Aprobado</Text>
                <Text style={[S.tdB, S.cValor]}>{fmt(sim.montoAprobado)}</Text>
                <Text style={[S.td, S.cDetalle]}>Aprobado por {sim.financiera}</Text>
              </View>
            ) : null}
            {sim.montoCredito > 0 ? (
              <View style={S.trow}>
                <Text style={[S.tdB, S.cConcepto]}>Monto Crédito Total</Text>
                <Text style={[S.tdB, S.cValor]}>{fmt(sim.montoCredito)}</Text>
                <Text style={[S.td, S.cDetalle]}>Incluye intereses y cargos</Text>
              </View>
            ) : null}
            <View style={S.trow}>
              <Text style={[S.tdB, S.cConcepto]}>Tasa de Interés</Text>
              <Text style={[S.td, S.cValor]}>{sim.tasaInteres}% mensual</Text>
              <Text style={[S.td, S.cDetalle]}>CAE: {sim.cae}%</Text>
            </View>
            <View style={[S.trow, S.trowLast]}>
              <Text style={[S.tdB, S.cConcepto]}>Plazo</Text>
              <Text style={[S.td, S.cValor]}>{sim.plazo} meses</Text>
              <Text style={[S.td, S.cDetalle]}>Primer pago: {fmtDate(sim.fechaPrimerPago)}</Text>
            </View>
          </View>
        </View>

        {/* Espaciador */}
        <View style={S.spacer} />

        {/* ══ BLOQUE INFERIOR — condiciones + cuota + firmas ══════════════ */}
        <View wrap={false} style={S.footerWrap}>

          <View style={S.grid2}>
            <View style={S.g2left}>
              <Text style={S.condTitle}>Condiciones del Crédito</Text>
              <View style={S.condRow}>
                <Text style={S.condLabel}>Institución:</Text>
                <Text style={S.condValue}>{sim.financiera}</Text>
              </View>
              <View style={S.condRow}>
                <Text style={S.condLabel}>Tipo de Crédito:</Text>
                <Text style={S.condValue}>{sim.tipoCredito}</Text>
              </View>
              <View style={S.condRow}>
                <Text style={S.condLabel}>Seguros:</Text>
                <Text style={S.condValue}>
                  {sim.incluyeSeguro
                    ? sim.segurosAsociados || "Incluye seguros asociados al crédito."
                    : "No incluye seguros."}
                </Text>
              </View>
              {sim.observaciones ? (
                <View style={S.condRow}>
                  <Text style={S.condLabel}>Observaciones:</Text>
                  <Text style={S.condValue}>{sim.observaciones}</Text>
                </View>
              ) : null}
              <Text style={S.condNote}>
                * Simulación referencial sujeta a evaluación y aprobación final de {sim.financiera}.
                Los valores pueden variar según las condiciones vigentes al momento del curse.
              </Text>
            </View>

            <View style={S.g2right}>
              <View style={S.totalsBox}>
                <View style={S.totRow}>
                  <Text style={S.totLabel}>Monto a Financiar:</Text>
                  <Text style={S.totValue}>{fmt(sim.montoAFinanciar)}</Text>
                </View>
                <View style={S.totRow}>
                  <Text style={S.totLabel}>Plazo:</Text>
                  <Text style={S.totValue}>{sim.plazo} meses</Text>
                </View>
                <View style={S.totRow}>
                  <Text style={S.totLabel}>CAE:</Text>
                  <Text style={S.totValue}>{sim.cae}%</Text>
                </View>
                <View style={S.totDivider} />
                <View style={S.totRow}>
                  <Text style={S.totCuotaLabel}>VALOR CUOTA:</Text>
                  <Text style={S.totCuotaValue}>{fmt(sim.valorCuota)}</Text>
                </View>
                <Text style={S.totCuotaPlazo}>en {sim.plazo} cuotas mensuales</Text>
              </View>
            </View>
          </View>

          {/* Firmas */}
          <View style={[S.sigGrid, { marginTop: 10, paddingTop: 12, borderTopWidth: 1, borderTopColor: C.s200 }]}>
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
              <Text style={S.sigRole}>{client?.name || ""}</Text>
            </View>
          </View>

          {/* Disclaimer */}
          <Text style={{ fontSize: 7, color: C.s400, textAlign: "center", marginTop: 10, paddingTop: 6, borderTopWidth: 1, borderTopColor: C.s100, lineHeight: 1.5 }}>
            {"Este documento constituye una simulación de crédito referencial emitida por Pompeyo Carrasco SpA en conjunto con la institución financiera indicada.\n"}
            {"No constituye una oferta de crédito vinculante; la aprobación final depende exclusivamente de la evaluación de la institución financiera."}
          </Text>

        </View>

      </Page>
    </Document>
  );
}
