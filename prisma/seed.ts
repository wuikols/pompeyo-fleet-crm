import { PrismaClient } from "@prisma/client";
import fs from "fs";
import path from "path";

const prisma = new PrismaClient();

type Snapshot = {
  generatedAt: string;
  users: any[];
  dropdownOptions: any[];
  portfolios: any[];
  clients: any[];
  opportunities: any[];
  quoteProjects: any[];
  activities: any[];
};

const SNAPSHOT_PATH = path.join(process.cwd(), "prisma", "seed-data", "snapshot.json");

function reviveDates<T extends Record<string, any>>(row: T, fields: string[]): T {
  const copy: any = { ...row };
  for (const f of fields) {
    if (copy[f]) copy[f] = new Date(copy[f]);
  }
  return copy;
}

async function main() {
  if (!fs.existsSync(SNAPSHOT_PATH)) {
    throw new Error(`No se encontró el snapshot: ${SNAPSHOT_PATH}`);
  }
  const snap: Snapshot = JSON.parse(fs.readFileSync(SNAPSHOT_PATH, "utf8"));
  console.log(`Cargando snapshot generado ${snap.generatedAt}`);

  // ─── Dropdowns (upsert por type+value) ───
  console.log("Sembrando dropdowns…");
  for (const d of snap.dropdownOptions) {
    await prisma.dropdownOption.upsert({
      where: { type_value: { type: d.type, value: d.value } },
      update: {},
      create: { id: d.id, type: d.type, value: d.value },
    });
  }

  // ─── Usuarios (upsert por email) ───
  console.log("Sembrando usuarios…");
  for (const u of snap.users) {
    const data = reviveDates(u, ["createdAt", "updatedAt"]);
    await prisma.user.upsert({
      where: { email: data.email },
      update: {
        name: data.name,
        rut: data.rut ?? undefined,
        role: data.role,
        position: data.position ?? undefined,
        branch: data.branch ?? undefined,
        costCenter: data.costCenter ?? undefined,
        phone: data.phone ?? undefined,
        status: data.status ?? "Activo",
        canReassignPortfolios: !!data.canReassignPortfolios,
        canApproveDeletions: !!data.canApproveDeletions,
        canExportData: !!data.canExportData,
        canManageUsers: !!data.canManageUsers,
      },
      create: { ...data, password: data.password ?? "Pompeyo2026" },
    });
  }

  // ─── Carteras (upsert por name) ───
  console.log("Sembrando carteras…");
  for (const p of snap.portfolios) {
    const data = reviveDates(p, ["createdAt", "updatedAt"]);
    await prisma.portfolio.upsert({
      where: { name: data.name },
      update: {
        region: data.region,
        ownerId: data.ownerId ?? null,
        targetRevenue: data.targetRevenue ?? 0,
      },
      create: data,
    });
  }

  // ─── Clientes + contactos ───
  console.log("Sembrando clientes y contactos…");
  for (const c of snap.clients) {
    const { contacts, ...clientFields } = c;
    const data = reviveDates(clientFields, ["createdAt", "updatedAt"]);
    await prisma.client.upsert({
      where: { id: data.id },
      update: {
        rut: data.rut ?? undefined,
        name: data.name,
        industry: data.industry,
        size: data.size,
        fleetSize: data.fleetSize,
        vehicles: data.vehicles,
        region: data.region,
        provincia: data.provincia,
        comuna: data.comuna,
        address: data.address ?? null,
        secondaryAddress: data.secondaryAddress ?? null,
        status: data.status,
        portfolio: data.portfolio,
        lastContact: data.lastContact,
        fleetRenewalMonths: data.fleetRenewalMonths ?? null,
        creatorId: data.creatorId ?? null,
      },
      create: data,
    });

    for (const ct of contacts || []) {
      const cdata = reviveDates(ct, ["createdAt", "updatedAt"]);
      await prisma.contact.upsert({
        where: { id: cdata.id },
        update: {
          name: cdata.name,
          email: cdata.email,
          phone: cdata.phone ?? null,
          role: cdata.role ?? null,
          isPrimary: !!cdata.isPrimary,
        },
        create: cdata,
      });
    }
  }

  // ─── Oportunidades ───
  console.log("Sembrando oportunidades…");
  for (const o of snap.opportunities) {
    const data = reviveDates(o, ["createdAt", "updatedAt"]);
    await prisma.opportunity.upsert({
      where: { id: data.id },
      update: data,
      create: data,
    });
  }

  // ─── Quote Projects ───
  // El snapshot puede contener campos legacy (folio, status, statusLabel,
  // vehicleCount, amount, projectData) de un esquema antiguo. Filtramos solo
  // los campos válidos del modelo QuoteProject actual.
  console.log("Sembrando cotizaciones…");
  const QP_FIELDS = [
    "id", "name", "stage", "date", "dateISO", "closedAt",
    "projectedUnits", "createdAt", "updatedAt", "clientId",
  ];
  for (const q of snap.quoteProjects) {
    const revived = reviveDates(q, ["createdAt", "updatedAt", "dateISO", "closedAt"]);
    const data = Object.fromEntries(
      Object.entries(revived).filter(([k]) => QP_FIELDS.includes(k))
    ) as any;
    await prisma.quoteProject.upsert({
      where: { id: data.id },
      update: data,
      create: data,
    });
  }

  // ─── Activities ───
  if (snap.activities?.length) {
    console.log("Sembrando actividades…");
    for (const a of snap.activities) {
      const data = reviveDates(a, ["createdAt", "updatedAt", "date"]);
      await prisma.activity.upsert({
        where: { id: data.id },
        update: data,
        create: data,
      });
    }
  }

  console.log("Seed completado.");
}

main()
  .catch((e) => {
    console.error("Error en seed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
