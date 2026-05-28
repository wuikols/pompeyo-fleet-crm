"use client";

import React from "react";
import {
  Document,
  Page,
  View,
  Text,
  Image,
  StyleSheet,
  type DocumentProps,
} from "@react-pdf/renderer";

const C = {
  blue:    "#004de6",
  orange:  "#ff5c00",
  s900:    "#0f172a",
  s800:    "#1e293b",
  s700:    "#334155",
  s600:    "#475569",
  s500:    "#64748b",
  s400:    "#94a3b8",
  s300:    "#cbd5e1",
  s200:    "#e2e8f0",
  s100:    "#f1f5f9",
  s50:     "#f8fafc",
  blue600: "#2563eb",
  white:   "#ffffff",
};

const S = StyleSheet.create({
  page: {
    fontFamily: "Helvetica",
    fontSize: 9,
    color: C.s900,
    backgroundColor: C.white,
    paddingTop: 28,
    paddingBottom: 28,
    paddingLeft: 28,
    paddingRight: 28,
    flexDirection: "column",
  },

  // ── Cabecera ────────────────────────────────────────────────────────────────
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    borderBottomWidth: 1.5,
    borderBottomColor: C.s100,
    paddingBottom: 14,
    marginBottom: 18,
  },
  logo: {
    width: 130,
    height: 34,
    objectFit: "contain",
  },
  headerLeft: {
    flex: 1,
  },
  companyInfo: {
    fontSize: 7.5,
    color: C.s500,
    lineHeight: 1.55,
    marginTop: 6,
  },
  headerRight: {
    width: 175,
    backgroundColor: C.s50,
    borderWidth: 1,
    borderColor: C.s200,
    borderRadius: 8,
    padding: 10,
  },
  folioLabel: {
    fontSize: 7,
    color: C.s400,
    textTransform: "uppercase",
    letterSpacing: 0.6,
    marginBottom: 2,
  },
  folioValue: {
    fontSize: 13,
    fontFamily: "Helvetica-Bold",
    color: C.s800,
    marginBottom: 6,
  },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 2,
  },
  infoLabel: {
    fontSize: 7.5,
    color: C.s500,
  },
  infoValue: {
    fontSize: 7.5,
    fontFamily: "Helvetica-Bold",
    color: C.s800,
  },
  infoValueBlue: {
    fontSize: 7.5,
    fontFamily: "Helvetica-Bold",
    color: C.blue600,
  },

  // ── Sección cliente ─────────────────────────────────────────────────────────
  clientBox: {
    flexDirection: "row",
    backgroundColor: C.s50,
    borderWidth: 1,
    borderColor: C.s100,
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
  },
  clientCol: {
    flex: 2,
    paddingRight: 12,
    borderRightWidth: 1,
    borderRightColor: C.s100,
  },
  participantCol: {
    flex: 3,
    paddingLeft: 12,
  },
  sectionLabel: {
    fontSize: 7,
    color: C.s400,
    textTransform: "uppercase",
    letterSpacing: 0.6,
    marginBottom: 4,
  },
  clientName: {
    fontSize: 10,
    fontFamily: "Helvetica-Bold",
    color: C.s800,
    marginBottom: 2,
  },
  motivoText: {
    fontSize: 8,
    color: C.s600,
  },
  participantRow: {
    flexDirection: "row",
    marginBottom: 2,
  },
  participantKey: {
    fontSize: 8,
    color: C.s400,
    width: 60,
  },
  participantVal: {
    fontSize: 8,
    color: C.s700,
    flex: 1,
  },

  // ── Bloques de texto (resumen, próximos pasos) ───────────────────────────────
  section: {
    marginBottom: 16,
  },
  textBox: {
    borderWidth: 1,
    borderColor: C.s200,
    borderRadius: 8,
    padding: 10,
    fontSize: 8.5,
    color: C.s700,
    lineHeight: 1.55,
  },

  // ── Tabla (vehículos y acuerdos) ─────────────────────────────────────────────
  tableWrap: {
    borderWidth: 1,
    borderColor: C.s200,
    borderRadius: 8,
    overflow: "hidden",
  },
  thead: {
    flexDirection: "row",
    backgroundColor: C.s50,
    borderBottomWidth: 1,
    borderBottomColor: C.s200,
  },
  th: {
    paddingVertical: 5,
    paddingHorizontal: 8,
    fontSize: 7,
    color: C.s500,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  tr: {
    flexDirection: "row",
    borderBottomWidth: 0.5,
    borderBottomColor: C.s100,
  },
  trOdd: {
    backgroundColor: C.s50,
  },
  td: {
    paddingVertical: 5,
    paddingHorizontal: 8,
    fontSize: 8,
    color: C.s700,
  },
  tdBold: {
    paddingVertical: 5,
    paddingHorizontal: 8,
    fontSize: 8,
    fontFamily: "Helvetica-Bold",
    color: C.s800,
  },
  emptyRow: {
    paddingVertical: 8,
    paddingHorizontal: 8,
    fontSize: 8,
    color: C.s400,
    fontStyle: "italic",
    textAlign: "center",
  },

  // ── Espaciador + footer ──────────────────────────────────────────────────────
  spacer: {
    flexGrow: 1,
    minHeight: 12,
  },
  footerWrap: {
    borderTopWidth: 1,
    borderTopColor: C.s100,
    paddingTop: 8,
    marginTop: 16,
  },
  footerText: {
    fontSize: 7,
    color: C.s400,
    textAlign: "center",
    lineHeight: 1.4,
  },
});

// ── Tipos ───────────────────────────────────────────────────────────────────

export type MinutaPDFProps = {
  folio?: string | null;
  fecha?: string | null;
  horaInicio?: string | null;
  horaFin?: string | null;
  modalidad?: string | null;
  motivo?: string | null;
  resumen?: string | null;
  proximosPasos?: string | null;
  participantesPompeyo?: string[];
  participantesCliente?: string[];
  vehiculosDiscutidos?: Array<{ marca?: string; modelo?: string; version?: string; cantidad?: number }>;
  acuerdos?: Array<{ acuerdo?: string; responsable?: string; fechaLimite?: string | null }>;
  quoteProjectFolio?: string | null;
  clientName?: string;
  logoSrc?: string;
};

export default function MinutaPDF({
  folio,
  fecha,
  horaInicio,
  horaFin,
  modalidad,
  motivo,
  resumen,
  proximosPasos,
  participantesPompeyo = [],
  participantesCliente = [],
  vehiculosDiscutidos = [],
  acuerdos = [],
  quoteProjectFolio,
  clientName = "",
  logoSrc,
}: MinutaPDFProps) {
  const folioDisplay = folio || "MIN-BORRADOR";
  const pompeyoStr = participantesPompeyo.filter(Boolean).join(", ") || "-";
  const clienteStr = participantesCliente.filter(Boolean).join(", ") || "-";
  const horario = [horaInicio, horaFin].filter(Boolean).join(" – ") || "-";

  return (
    <Document>
      <Page size="A4" style={S.page}>

        {/* ── HEADER ─────────────────────────────────────────────────────── */}
        <View style={S.header}>
          <View style={S.headerLeft}>
            {logoSrc ? (
              <Image src={logoSrc} style={S.logo} />
            ) : null}
            <Text style={S.companyInfo}>
              {"Pompeyo Carrasco SpA  ·  RUT: 81.318.700-0\n"}
              {"Casa Matriz: Av. Irarrázaval 965, Ñuñoa, Santiago\n"}
              {"Sucursal Flotas: Avda Salvador 2288, Ñuñoa\n"}
              {"Mesa Central: 600 006 1300  |  flotas@pompeyo.cl"}
            </Text>
          </View>

          <View style={S.headerRight}>
            <Text style={S.folioLabel}>Minuta Corporativa</Text>
            <Text style={S.folioValue}>FOLIO: {folioDisplay}</Text>

            <View style={S.infoRow}>
              <Text style={S.infoLabel}>Fecha Emisión:</Text>
              <Text style={S.infoValue}>{fecha || "-"}</Text>
            </View>
            <View style={S.infoRow}>
              <Text style={S.infoLabel}>Horario:</Text>
              <Text style={S.infoValue}>{horario}</Text>
            </View>
            <View style={S.infoRow}>
              <Text style={S.infoLabel}>Modalidad:</Text>
              <Text style={S.infoValueBlue}>{modalidad || "-"}</Text>
            </View>
            {quoteProjectFolio ? (
              <View style={S.infoRow}>
                <Text style={S.infoLabel}>Ref. Cotización:</Text>
                <Text style={S.infoValueBlue}>{quoteProjectFolio}</Text>
              </View>
            ) : null}
          </View>
        </View>

        {/* ── CLIENTE + PARTICIPANTES ─────────────────────────────────────── */}
        <View style={S.clientBox}>
          <View style={S.clientCol}>
            <Text style={S.sectionLabel}>Datos del Cliente y Reunión</Text>
            <Text style={S.clientName}>{clientName || "Cliente"}</Text>
            <Text style={S.motivoText}>Motivo: {motivo || "-"}</Text>
          </View>
          <View style={S.participantCol}>
            <Text style={S.sectionLabel}>Participantes</Text>
            <View style={S.participantRow}>
              <Text style={S.participantKey}>Pompeyo:</Text>
              <Text style={S.participantVal}>{pompeyoStr}</Text>
            </View>
            <View style={S.participantRow}>
              <Text style={S.participantKey}>Cliente:</Text>
              <Text style={S.participantVal}>{clienteStr}</Text>
            </View>
          </View>
        </View>

        {/* ── RESUMEN ────────────────────────────────────────────────────── */}
        <View style={S.section}>
          <Text style={S.sectionLabel}>Resumen y Temas Tratados</Text>
          <View style={S.textBox}>
            <Text>{resumen || "Sin resumen."}</Text>
          </View>
        </View>

        {/* ── VEHÍCULOS ──────────────────────────────────────────────────── */}
        <View style={S.section}>
          <Text style={S.sectionLabel}>Vehículos de Interés Discutidos</Text>
          <View style={S.tableWrap}>
            <View style={S.thead}>
              <Text style={[S.th, { flex: 4 }]}>Descripción del Vehículo</Text>
              <Text style={[S.th, { flex: 3 }]}>Versión</Text>
              <Text style={[S.th, { flex: 1, textAlign: "center" }]}>Cant.</Text>
            </View>
            {vehiculosDiscutidos.length > 0 ? (
              vehiculosDiscutidos.map((v, i) => (
                <View key={i} style={[S.tr, i % 2 !== 0 ? S.trOdd : {}]}>
                  <Text style={[S.tdBold, { flex: 4 }]}>
                    {[v.marca, v.modelo].filter(Boolean).join(" ") || "-"}
                  </Text>
                  <Text style={[S.td, { flex: 3 }]}>{v.version || "-"}</Text>
                  <Text style={[S.td, { flex: 1, textAlign: "center" }]}>
                    {v.cantidad ?? 1}
                  </Text>
                </View>
              ))
            ) : (
              <Text style={S.emptyRow}>No se registraron vehículos.</Text>
            )}
          </View>
        </View>

        {/* ── ACUERDOS ───────────────────────────────────────────────────── */}
        <View style={S.section}>
          <Text style={S.sectionLabel}>Acuerdos y Compromisos</Text>
          <View style={S.tableWrap}>
            <View style={S.thead}>
              <Text style={[S.th, { flex: 4 }]}>Acuerdo</Text>
              <Text style={[S.th, { flex: 3 }]}>Responsable</Text>
              <Text style={[S.th, { flex: 2 }]}>Fecha Límite</Text>
            </View>
            {acuerdos.length > 0 ? (
              acuerdos.map((a, i) => (
                <View key={i} style={[S.tr, i % 2 !== 0 ? S.trOdd : {}]}>
                  <Text style={[S.tdBold, { flex: 4 }]}>{a.acuerdo || "-"}</Text>
                  <Text style={[S.td, { flex: 3 }]}>{a.responsable || "-"}</Text>
                  <Text style={[S.td, { flex: 2 }]}>
                    {a.fechaLimite
                      ? new Date(a.fechaLimite).toLocaleDateString("es-CL")
                      : "-"}
                  </Text>
                </View>
              ))
            ) : (
              <Text style={S.emptyRow}>No se registraron acuerdos.</Text>
            )}
          </View>
        </View>

        {/* ── PRÓXIMOS PASOS ─────────────────────────────────────────────── */}
        <View style={S.section}>
          <Text style={S.sectionLabel}>Próximos Pasos</Text>
          <View style={S.textBox}>
            <Text>{proximosPasos || "-"}</Text>
          </View>
        </View>

        {/* ── ESPACIADOR → empuja footer al fondo ────────────────────────── */}
        <View style={S.spacer} />

        {/* ── FOOTER ─────────────────────────────────────────────────────── */}
        <View style={S.footerWrap} wrap={false}>
          <Text style={S.footerText}>
            Este documento constituye un registro formal de la reunión generada por Pompeyo Fleet CRM.
          </Text>
        </View>

      </Page>
    </Document>
  );
}
