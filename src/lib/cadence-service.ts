import { prisma } from "./prisma";
import { CADENCE_CONFIG } from "@/config/cadence";
import { addDays, getDay, isWeekend } from "date-fns";

// Función para sumar N días hábiles a una fecha
export function addBusinessDays(startDate: Date, daysToAdd: number): Date {
  let currentDate = new Date(startDate);
  let addedDays = 0;
  
  while (addedDays < daysToAdd) {
    currentDate = addDays(currentDate, 1);
    // 0 es Domingo, 6 es Sábado
    if (!isWeekend(currentDate)) {
      addedDays++;
    }
  }
  return currentDate;
}

export async function generateCadenceTouches(cadenceId: string, type: "PRE_QUOTE" | "POST_QUOTE", startDate: Date = new Date()) {
  const touches = [];
  let currentDate = new Date(startDate);
  
  // Si arrancamos un fin de semana, movemos al primer día hábil siguiente
  if (isWeekend(currentDate)) {
    currentDate = addBusinessDays(currentDate, 1);
  }

  let touchNumber = 1;

  if (type === "PRE_QUOTE") {
    const config = CADENCE_CONFIG.PRE_QUOTE;
    for (let i = 0; i < config.maxTouches; i++) {
      touches.push({
        cadenceId,
        touchNumber,
        scheduledDate: new Date(currentDate),
      });
      currentDate = addBusinessDays(currentDate, config.daysFrequency);
      touchNumber++;
    }
  } else if (type === "POST_QUOTE") {
    const config = CADENCE_CONFIG.POST_QUOTE;
    
    // Semana 1
    for (let i = 0; i < config.week1.touches; i++) {
      touches.push({
        cadenceId,
        touchNumber,
        scheduledDate: new Date(currentDate),
      });
      currentDate = addBusinessDays(currentDate, config.week1.daysFrequency);
      touchNumber++;
    }
    
    // Semana 2
    for (let i = 0; i < config.week2.touches; i++) {
      touches.push({
        cadenceId,
        touchNumber,
        scheduledDate: new Date(currentDate),
      });
      currentDate = addBusinessDays(currentDate, config.week2.daysFrequency);
      touchNumber++;
    }
    
    // Semanas 3 a 6
    for (let i = 0; i < config.week3_6.touches; i++) {
      touches.push({
        cadenceId,
        touchNumber,
        scheduledDate: new Date(currentDate),
      });
      currentDate = addBusinessDays(currentDate, config.week3_6.daysFrequency);
      touchNumber++;
    }
  }

  // Insertar todos los toques en la BD de una vez
  await prisma.cadenceTouch.createMany({
    data: touches,
  });

  return touches;
}

// Función para pausar una cadencia y desplazar los toques futuros
export async function pauseCadence(cadenceId: string, pausedUntil: Date, pauseReason: string) {
  // Actualizar la cadencia
  await prisma.clientCadence.update({
    where: { id: cadenceId },
    data: { 
      status: "paused",
      pausedUntil,
      pauseReason
    }
  });

  // Obtener toques pendientes ordenados
  const pendingTouches = await prisma.cadenceTouch.findMany({
    where: {
      cadenceId,
      completedAt: null,
    },
    orderBy: {
      touchNumber: 'asc'
    }
  });

  if (pendingTouches.length === 0) return;

  // Calcular la diferencia de días entre hoy y la fecha de pausa para desplazar el calendario
  const today = new Date();
  if (pausedUntil <= today) return; // Si la pausa es en el pasado o hoy mismo, no desplazamos

  // Para cada toque pendiente, recalculamos su fecha desde la nueva fecha de inicio (pausedUntil)
  // Preservamos la distancia original entre toques
  let currentScheduledDate = new Date(pausedUntil);
  
  if (isWeekend(currentScheduledDate)) {
    currentScheduledDate = addBusinessDays(currentScheduledDate, 1);
  }

  // Desplazamos iterativamente manteniendo la distancia relativa entre toques
  for (let i = 0; i < pendingTouches.length; i++) {
    const touch = pendingTouches[i];
    
    await prisma.cadenceTouch.update({
      where: { id: touch.id },
      data: { scheduledDate: new Date(currentScheduledDate) }
    });

    // Si hay un toque siguiente, calcular la distancia en días hábiles desde el original y sumarlo
    if (i < pendingTouches.length - 1) {
      const nextTouch = pendingTouches[i + 1];
      
      // Función simple para aproximar distancia, asumiendo frecuencia de la configuración
      // Lo más robusto es calcular la diferencia de días hábiles entre el touch original y el nextTouch original
      // pero por simplicidad de V1, asumimos que se reprograman secuencialmente.
      const diffMs = nextTouch.scheduledDate.getTime() - touch.scheduledDate.getTime();
      const diffDays = Math.max(1, Math.round(diffMs / (1000 * 60 * 60 * 24)));
      
      // Avanzar currentDate los días correspondientes
      for (let j = 0; j < diffDays; j++) {
        currentScheduledDate = new Date(currentScheduledDate.setDate(currentScheduledDate.getDate() + 1));
      }
      if (isWeekend(currentScheduledDate)) {
        currentScheduledDate = addBusinessDays(currentScheduledDate, 1);
      }
    }
  }
}
