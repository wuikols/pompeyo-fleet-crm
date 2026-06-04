import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();

async function main() {
  const groups = await prisma.vehiclePriceList.groupBy({
    by: ["marca"],
    _max: {
      mes: true,
      anio: true
    }
  });

  for (const group of groups) {
    const maxMes = group._max.mes;
    const maxAnio = group._max.anio;
    if (maxMes !== null && maxAnio !== null && maxMes !== undefined && maxAnio !== undefined) {
      console.log(`Para ${group.marca}, el mes más reciente es ${maxMes}/${maxAnio}. Borrando anteriores...`);
      const { count } = await prisma.vehiclePriceList.deleteMany({
        where: {
          marca: group.marca,
          OR: [
            { anio: { lt: maxAnio } },
            { AND: [{ anio: maxAnio }, { mes: { lt: maxMes } }] }
          ]
        }
      });
      console.log(`Borrados ${count} registros antiguos de ${group.marca}.`);
    }
  }
  console.log("Limpieza de base de datos finalizada.");
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
