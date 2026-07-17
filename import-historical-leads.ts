import { PrismaClient } from '@prisma/client';
import dotenv from 'dotenv';
dotenv.config();

const prisma = new PrismaClient();

// Helper para rut (usando una versión simple inline para evitar dependencias cruzadas si es necesario, o importando)
function cleanRUT(rut: string) {
  return rut.replace(/[^0-9kK]/g, "").toUpperCase();
}
function formatRUT(rut: string) {
  const cleaned = cleanRUT(rut);
  if (cleaned.length < 2) return cleaned;
  const dv = cleaned.slice(-1);
  const body = cleaned.slice(0, -1);
  return `${body.replace(/\B(?=(\d{3})+(?!\d))/g, ".")}-${dv}`;
}

async function main() {
  const projectRef = "mkuhsyvobyfeincoqksv";
  const serviceKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1rdWhzeXZvYnlmZWluY29xa3N2Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc4NDIxODM1MCwiZXhwIjoyMDk5Nzk0MzUwfQ.HghRajyztSSDoyiU2lbSqWX9V9sTnJtYPxOuVfYljpc";

  console.log("Conectando a Supabase para traer referidos históricos...");
  
  // Tratar de hacer join con dealerships y users si es posible. Si falla el join, pedimos solo referrals.
  let supabaseUrl = `https://${projectRef}.supabase.co/rest/v1/referrals?select=*`;
  let res = await fetch(supabaseUrl, {
    headers: {
      "apikey": serviceKey,
      "Authorization": `Bearer ${serviceKey}`,
      "Content-Type": "application/json"
    }
  });

  if (!res.ok) {
    throw new Error(`Failed to fetch referrals: ${await res.text()}`);
  }

  const referrals = await res.json();
  console.log(`Encontrados ${referrals.length} referidos históricos en Supabase.`);

  let inserted = 0;
  let updated = 0;

  for (const ref of referrals) {
    try {
      const formattedRut = ref.client_rut ? formatRUT(ref.client_rut) : null;
      
      const existing = await prisma.lead.findFirst({
        where: { externalId: ref.id }
      });

      const leadData = {
        name: ref.client_name || "Desconocido",
        email: ref.client_email || null,
        phone: ref.client_phone || null,
        rut: formattedRut,
        source: "App Referidos",
        interest: (ref.vehicle_brand || ref.vehicle_model) ? `${ref.vehicle_brand || ''} ${ref.vehicle_model || ''}`.trim().toUpperCase() : "Vehículo Comercial",
        message: ref.notes || "Importado desde App de Referidos",
        status: ref.status === 'purchased' ? 'Procesado' : (ref.status === 'lost' || ref.status === 'cancelled' ? 'Rechazado' : 'Pendiente'),
        
        externalId: ref.id,
        dealershipId: ref.dealership_id || null,
        vehiclePatente: ref.vehicle_patente || null,
        vehicleBrand: ref.vehicle_brand || null,
        vehicleModel: ref.vehicle_model || null,
        vehicleYear: ref.vehicle_year ? Number(ref.vehicle_year) : null,
        vehicleVin: ref.vehicle_vin || null,
        vehicleColor: ref.vehicle_color || null,
        vehicleMileage: ref.vehicle_mileage ? Number(ref.vehicle_mileage) : null,
        serviceNotes: ref.notes || null,
        referredAt: ref.referred_at ? new Date(ref.referred_at) : new Date(),
        serviceEmployeeId: ref.service_employee_id || null,
        assignedSalespersonId: ref.salesperson_id || null,
        referralStatus: ref.status || "new",
      };

      if (existing) {
        await prisma.lead.update({
          where: { id: existing.id },
          data: leadData
        });
        updated++;
      } else {
        await prisma.lead.create({
          data: leadData
        });
        inserted++;
      }
    } catch (err: any) {
      console.error(`Error procesando lead ${ref.id}:`, err.message);
    }
  }

  console.log(`Importación finalizada. Insertados: ${inserted}. Actualizados: ${updated}.`);
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
